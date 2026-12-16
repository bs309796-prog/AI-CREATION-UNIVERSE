import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Owner Inbox private backup reports success only after download completes", () => {
  const start = source.indexOf("const downloadPrivateBackup = () =>");
  const end = source.indexOf("const refreshSavedProjects", start);
  assert.ok(start >= 0 && end > start, "Owner Inbox private backup handler boundaries must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /try\s*\{[\s\S]*?triggerBlobDownload\([\s\S]*?\);[\s\S]*?outcome: "success"/);
  assert.match(handler, /catch\s*\{[\s\S]*?outcome: "error"[\s\S]*?Private backup download failed/);
  assert.match(handler, /PRIVATE-project-backup\.json/);
  assert.match(handler, /Owner Key/);
});

test("Owner Inbox private backup does not claim success in the failure handler", () => {
  const start = source.indexOf("const downloadPrivateBackup = () =>");
  const end = source.indexOf("const refreshSavedProjects", start);
  const handler = source.slice(start, end);
  const catchStart = handler.indexOf("} catch {");
  assert.ok(catchStart >= 0, "private backup failure handler must exist");
  assert.doesNotMatch(handler.slice(catchStart), /Private backup downloaded/);
});
