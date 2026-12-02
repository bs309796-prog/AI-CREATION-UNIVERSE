import test from "node:test";
import assert from "node:assert/strict";
import { consumeGenerationQuota } from "../functions/api/_generation-quota.js";

function userDb(dailyLimit=2) {
  let count=0;
  const calls=[];
  return {
    calls,
    prepare(sql) {
      return { bind(...values) { calls.push({sql,values}); return {
        async first() {
          if (sql.includes("FROM user_subscriptions")) return dailyLimit==null?null:{entitlements_json:JSON.stringify({dailyGenerations:dailyLimit})};
          if (sql.includes("INSERT INTO acu_user_generation_limits")) {
            const limit=values[3];
            if(count>=limit)return null;
            count+=1;return {request_count:count};
          }
          if (sql.includes("SELECT request_count FROM acu_user_generation_limits")) return {request_count:count};
          return null;
        },
        async run(){return {meta:{changes:1}};}
      };}};
    },
    get count(){return count;}
  };
}
test("Authenticated generation quota is scoped to user ID and honors plan entitlements",async()=>{
 const db=userDb(2),request=new Request("https://site.test/api/generate",{headers:{"CF-Connecting-IP":"203.0.113.5"}});
 const first=await consumeGenerationQuota({db,request,userId:"123e4567-e89b-42d3-a456-426614174000",now:new Date("2026-12-02T10:00:00Z")});
 const second=await consumeGenerationQuota({db,request,userId:"123e4567-e89b-42d3-a456-426614174000",now:new Date("2026-12-02T10:01:00Z")});
 const third=await consumeGenerationQuota({db,request,userId:"123e4567-e89b-42d3-a456-426614174000",now:new Date("2026-12-02T10:02:00Z")});
 assert.equal(first.allowed,true);assert.equal(second.allowed,true);assert.equal(third.allowed,false);
 assert.equal(third.scope,"account");assert.equal(third.limit,2);assert.equal(db.count,2);
 assert.ok(db.calls.some(call=>call.sql.includes("acu_user_generation_limits")));
});
test("Unsubscribed authenticated users use the configured Free daily limit",async()=>{
 const db=userDb(null),request=new Request("https://site.test/api/generate");
 const result=await consumeGenerationQuota({db,request,userId:"123e4567-e89b-42d3-a456-426614174000",limit:10,now:new Date("2026-12-02T10:00:00Z")});
 assert.equal(result.allowed,true);assert.equal(result.limit,10);assert.equal(result.scope,"account");
});
