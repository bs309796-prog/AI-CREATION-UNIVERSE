import test from "node:test";
import assert from "node:assert/strict";
import { verifyWebsitePublicOrigin, withWebsiteCors, websitePreflightResponse } from "../functions/api/_website-public-origin.js";
const PROJECT="123e4567-e89b-42d3-a456-426614174000";
function dbFor(pages,shared,sharedHostname="custom.example.com"){return{prepare(sql){return{bind(){return{async first(){if(sql.includes("website_published_origins"))return pages?{hostname:"shop.example.com"}:null;if(sql.includes("website_site_domains"))return shared?{hostname:sharedHostname}:null;return null;}};}};}};}
test("same-origin requests are allowed without a published-origin record",async()=>{const request=new Request("https://builder.example/api/website-store",{headers:{Origin:"https://builder.example"}});const access=await verifyWebsitePublicOrigin(request,{DB:{}},PROJECT);assert.equal(access.allowed,true);assert.equal(access.origin,"https://builder.example");});
test("unregistered cross-origin requests are rejected",async()=>{const request=new Request("https://builder.example/api/website-store",{headers:{Origin:"https://attacker.example"}});const access=await verifyWebsitePublicOrigin(request,{DB:dbFor(false,false)},PROJECT);assert.equal(access.allowed,false);});
test("verified Pages publishing origin is allowed",async()=>{const request=new Request("https://builder.example/api/website-store",{headers:{Origin:"https://shop.example.com"}});const access=await verifyWebsitePublicOrigin(request,{DB:dbFor(true,false)},PROJECT);assert.equal(access.allowed,true);});
test("verified shared-hosting domain is allowed",async()=>{const request=new Request("https://builder.example/api/website-store",{headers:{Origin:"https://custom.example.com"}});const access=await verifyWebsitePublicOrigin(request,{DB:dbFor(false,true)},PROJECT);assert.equal(access.allowed,true);});
test("stable platform URL remains a verified public origin for the published test project",async()=>{
 const hostname=`site-${PROJECT}.sites.example.test`;
 const request=new Request("https://builder.example/api/website-store",{headers:{Origin:`https://${hostname}`}});
 const access=await verifyWebsitePublicOrigin(request,{DB:dbFor(false,true,hostname)},PROJECT);
 assert.equal(access.allowed,true);
 assert.equal(access.origin,`https://${hostname}`);
});
test("CORS response echoes only the verified origin",()=>{const response=withWebsiteCors(Response.json({ok:true}),"https://shop.example.com");assert.equal(response.headers.get("Access-Control-Allow-Origin"),"https://shop.example.com");assert.equal(response.headers.get("Access-Control-Allow-Credentials"),null);});
test("preflight rejects unverified origins",()=>{const response=websitePreflightResponse({allowed:false,origin:""});assert.equal(response.status,403);});

test("requests without an Origin header remain usable for server-to-server callers",async()=>{const request=new Request("https://builder.example/api/website-store");const access=await verifyWebsitePublicOrigin(request,{DB:{}},PROJECT);assert.equal(access.allowed,true);assert.equal(access.origin,"");});

test("registered cross-origin HTTP origins are rejected while HTTPS remains required",async()=>{
 const request=new Request("https://builder.example/api/website-store",{headers:{Origin:"http://shop.example.com"}});
 const access=await verifyWebsitePublicOrigin(request,{DB:dbFor(true,false)},PROJECT);
 assert.equal(access.allowed,false);
 assert.equal(access.origin,"");
});
test("registered cross-origin HTTPS origins reject non-standard ports",async()=>{
 const request=new Request("https://builder.example/api/website-store",{headers:{Origin:"https://shop.example.com:8443"}});
 const access=await verifyWebsitePublicOrigin(request,{DB:dbFor(true,false)},PROJECT);
 assert.equal(access.allowed,false);
});
test("same-origin HTTP development requests remain allowed",async()=>{
 const request=new Request("http://localhost:5173/api/website-store",{headers:{Origin:"http://localhost:5173"}});
 const access=await verifyWebsitePublicOrigin(request,{DB:{}},PROJECT);
 assert.equal(access.allowed,true);
 assert.equal(access.origin,"http://localhost:5173");
});
test("cross-origin URLs with paths, queries, fragments or credentials are rejected",async()=>{
 for(const origin of ["https://shop.example.com/path","https://shop.example.com?x=1","https://shop.example.com#section","https://user:pass@shop.example.com"]){
  const request=new Request("https://builder.example/api/website-store",{headers:{Origin:origin}});
  const access=await verifyWebsitePublicOrigin(request,{DB:dbFor(true,false)},PROJECT);
  assert.equal(access.allowed,false,origin);
 }
});
