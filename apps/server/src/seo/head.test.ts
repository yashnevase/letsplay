/** Keep database text inert in both HTML attributes and JSON-LD script blocks. */
import { expect, it } from "vitest";
import { injectHead } from "./head";

it("escapes stored content and replaces the SPA title once", () => {
  const input =
    "<html><head><title>Original</title></head><body></body></html>";
  const hostile = '</script><script>alert(1)</script>"';
  const output = injectHead(input, {
    title: hostile,
    description: hostile,
    path: "/venues",
    structured: { name: hostile },
  });
  expect(output).not.toContain(hostile);
  expect(output).not.toContain("Original");
  expect(output).toContain("&lt;/script&gt;");
  expect(output).toContain("\\u003c/script>");
  expect(output).toContain('rel="canonical"');
  expect(output).toContain("application/ld+json");
});
