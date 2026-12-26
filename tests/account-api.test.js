import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet as getConfig } from "../functions/api/account/config.js";
import { onRequestGet as getAccount } from "../functions/api/account/me.js";
import { onRequestGet as getProjects } from "../functions/api/account/projects.js";
import { onRequestPost as claimProject } from "../functions/api/account/claim-project.js";
import { onRequestPost as loadInbox } from "../functions/api/contact-inbox/messages.js";
import { previewDatabaseIsolated, sha256Hex } from "../functions/api/_contact.js";


const SUPABASE_URL="https://example.supabase.co",JWT_SECRET="account-api-test-secret-with-enough-entropy";
function base64url(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");}
async function signedToken(claims){
 const header=base64url(new TextEncoder().encode(JSON.stringify({alg:"HS256",typ:"JWT"})));
 const payload=base64url(new TextEncoder().encode(JSON.stringify(claims)));
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(JWT_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const signature=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(header+"."+payload));
 return header+"."+payload+"."+base64url(signature);
}

test("Platform auth configuration exposes no readiness without both public Supabase settings",async()=>{
 const response=await getConfig({env:{SUPABASE_URL:"https://example.supabase.co"}});
 const data=await response.json();assert.equal(response.status,200);assert.equal(data.configured,false);assert.equal(data.supabaseAnonKey,"");
});
test("Account profile endpoint requires a verified platform session",async()=>{
 const response=await getAccount({request:new Request("https://branch-preview.ai-creation-universe.pages.dev/api/account/me"),env:{DB:{},PREVIEW_DB_ISOLATED:"true"}});
 assert.equal(response.status,401);
});
test("Account-wide project listing requires a platform session",async()=>{
 const response=await getProjects({request:new Request("https://branch-preview.ai-creation-universe.pages.dev/api/account/projects"),env:{DB:{},PREVIEW_DB_ISOLATED:"true"}});
 assert.equal(response.status,401);
});
test("Existing project claim requires sign-in before reading Owner Key data",async()=>{
 const request=new Request("https://branch-preview.ai-creation-universe.pages.dev/api/account/claim-project",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:"123e4567-e89b-42d3-a456-426614174000",ownerKey:"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk"})});
 const response=await claimProject({request,env:{DB:{},PREVIEW_DB_ISOLATED:"true"}});assert.equal(response.status,401);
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

test("Project claim rejects a signed-in but unverified account before touching project data",async()=>{
 const token=await signedToken({iss:SUPABASE_URL+"/auth/v1",aud:"authenticated",role:"authenticated",session_id:"223e4567-e89b-42d3-a456-426614174001",sub:"123e4567-e89b-42d3-a456-426614174000",email:"unverified@example.com",exp:Math.floor(Date.now()/1000)+3600});
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async url=>String(url).includes("/rpc/acu_is_current_auth_session")?Response.json(true):Response.json({id:"123e4567-e89b-42d3-a456-426614174000",email:"unverified@example.com",email_confirmed_at:null,confirmed_at:null});
 try{
  const request=new Request("https://ws-micro-140-account-session.ai-creation-universe.pages.dev/api/account/claim-project",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({projectId:"123e4567-e89b-42d3-a456-426614174000",ownerKey:"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk"})});
  const response=await claimProject({request,env:{PREVIEW_DB_ISOLATED:"true",SUPABASE_URL,SUPABASE_JWT_SECRET:JWT_SECRET,SUPABASE_ANON_KEY:"test-publishable-key",DB:{prepare(){throw new Error("Project database must not be queried for an unverified account.");}}}});
  const data=await response.json();assert.equal(response.status,403);assert.equal(data.error,"Verify your account email before linking cloud projects.");
 }finally{globalThis.fetch=originalFetch;}
});


test("Linking a project to an account preserves its separate inbox Owner Key boundary",async()=>{
 const ownerId="823e4567-e89b-42d3-a456-426614174007",projectId="923e4567-e89b-42d3-a456-426614174008";
 const ownerKey="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk",ownerHash=await sha256Hex(ownerKey);
 const token=await signedToken({iss:SUPABASE_URL+"/auth/v1",aud:"authenticated",role:"authenticated",session_id:"223e4567-e89b-42d3-a456-426614174001",sub:ownerId,email:"inbox-owner@example.com",exp:Math.floor(Date.now()/1000)+3600});
 const projectRow={owner_key_hash:ownerHash,owner_user_id:null};
 const inboxOwner={project_id:projectId,site_name:"Linked Inbox Site",owner_key_hash:ownerHash};
 const inboxMessages=[{id:1,sender_name:"Visitor",sender_email:"visitor@example.com",message:"Still owner-scoped",is_read:0,created_at:"2026-12-26T00:00:00.000Z"}];
 const DB={prepare(sql){const query=sql.replace(/\s+/g," ").trim();return{bind(...values){return{
  first:async()=>{
   if(query.startsWith("SELECT owner_key_hash,owner_user_id FROM website_cloud_projects"))return projectRow;
   if(query.includes("FROM website_contact_owners"))return inboxOwner;
   if(query.includes("FROM website_contact_retention"))return null;
   return null;
  },
  run:async()=>{
   if(query.startsWith("UPDATE website_cloud_projects SET owner_user_id")){projectRow.owner_user_id=values[0];return{meta:{changes:1}};}
   if(query.startsWith("DELETE FROM website_contact_messages"))return{meta:{changes:0}};
   return{meta:{changes:0}};
  },
  all:async()=>query.includes("FROM website_contact_messages")?{results:inboxMessages}:{results:[]}
 };}};}};
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async url=>String(url).includes("/rpc/acu_is_current_auth_session")?Response.json(true):Response.json({id:ownerId,email:"inbox-owner@example.com",email_confirmed_at:"2026-12-26T00:00:00Z"});
 try{
  const linkRequest=new Request("https://ws-micro-140-account-session.ai-creation-universe.pages.dev/api/account/claim-project",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({projectId,ownerKey})});
  const linked=await claimProject({request:linkRequest,env:{PREVIEW_DB_ISOLATED:"true",SUPABASE_URL,SUPABASE_JWT_SECRET:JWT_SECRET,SUPABASE_ANON_KEY:"test-publishable-key",DB}});
  assert.equal(linked.status,200);assert.equal(projectRow.owner_user_id,ownerId);assert.equal(inboxOwner.owner_key_hash,ownerHash);
  const inbox=await loadInbox({request:new Request("https://branch-preview.ai-creation-universe.pages.dev/api/contact-inbox/messages",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+ownerKey},body:JSON.stringify({projectId})}),env:{PREVIEW_DB_ISOLATED:"true",DB}});
  const data=await inbox.json();assert.equal(inbox.status,200);assert.equal(data.messages[0].message,"Still owner-scoped");
  const wrong=await loadInbox({request:new Request("https://branch-preview.ai-creation-universe.pages.dev/api/contact-inbox/messages",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+ownerKey+"wrong"},body:JSON.stringify({projectId})}),env:{PREVIEW_DB_ISOLATED:"true",DB}});
  assert.equal(wrong.status,401);
 }finally{globalThis.fetch=originalFetch;}
});

test("Account project listing is scoped to the verified JWT subject, not a caller-supplied userId",async()=>{
 const ownerId="323e4567-e89b-42d3-a456-426614174002";
 const token=await signedToken({iss:SUPABASE_URL+"/auth/v1",aud:"authenticated",role:"authenticated",session_id:"223e4567-e89b-42d3-a456-426614174001",sub:ownerId,email:"owner@example.com",exp:Math.floor(Date.now()/1000)+3600});
 const originalFetch=globalThis.fetch;let query="",bound=[];
 globalThis.fetch=async url=>String(url).includes("/rpc/acu_is_current_auth_session")?Response.json(true):Response.json({id:ownerId,email:"owner@example.com",email_confirmed_at:"2026-12-26T00:00:00Z"});
 const DB={prepare(sql){query=sql;return{bind(...values){bound=values;return{all:async()=>({results:[]})};}};}};
 try{
  const request=new Request("https://ws-micro-140-account-session.ai-creation-universe.pages.dev/api/account/projects?userId=423e4567-e89b-42d3-a456-426614174003",{headers:{Authorization:"Bearer "+token}});
  const response=await getProjects({request,env:{PREVIEW_DB_ISOLATED:"true",SUPABASE_URL,SUPABASE_JWT_SECRET:JWT_SECRET,SUPABASE_ANON_KEY:"test-publishable-key",DB}});
  assert.equal(response.status,200);assert.match(query,/WHERE owner_user_id=\?/);assert.deepEqual(bound,[ownerId]);
 }finally{globalThis.fetch=originalFetch;}
});

test("Project claim refuses to transfer a project already owned by another verified account",async()=>{
 const ownerId="523e4567-e89b-42d3-a456-426614174004",otherOwnerId="623e4567-e89b-42d3-a456-426614174005";
 const ownerKey="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ownerKey));
 const ownerKeyHash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
 const token=await signedToken({iss:SUPABASE_URL+"/auth/v1",aud:"authenticated",role:"authenticated",session_id:"223e4567-e89b-42d3-a456-426614174001",sub:ownerId,email:"second@example.com",exp:Math.floor(Date.now()/1000)+3600});
 const originalFetch=globalThis.fetch;let updateAttempted=false;
 globalThis.fetch=async url=>String(url).includes("/rpc/acu_is_current_auth_session")?Response.json(true):Response.json({id:ownerId,email:"second@example.com",email_confirmed_at:"2026-12-26T00:00:00Z"});
 const DB={prepare(sql){return{bind(){return{first:async()=>sql.startsWith("SELECT owner_key_hash,owner_user_id")?{owner_key_hash:ownerKeyHash,owner_user_id:otherOwnerId}:null,run:async()=>{updateAttempted=true;return{meta:{changes:1}};}};}};}};
 try{
  const request=new Request("https://ws-micro-140-account-session.ai-creation-universe.pages.dev/api/account/claim-project",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({projectId:"723e4567-e89b-42d3-a456-426614174006",ownerKey})});
  const response=await claimProject({request,env:{PREVIEW_DB_ISOLATED:"true",SUPABASE_URL,SUPABASE_JWT_SECRET:JWT_SECRET,SUPABASE_ANON_KEY:"test-publishable-key",DB}});
  const data=await response.json();assert.equal(response.status,409);assert.equal(data.error,"This website is already linked to another account.");assert.equal(updateAttempted,false);
 }finally{globalThis.fetch=originalFetch;}
});
