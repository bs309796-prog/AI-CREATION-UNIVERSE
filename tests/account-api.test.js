import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet as getConfig } from "../functions/api/account/config.js";
import { onRequestGet as getAccount } from "../functions/api/account/me.js";
import { onRequestGet as getProjects } from "../functions/api/account/projects.js";
import { onRequestPost as claimProject } from "../functions/api/account/claim-project.js";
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


const TEST_SUPABASE_URL = "https://acu-test.supabase.co";
const TEST_JWT_SECRET = "website-studio-account-directory-test-secret";
const TEST_USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LINKED_PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const LINKED_OWNER_KEY = "A".repeat(48);

function base64Url(bytes) {
 const binary = typeof bytes === "string" ? bytes : String.fromCharCode(...new Uint8Array(bytes));
 return btoa(binary).replace(/=/g,"").replace(/\\+/g,"-").replace(/\\//g,"_");
}
async function makePlatformToken(userId=TEST_USER_ID) {
 const header=base64Url(JSON.stringify({alg:"HS256",typ:"JWT"}));
 const claims=base64Url(JSON.stringify({
  sub:userId,iss:TEST_SUPABASE_URL+"/auth/v1",aud:"authenticated",role:"authenticated",
  email:"verified@example.test",email_confirmed_at:new Date().toISOString(),exp:Math.floor(Date.now()/1000)+3600
 }));
 const signed=header+"."+claims;
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(TEST_JWT_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const signature=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(signed));
 return signed+"."+base64Url(signature);
}
function accountRequest(path,token,method="GET",body) {
 return new Request("https://site.test/api/account/"+path,{
  method,headers:{"Authorization":"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},
  ...(body?{body:JSON.stringify(body)}:{})
 });
}

test("claiming an existing cloud project preserves its Website ID in the account-wide directory", async () => {
 const { sha256Hex } = await import("../functions/api/_contact.js");
 const ownerHash=await sha256Hex(LINKED_OWNER_KEY);
 const rows=new Map([
  [LINKED_PROJECT_ID,{project_id:LINKED_PROJECT_ID,owner_key_hash:ownerHash,owner_user_id:null,project_name:"Continuity Website",current_version:7,created_at:"2026-12-01T00:00:00.000Z",updated_at:"2026-12-22T00:00:00.000Z"}],
  ["223e4567-e89b-42d3-a456-426614174000",{project_id:"223e4567-e89b-42d3-a456-426614174000",owner_key_hash:"unused",owner_user_id:OTHER_USER_ID,project_name:"Another user's website",current_version:2,created_at:"2026-12-02T00:00:00.000Z",updated_at:"2026-12-21T00:00:00.000Z"}]
 ]);
 const db={prepare(sql){const query=sql.replace(/\\s+/g," ").trim();return{bind(...values){return{
  async first(){if(query.includes("FROM website_cloud_projects")&&query.startsWith("SELECT owner_key_hash"))return rows.get(values[0])||null;return null;},
  async run(){if(query.startsWith("UPDATE website_cloud_projects SET owner_user_id=")){const [userId,updatedAt,projectId,allowedUserId]=values;const row=rows.get(projectId);if(row&&(!row.owner_user_id||row.owner_user_id===allowedUserId)){row.owner_user_id=userId;row.updated_at=updatedAt;return{success:true,meta:{changes:1}};}return{success:true,meta:{changes:0}};}throw new Error("Unexpected account API SQL: "+query);},
  async all(){assert.match(query,/WHERE owner_user_id=\\? ORDER BY updated_at DESC LIMIT 100/);const [userId]=values;return{results:[...rows.values()].filter(row=>row.owner_user_id===userId)};}
 };}};}};
 const token=await makePlatformToken();
 const env={DB:db,SUPABASE_URL:TEST_SUPABASE_URL,SUPABASE_JWT_SECRET:TEST_JWT_SECRET};
 const claimResponse=await claimProject({request:accountRequest("claim-project",token,"POST",{projectId:LINKED_PROJECT_ID,ownerKey:LINKED_OWNER_KEY}),env});
 const claimData=await claimResponse.json();
 assert.equal(claimResponse.status,200);
 assert.equal(claimData.success,true);
 assert.equal(rows.get(LINKED_PROJECT_ID).owner_user_id,TEST_USER_ID);
 assert.equal(rows.get(LINKED_PROJECT_ID).project_id,LINKED_PROJECT_ID);

 const directoryResponse=await getProjects({request:accountRequest("projects",token),env});
 const directory=await directoryResponse.json();
 assert.equal(directoryResponse.status,200);
 assert.equal(directory.success,true);
 assert.equal(directory.projects.length,1);
 assert.equal(directory.projects[0].projectId,LINKED_PROJECT_ID);
 assert.equal(directory.projects[0].name,"Continuity Website");
 assert.equal(directory.projects[0].version,7);
 assert.equal(directory.projects[0].projectId,rows.get(LINKED_PROJECT_ID).project_id);
 assert.equal(directory.projects.some(project=>project.projectId==="223e4567-e89b-42d3-a456-426614174000"),false);
});

test("a different signed-in account cannot claim or list another owner's cloud project", async () => {
 const { sha256Hex } = await import("../functions/api/_contact.js");
 const ownerHash=await sha256Hex(LINKED_OWNER_KEY);
 const row={project_id:LINKED_PROJECT_ID,owner_key_hash:ownerHash,owner_user_id:OTHER_USER_ID,project_name:"Private website",current_version:4,created_at:"2026-12-01T00:00:00.000Z",updated_at:"2026-12-22T00:00:00.000Z"};
 const db={prepare(sql){const query=sql.replace(/\\s+/g," ").trim();return{bind(...values){return{
  async first(){return query.includes("FROM website_cloud_projects")?row:null;},
  async run(){throw new Error("A foreign project must not be relinked.");},
  async all(){assert.match(query,/WHERE owner_user_id=\\? ORDER BY updated_at DESC LIMIT 100/);return{results:row.owner_user_id===values[0]?[row]:[]};}
 };}};}};
 const token=await makePlatformToken(TEST_USER_ID);
 const env={DB:db,SUPABASE_URL:TEST_SUPABASE_URL,SUPABASE_JWT_SECRET:TEST_JWT_SECRET};
 const claimResponse=await claimProject({request:accountRequest("claim-project",token,"POST",{projectId:LINKED_PROJECT_ID,ownerKey:LINKED_OWNER_KEY}),env});
 assert.equal(claimResponse.status,409);
 const directoryResponse=await getProjects({request:accountRequest("projects",token),env});
 const directory=await directoryResponse.json();
 assert.equal(directoryResponse.status,200);
 assert.deepEqual(directory.projects,[]);
});
