/** Escape metadata independently for HTML and JSON-LD script contexts. */
import { env } from "../config/env";

export interface Head {
  title: string;
  description: string;
  path?: string;
  image?: string;
  structured?: object;
  noindex?: boolean;
  missing?: boolean;
}

const entities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const escapeXml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
export const absolute = (path: string) => new URL(path, env.APP_BASE_URL).href;

function imageUrl(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value, env.APP_BASE_URL);
    if (["http:", "https:"].includes(url.protocol)) return url.href;
  } catch {
    // A malformed cover URL does not prevent public metadata from rendering.
  }
}

const meta = (key: string, content: string, attr = "name") =>
  `<meta ${attr}="${key}" content="${escapeXml(content)}">`;

function socialTags(head: Head, canonical: string) {
  const image = imageUrl(head.image);
  const result = [
    meta("og:url", canonical, "property"),
    meta("og:type", "website", "property"),
    meta("og:title", head.title, "property"),
    meta("og:description", head.description, "property"),
    meta("twitter:card", image ? "summary_large_image" : "summary"),
    meta("twitter:title", head.title),
    meta("twitter:description", head.description),
  ];
  if (image)
    result.push(
      meta("og:image", image, "property"),
      meta("twitter:image", image),
    );
  return result;
}

export function injectHead(shell: string, head: Head) {
  const tags = [
    `<title>${escapeXml(head.title)}</title>`,
    meta("description", head.description),
  ];
  if (head.noindex) tags.push(meta("robots", "noindex, follow"));
  if (head.path && !head.noindex) {
    const url = absolute(head.path);
    tags.push(
      `<link rel="canonical" href="${escapeXml(url)}">`,
      ...socialTags(head, url),
    );
  }
  if (head.structured)
    tags.push(
      '<script type="application/ld+json">' +
        JSON.stringify(head.structured).replace(/</g, "\\u003c") +
        "</script>",
    );
  return shell
    .replace(/<title>[^<]*<\/title>/i, "")
    .replace("</head>", () => tags.join("\n") + "\n</head>");
}
