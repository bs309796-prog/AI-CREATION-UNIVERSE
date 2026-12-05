import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("exported and published pages emit one robots directive that respects page noindex", () => {
  const robotsTags = [...source.matchAll(/<meta name="robots" content="([^"]+)">/g)];
  assert.equal(robotsTags.length, 1, "page HTML template must emit exactly one robots directive");
  assert.match(
    source,
    /<meta name="robots" content="\$\{page\.noIndex === true \? "noindex, nofollow" : "index,follow"\}">/
  );
  assert.match(source, /filter\(page => page\.noIndex !== true\)/, "noindex pages must remain excluded from sitemap.xml");
});
