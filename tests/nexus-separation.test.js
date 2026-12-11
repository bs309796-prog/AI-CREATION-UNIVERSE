import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
const websiteStudio = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const nexusManifest = JSON.parse(readFileSync(new URL("../src/managed-projects/nexus-esports.json", import.meta.url), "utf8"));

const removedNexusRuntimePaths = [
  "src/AdminDashboard.jsx",
  "src/AdminMatchManager.jsx",
  "src/AdminResultsManager.jsx",
  "src/PlayerAuth.jsx",
  "functions/api/admin/login.js",
  "functions/api/admin/logout.js",
  "functions/api/admin/matches.js",
  "functions/api/admin/registrations.js",
  "functions/api/admin/results.js",
  "functions/api/admin/tournaments.js",
  "functions/api/admin/verify.js",
  "functions/api/leaderboard.js",
  "functions/api/player/_auth.js",
  "functions/api/player/login.js",
  "functions/api/player/logout.js",
  "functions/api/player/matches.js",
  "functions/api/player/me.js",
  "functions/api/player/media.js",
  "functions/api/player/profile.js",
  "functions/api/player/signup.js",
  "functions/api/player/tournaments.js",
  "functions/api/register.js",
  "functions/api/team-join.js",
  "functions/api/teams.js",
  "functions/api/tournament-join.js",
  "functions/api/tournaments.js"
];

test("ACU does not ship the extracted Nexus runtime or player/admin entry points", () => {
  for (const path of removedNexusRuntimePaths) {
    assert.equal(existsSync(new URL(path, root)), false, `Nexus runtime path remains: ${path}`);
  }
  assert.equal(existsSync(new URL("nexus-extraction", root)), false, "Nexus source copy remains inside ACU");
  assert.doesNotMatch(main, /from ["']\.\/AdminDashboard["']/);
  assert.doesNotMatch(main, /from ["']\.\/PlayerAuth["']/);
  assert.doesNotMatch(main, /Admin Dashboard|Player Account/);
});

test("ACU keeps its own Website Studio and the Nexus managed-project relationship", () => {
  assert.match(main, /import WebsiteStudio from ["']\.\/WebsiteStudio["']/);
  assert.equal(existsSync(new URL("src/WebsiteStudio.jsx", root)), true);
  assert.equal(existsSync(new URL("src/managed-projects/nexus-esports.json", root)), true);
});


test("Website Studio links to the independent Nexus Preview without enabling production publishing", () => {
  assert.match(websiteStudio, /href=\{nexusManagedProject\.deployment\.previewUrl\}/);
  assert.match(websiteStudio, /Open Nexus Preview/);
  assert.match(websiteStudio, /Standalone Preview is available; production publishing remains disabled\./);
  assert.equal(nexusManifest.source.repository, "bs309796-prog/nexus-esports");
  assert.equal(nexusManifest.deployment.productionEnabled, false);
  assert.equal(nexusManifest.resources.d1.databaseId, "4f49f12c-27b9-4ba5-9798-5b2c74046894");
  assert.equal(nexusManifest.safeguards.usesAcuProductionDatabase, false);
});
