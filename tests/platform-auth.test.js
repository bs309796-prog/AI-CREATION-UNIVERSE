import test from "node:test";
import assert from "node:assert/strict";
import { getPlatformUser, verifySupabaseAccessToken, publicPlatformAuthConfig } from "../functions/api/_platform-auth.js";
const URL="https://example.supabase.co",SECRET="unit-test-secret-with-enough-entropy";
function b64(value){return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");}
async function token(claims){
 const head=b64(new TextEncoder().encode(JSON.stringify({alg:"HS256",typ:"JWT"})));
 const body=b64(new TextEncoder().encode(JSON.stringify(claims)));
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(head+"."+body));
 return head+"."+body+"."+b64(sig);
}
const claims={iss:URL+"/auth/v1",aud:"authenticated",role:"authenticated",session_id:"223e4567-e89b-42d3-a456-426614174001",sub:"123e4567-e89b-42d3-a456-426614174000",email:"user@example.com",email_confirmed_at:"2026-12-01T00:00:00Z",exp:Math.floor(Date.now()/1000)+3600};
test("No Authorization header is treated as an anonymous session",async()=>{assert.equal(await getPlatformUser(new Request("https://site.test"),{}),null);});
test("Malformed or invalid bearer sessions are rejected",async()=>{await assert.rejects(()=>getPlatformUser(new Request("https://site.test",{headers:{Authorization:"Bearer bad"}}),{SUPABASE_URL:URL}),/Invalid platform session token/);});
test("Supabase HS256 access token signature and claims are verified",async()=>{const jwt=await token(claims);const originalFetch=globalThis.fetch;globalThis.fetch=async(url)=>String(url).includes("/rpc/acu_is_current_auth_session")?Response.json(true):Response.json({id:claims.sub,email:claims.email,email_confirmed_at:claims.email_confirmed_at});try{const user=await verifySupabaseAccessToken(jwt,{SUPABASE_URL:URL,SUPABASE_JWT_SECRET:SECRET,SUPABASE_ANON_KEY:"test-publishable-key"});assert.equal(user.id,claims.sub);assert.equal(user.email,"user@example.com");assert.equal(user.emailVerified,true);}finally{globalThis.fetch=originalFetch;}});
test("Expired Supabase access tokens are rejected",async()=>{const jwt=await token({...claims,exp:Math.floor(Date.now()/1000)-10});await assert.rejects(()=>verifySupabaseAccessToken(jwt,{SUPABASE_URL:URL,SUPABASE_JWT_SECRET:SECRET}),/expired/);});
test("Public auth config never reports ready without both public settings",()=>{assert.equal(publicPlatformAuthConfig({SUPABASE_URL:URL}).configured,false);assert.equal(publicPlatformAuthConfig({SUPABASE_URL:URL,SUPABASE_ANON_KEY:"public-key"}).configured,true);});
test("A revoked Supabase session is rejected by the active-session RPC",async()=>{const jwt=await token(claims);const originalFetch=globalThis.fetch;let requestedUrl="";globalThis.fetch=async(url)=>{requestedUrl=String(url);return new Response("false",{status:200,headers:{"Content-Type":"application/json"}});};try{await assert.rejects(()=>verifySupabaseAccessToken(jwt,{SUPABASE_URL:URL,SUPABASE_JWT_SECRET:SECRET,SUPABASE_ANON_KEY:"test-publishable-key"}),error=>error.status===401&&/signed out or revoked/.test(error.message));assert.equal(requestedUrl,URL+"/rest/v1/rpc/acu_is_current_auth_session");}finally{globalThis.fetch=originalFetch;}});
test("A Supabase session RPC outage fails closed",async()=>{const jwt=await token(claims);const originalFetch=globalThis.fetch;globalThis.fetch=async()=>new Response("unavailable",{status:503});try{await assert.rejects(()=>verifySupabaseAccessToken(jwt,{SUPABASE_URL:URL,SUPABASE_JWT_SECRET:SECRET,SUPABASE_ANON_KEY:"test-publishable-key"}),error=>error.status===503);}finally{globalThis.fetch=originalFetch;}});


test("public account config exposes only Supabase URL and anon key, never server secrets", () => {
 const config = publicPlatformAuthConfig({
  SUPABASE_URL: URL,
  SUPABASE_ANON_KEY: "public-anon-key",
  SUPABASE_JWT_SECRET: "private-jwt-secret",
  SUPABASE_SERVICE_ROLE_KEY: "private-service-role-key"
 });
 assert.deepEqual(config, {
  configured: true,
  hasSupabaseUrl: true,
  hasSupabaseAnonKey: true,
  supabaseUrl: URL,
  supabaseAnonKey: "public-anon-key"
 });
 assert.doesNotMatch(JSON.stringify(config), /private-jwt-secret|private-service-role-key/);
});
