/** Serve crawlable sitemap pages and inject metadata before serving the SPA. */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Router, type RequestHandler } from "express";
import { sitemapEntries, sitemapPages } from "../modules/discovery/service";
import { absolute, escapeXml, injectHead } from "./head";
import { metadata } from "./metadata";

const declaration = '<?xml version="1.0" encoding="UTF-8"?>';
const ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const loc = (path: string) => "<loc>" + escapeXml(absolute(path)) + "</loc>";
const maxPage = 999_999;
export const seoRoutes = Router();

seoRoutes.get("/robots.txt", (_req, res) =>
  res
    .type("text/plain")
    .send(
      `User-agent: *\nDisallow: /api/\nSitemap: ${absolute("/sitemap.xml")}\n`,
    ),
);
seoRoutes.get("/sitemap.xml", async (_req, res) => {
  const counts = await sitemapPages();
  const pages = ["/sitemaps/site.xml"];
  for (const section of ["venues", "resources"] as const) {
    for (let index = 1; index <= Math.min(counts[section], maxPage); index++)
      pages.push(`/sitemaps/${section}-${index}.xml`);
  }
  res
    .type("application/xml")
    .send(
      declaration +
        `<sitemapindex ${ns}>` +
        pages.map((path) => "<sitemap>" + loc(path) + "</sitemap>").join("") +
        "</sitemapindex>",
    );
});
seoRoutes.get("/sitemaps/site.xml", (_req, res) => {
  res
    .type("application/xml")
    .send(
      declaration +
        `<urlset ${ns}><url>` +
        loc("/") +
        "</url><url>" +
        loc("/venues") +
        "</url></urlset>",
    );
});
seoRoutes.get(
  /^\/sitemaps\/(venues|resources)-([1-9]\d{0,5})\.xml$/,
  async (req, res, next) => {
    const section = req.params[0] === "venues" ? "venues" : "resources";
    const pages = await sitemapPages();
    const page = Number(req.params[1]);
    if (page > pages[section]) return next();
    const paths = await sitemapEntries(section, page);
    res
      .type("application/xml")
      .send(
        declaration +
          `<urlset ${ns}>` +
          paths.map((path) => "<url>" + loc(path) + "</url>").join("") +
          "</urlset>",
      );
  },
);

export function spaPage(publicDir: string): RequestHandler {
  return async (req, res, next) => {
    if (!req.accepts("html") || /\.[^/]+$/.test(req.path)) return next();
    let shell: string;
    try {
      shell = await readFile(resolve(publicDir, "index.html"), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return next();
      throw error;
    }
    const head = await metadata(req.path);
    if (head.noindex) res.set("X-Robots-Tag", "noindex, follow");
    res
      .set("Cache-Control", "no-cache")
      .status(head.missing ? 404 : 200)
      .type("html")
      .send(injectHead(shell, head));
  };
}
