import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet as getConfig } from "../functions/api/account/config.js";
import { onRequestGet as getAccount } from "../functions/api/account/me.js";
import { onRequestGet as getProjects } from "../functions/api/account/projects.js";
import { onRequestPost as claimProject } from "../functions/api/account/claim-project.js";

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
