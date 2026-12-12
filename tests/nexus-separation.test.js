import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
const websiteStudio = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

const removedNexusRuntimePaths = [
  "src/AdminDashboard.jsx", "src/AdminMatchManager.jsx", "src/AdminResultsManager.jsx", "src/PlayerAuth.jsx",
  "functions/api/admin/login.js", "functions/api/admin/logout.js", "functions/api/admin/matches.js",
  "functions/api/admin/registrations.js", "functions/api/admin/results.js", "functions/api/admin/tournaments.js",
  "functions/api/admin/verify.js", "functions/api/leaderboard.js", "functions/api/player/_auth.js",
  "functions/api/player/login.js", "functions/api/player/logout.js", "functions/api/player/matches.js",
  "functions/api/player/me.js", "functions/api/player/media.js", "functions/api/player/profile.js",
  "functions/api/player/signup.js", "functions/api/player/tournaments.js", "functions/api/register.js",
  "functions/api/team-join.js", "functions/api/teams.js", "functions/api/tournament-join.js",
  "functions/api/tournaments.js"
];

test("ACU does not ship the extracted Nexus player/admin UI or API runtime", () => {
  for (const path of removedNexusRuntimePaths) {
    assert.equal(existsSync(new URL(path, root)), false, `Nexus runtime path remains: ${path}`);
  }
  assert.equal(existsSync(new URL("nexus-extraction", root)), false);
  assert.doesNotMatch(main, /from ["']\.\/AdminDashboard["']/);
  assert.doesNotMatch(main, /from ["']\.\/PlayerAuth["']/);
  assert.doesNotMatch(main, /Admin Dashboard|Player Account/);
});

test("Website Studio remains a general-purpose builder, not the Nexus runtime", () => {
  assert.match(main, /WebsiteStudio/);
  assert.doesNotMatch(websiteStudio, /Nexus Esports|nexus-esports|Nexus Player Area|Nexus Tournament/);
  // Generic gaming/esports website templates are reusable Website Studio output.
  assert.match(websiteStudio, /Gaming \/ Esports/);
});
