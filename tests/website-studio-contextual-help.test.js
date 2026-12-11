import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Website Studio exposes a dedicated accessible toolbar help guide", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /id="ws-toolbar-help"/);
  assert.match(source, /className="ws-studio-toolbar" role="group" aria-label="Website Studio editing toolbar"/);
  assert.doesNotMatch(source, /className="ws-studio-toolbar" aria-describedby="ws-toolbar-help"/);
  assert.match(source, /Tool guide: what each Website Studio control does/);
});

test("toolbar help explains all major save, history, import, export, audit and publish controls", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const helpStart = source.indexOf('id="ws-toolbar-help"');
  const helpEnd = source.indexOf("</details>", helpStart);
  assert.ok(helpStart >= 0 && helpEnd > helpStart, "toolbar help region must exist");
  const guide = source.slice(helpStart, helpEnd);
  for (const label of [
    "Undo / Redo",
    "Save Local / Load Local",
    "My Projects / My Cloud Projects",
    "Media Library",
    "Cloud Versions / Local History",
    "Import JSON / HTML / ZIP / Folder",
    "Export Private JSON",
    "Export Website ZIP",
    "Pre-publish Quality Check",
    "Publish / Update Website"
  ]) assert.ok(guide.includes(label), `missing help entry: ${label}`);
});

test("toolbar help warns about private owner keys and demo-only integrations", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const helpStart = source.indexOf('id="ws-toolbar-help"');
  const helpEnd = source.indexOf("</details>", helpStart);
  const guide = source.slice(helpStart, helpEnd);
  assert.match(guide, /includes the Owner Key/);
  assert.match(guide, /never share it publicly/);
  assert.match(guide, /Preview-only authentication and payment placeholders are not production integrations/);
});

test("toolbar has an accessible name without referencing help content hidden in a collapsed disclosure", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /className="ws-studio-toolbar" role="group" aria-label="Website Studio editing toolbar"/);
  assert.doesNotMatch(source, /className="ws-studio-toolbar" aria-describedby="ws-toolbar-help"/);
});
