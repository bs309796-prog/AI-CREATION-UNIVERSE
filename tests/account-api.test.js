import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet as getConfig } from "../functions/api/account/config.js";
import { onRequestGet as getAccount } from "../functions/api/account/me.js";
import { onRequestGet as getProjects } from "../functions/api/account/projects.js";
import { onRequestPost as claimProject, linkProjectToUser } from "../functions/api/account/claim-project.js";
import { previewDatabaseIsolated } from "../functions/api/_contact.js";

test("Platform auth configuration exposes no readiness without both public Supabase settings",async()=>{
 const response=await getConfig({env:{SUPABASE_URL:"https://example.supabase.co"}});
 const data=await response.json();assert.equal(response.status,200);assert.equal(data.configured,false);assert.equal(data.supabaseAnonKey,"");
});
test("Account profile endpoint requires a verified platform session",async()=>{
 const response=await getAccount({request:new Request("https://site.test/api/account/me"),env:{DB:{}}});
 assert.equal(response.status,401);
});
test("Account-wide project listing requires a platform session",async()=>{
 const response=await getProjects({request:new Request("https://site.test/api/account/projects"),env:{DB:{}}});
 assert.equal(response.status,401);
});
test("Existing project claim requires sign-in before reading Owner Key data",async()=>{
 const request=new Request("https://site.test/api/account/claim-project",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:"123e4567-e89b-42d3-a456-426614174000",ownerKey:"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk"})});
 const response=await claimProject({request,env:{DB:{}}});assert.equal(response.status,401);
});

test("Concurrent project claim reports conflict when another account wins the conditional update",async()=>{
 const db = { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 0 } }), first: async () => ({ owner_user_id: "other-user" }) }) }) };
 assert.equal(await linkProjectToUser(db,"123e4567-e89b-42d3-a456-426614174000","current-user"),false);
});
test("Project claim remains idempotently successful for the same linked account",async()=>{
 const db = { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 0 } }), first: async () => ({ owner_user_id: "current-user" }) }) }) };
 assert.equal(await linkProjectToUser(db,"123e4567-e89b-42d3-a456-426614174000","current-user"),true);
});
test("Successful conditional project claim is accepted without a follow-up read",async()=>{
 let reads=0;
 const db = { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => { reads++; return null; } }) }) };
 assert.equal(await linkProjectToUser(db,"123e4567-e89b-42d3-a456-426614174000","current-user"),true);
 assert.equal(reads,0);
});

test("Account profile, project listing and project claim block Preview access to shared D1", async () => {
 const base = "http://localhost:8788/api/account/";
 const env = { DB: {} };
 const meRequest = new Request(base + "me");
 assert.equal(previewDatabaseIsolated(meRequest, env), false);
 const me = await getAccount({ request: meRequest, env });
 const projects = await getProjects({ request: new Request(base + "projects"), env });
 const claimRequest = new Request(base + "claim-project", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: "123e4567-e89b-42d3-a456-426614174000", ownerKey: "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk" }) });
 const claim = await claimProject({ request: claimRequest, env });
 assert.equal(me.status, 503);
 assert.equal(projects.status, 503);
 assert.equal(claim.status, 503);
});
