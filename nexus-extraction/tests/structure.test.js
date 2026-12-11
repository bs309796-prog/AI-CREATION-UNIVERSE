import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const workspace = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = (relative) => join(workspace, relative);

const requiredFiles = [
  "src/main.jsx", "src/PlayerAuth.jsx", "src/AdminDashboard.jsx",
  "src/AdminMatchManager.jsx", "src/AdminResultsManager.jsx", "src/style.css",
  "functions/api/register.js", "functions/api/tournaments.js",
  "functions/api/tournament-join.js", "functions/api/leaderboard.js",
  "functions/api/teams.js", "functions/api/team-join.js",
  "functions/api/player/_auth.js", "functions/api/player/login.js",
  "functions/api/player/logout.js", "functions/api/player/me.js",
  "functions/api/player/matches.js", "functions/api/player/media.js",
  "functions/api/player/profile.js", "functions/api/player/signup.js",
  "functions/api/player/tournaments.js", "functions/api/admin/login.js",
  "functions/api/admin/logout.js", "functions/api/admin/matches.js",
  "functions/api/admin/registrations.js", "functions/api/admin/results.js",
  "functions/api/admin/tournaments.js", "functions/api/admin/verify.js",
  "migrations/0001_nexus_schema.sql", "wrangler.jsonc"
];

test("Nexus standalone extraction contains every identified UI/API source", () => {
  for (const relative of requiredFiles) {
    assert.equal(existsSync(file(relative)), true, `Missing ${relative}`);
  }
});

test("standalone entrypoint does not import ACU platform modules", () => {
  const entry = readFileSync(file("src/main.jsx"), "utf8");
  assert.match(entry, /from ["']\.\/PlayerAuth["']/);
  assert.match(entry, /from ["']\.\/AdminDashboard["']/);
  assert.doesNotMatch(entry, /WebsiteStudio|DashboardHome|WorkspacePages/);
});

test("Nexus migration includes all 11 extracted data tables", () => {
  const migration = readFileSync(file("migrations/0001_nexus_schema.sql"), "utf8");
  for (const table of [
    "players", "player_sessions", "tournaments", "tournament_players",
    "tournament_registrations", "teams", "team_members", "matches",
    "match_results", "notifications", "admin_audit_logs"
  ]) assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
});

test("Nexus config points only to independent D1 and KV targets", () => {
  const config = readFileSync(file("wrangler.jsonc"), "utf8");
  assert.match(config, /nexus-esports-db/);
  assert.match(config, /4f49f12c-27b9-4ba5-9798-5b2c74046894/);
  assert.match(config, /PROFILE_MEDIA/);
  assert.match(config, /bebf2c53e635407fa946add0aae60fa1/);
  assert.doesNotMatch(config, /acu-main-db|7748e174-b1ff-4d00-ae99-33155bd2dafb/);
});

test("player media API uses the isolated KV binding rather than R2", () => {
  const media = readFileSync(file("functions/api/player/media.js"), "utf8");
  assert.match(media, /PROFILE_MEDIA\.put/);
  assert.match(media, /PROFILE_MEDIA\.getWithMetadata/);
  assert.doesNotMatch(media, /writeHttpMetadata/);
});

test("public landing page loads tournaments and preserves legacy registration", () => {
  const entry = readFileSync(file("src/main.jsx"), "utf8");
  assert.match(entry, /fetch\(["']\/api\/tournaments["']/);
  assert.match(entry, /fetch\(["']\/api\/register["']/);
  assert.match(entry, /Featured/);
  assert.match(entry, /Join now/);
  assert.match(entry, /Player Login/);
});


test("Nexus authentication uses Nexus-specific player and admin cookies", () => {
  const playerAuth = readFileSync(file("functions/api/player/_auth.js"), "utf8");
  const playerLogout = readFileSync(file("functions/api/player/logout.js"), "utf8");
  const adminFiles = [
    "functions/api/admin/login.js",
    "functions/api/admin/logout.js",
    "functions/api/admin/verify.js",
    "functions/api/admin/matches.js",
    "functions/api/admin/registrations.js",
    "functions/api/admin/results.js",
    "functions/api/admin/tournaments.js"
  ];
  assert.match(playerAuth, /nexus_player_session/);
  assert.match(playerLogout, /nexus_player_session/);
  for (const relative of adminFiles) {
    const source = readFileSync(file(relative), "utf8");
    assert.match(source, /nexus_admin_session/, `Missing Nexus admin cookie in ${relative}`);
    assert.doesNotMatch(source, /acu_admin_session/, `Legacy ACU admin cookie remains in ${relative}`);
  }
  assert.doesNotMatch(playerAuth, /acu_player_session/);
  assert.doesNotMatch(playerLogout, /acu_player_session/);
});

test("player signup never exposes internal server error details", () => {
  const signup = readFileSync(file("functions/api/player/signup.js"), "utf8");
  assert.match(signup, /Signup could not be completed\. Please try again\./);
  assert.doesNotMatch(signup, /Signup failed at \$\{step\}/);
  assert.match(signup, /console\.error\("PLAYER_SIGNUP_ERROR:"/);
});

test("team joins enforce capacity and one-team-per-player atomically", () => {
  const join = readFileSync(file("functions/api/team-join.js"), "utf8");
  assert.match(join, /INSERT INTO team_members[\s\S]*?SELECT \?, \?, 'member'/);
  assert.match(join, /SELECT COUNT\(\*\)[\s\S]*?FROM team_members[\s\S]*?team_id = \?/);
  assert.match(join, /WHEN 'duo' THEN 2[\s\S]*?WHEN 'squad' THEN 4/);
  assert.match(join, /NOT EXISTS \([\s\S]*?tm\.player_id = \?/);
  assert.match(join, /ON CONFLICT\(team_id, player_id\) DO NOTHING/);
});

test("team creation atomically inserts the team and captain membership", () => {
  const teams = readFileSync(file("functions/api/teams.js"), "utf8");
  assert.match(teams, /env\.DB\.batch\(\[/);
  assert.match(teams, /INSERT INTO teams/);
  assert.match(teams, /INSERT INTO team_members \(team_id, player_id, member_role\)[\s\S]*?SELECT id, \?, 'captain'/);
  assert.match(teams, /created\[1\]\?\.meta\?\.changes !== 1/);
});

test("team join response reports the database member count without double counting", () => {
  const join = readFileSync(file("functions/api/team-join.js"), "utf8");
  assert.match(join, /memberCount: currentMembers,/);
  assert.doesNotMatch(join, /memberCount: currentMembers \+ 1/);
});


test("Nexus exposes a safe Website Studio managed-project manifest", () => {
  const manifest = JSON.parse(readFileSync(file("acu-project.json"), "utf8"));
  assert.equal(manifest.projectId, "nexus-esports");
  assert.equal(manifest.parentPlatform, "AI Creation Universe");
  assert.equal(manifest.parentModule, "Website Studio");
  assert.equal(manifest.projectType, "managed-application");
  assert.equal(manifest.lifecycle, "preview-validation");
  assert.equal(manifest.deployment.projectName, "nexus-esports");
  assert.match(manifest.deployment.previewUrl, /^https:\/\//);
  assert.equal(manifest.deployment.productionUrl, null);
  assert.equal(manifest.deployment.productionEnabled, false);
  assert.equal(manifest.capabilities.openPreview, true);
  assert.equal(manifest.capabilities.publishUpdate, false);
  assert.equal(manifest.capabilities.editAsStaticWebsite, false);
  assert.equal(manifest.resources.d1.databaseName, "nexus-esports-db");
  assert.equal(manifest.resources.kv.binding, "PROFILE_MEDIA");
  assert.equal(manifest.safeguards.usesAcuProductionDatabase, false);
  assert.equal(manifest.safeguards.sharesAcuRuntime, false);
  assert.deepEqual(manifest.requiredSecrets, ["ADMIN_PASSWORD"]);
  assert.equal(manifest.secretStatus.preview, "not-configured");
  assert.equal(manifest.secretStatus.production, "not-configured");
  assert.doesNotMatch(JSON.stringify(manifest), /ownerKey|secretValue|passwordValue/i);
});
