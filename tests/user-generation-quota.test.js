import test from "node:test";
import assert from "node:assert/strict";
import { consumeGenerationQuota, refundGenerationCredit } from "../functions/api/_generation-quota.js";

function userDb(dailyLimit=2) {
  let count=0;
  const calls=[],ledger=[];
  return {
    calls, ledger,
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
          if (sql.includes("INSERT INTO credit_ledger") && sql.includes("Refund for failed AI generation")) {
            const alreadyRefunded=ledger.some(row=>row.idempotency_key===values[3]);
            const original=ledger.find(row=>row.id===values[5]&&row.user_id===values[6]&&row.delta_credits===-1);
            if(alreadyRefunded||!original)return null;
            ledger.push({id:values[0],user_id:values[1],delta_credits:1,idempotency_key:values[3],source_type:"refund"});
            return {id:values[0]};
          }
          if (sql.includes("INSERT INTO credit_ledger")) {
            const userId=values[1],balance=ledger.filter(row=>row.user_id===userId).reduce((sum,row)=>sum+row.delta_credits,0);
            if(balance<1)return null;
            ledger.push({id:values[0],user_id:userId,delta_credits:-1,idempotency_key:values[3],source_type:"usage"});
            return {id:values[0]};
          }
          if (sql.includes("SELECT COALESCE(SUM(delta_credits)")) {
            const userId=values[0],balance=ledger.filter(row=>row.user_id===userId).reduce((sum,row)=>sum+row.delta_credits,0);
            return {balance};
          }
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


test("Authenticated users can consume one ledger credit after their daily allowance is exhausted",async()=>{
 const userId="123e4567-e89b-42d3-a456-426614174000",db=userDb(1),request=new Request("https://site.test/api/generate");
 db.ledger.push({user_id:userId,delta_credits:2,idempotency_key:"purchase:seed"});
 const first=await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:00:00Z")});
 const second=await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:01:00Z")});
 assert.equal(first.allowed,true);
 assert.equal(second.allowed,true);
 assert.equal(second.creditUsed,true);
 assert.equal(second.creditsRemaining,1);
 assert.equal(db.ledger.filter(row=>row.delta_credits===-1).length,1);
 const third=await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:02:00Z")});
 assert.equal(third.allowed,true);
 assert.equal(third.creditUsed,true);
 assert.equal(third.creditsRemaining,0);
 const fourth=await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:03:00Z")});
 assert.equal(fourth.allowed,false);
 assert.equal(fourth.creditsRemaining,0);
});


test("Failed generation credits can be refunded exactly once",async()=>{
 const userId="123e4567-e89b-42d3-a456-426614174000",db=userDb(1),request=new Request("https://site.test/api/generate");
 db.ledger.push({id:"seed-credit",user_id:userId,delta_credits:1,idempotency_key:"purchase:seed",source_type:"purchase"});
 await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:00:00Z")});
 const reserved=await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:01:00Z")});
 assert.equal(reserved.creditUsed,true);
 assert.equal(await refundGenerationCredit({db,userId,creditId:reserved.creditId,now:new Date("2026-12-02T10:02:00Z")}),true);
 assert.equal(await refundGenerationCredit({db,userId,creditId:reserved.creditId,now:new Date("2026-12-02T10:03:00Z")}),false);
 const balance=db.ledger.filter(row=>row.user_id===userId).reduce((sum,row)=>sum+row.delta_credits,0);
 assert.equal(balance,1);
});


test("concurrent authenticated quota reservations consume daily allowance and credits exactly once", async () => {
 const userId="123e4567-e89b-42d3-a456-426614174000",db=userDb(2),request=new Request("https://site.test/api/generate");
 db.ledger.push({id:"seed-credit",user_id:userId,delta_credits:3,idempotency_key:"purchase:concurrent",source_type:"purchase"});
 const results=await Promise.all(Array.from({length:8},(_,index)=>consumeGenerationQuota({
  db,request,userId,now:new Date("2026-12-02T10:00:"+String(index).padStart(2,"0")+"Z")
 })));
 assert.equal(results.filter(result=>result.allowed&&!result.creditUsed).length,2);
 assert.equal(results.filter(result=>result.allowed&&result.creditUsed).length,3);
 assert.equal(results.filter(result=>!result.allowed).length,3);
 assert.equal(db.count,2);
 assert.equal(db.ledger.filter(row=>row.delta_credits===-1&&row.source_type==="usage").length,3);
 assert.equal(db.ledger.filter(row=>row.delta_credits>0).reduce((sum,row)=>sum+row.delta_credits,0),3);
});

test("concurrent refunds for the same reserved credit are idempotent", async () => {
 const userId="123e4567-e89b-42d3-a456-426614174000",db=userDb(1),request=new Request("https://site.test/api/generate");
 db.ledger.push({id:"seed-credit",user_id:userId,delta_credits:1,idempotency_key:"purchase:concurrent-refund",source_type:"purchase"});
 await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:00:00Z")});
 const reserved=await consumeGenerationQuota({db,request,userId,now:new Date("2026-12-02T10:01:00Z")});
 assert.equal(reserved.creditUsed,true);
 const refunds=await Promise.all(Array.from({length:12},()=>refundGenerationCredit({
  db,userId,creditId:reserved.creditId,now:new Date("2026-12-02T10:02:00Z")
 })));
 assert.equal(refunds.filter(Boolean).length,1);
 const balance=db.ledger.filter(row=>row.user_id===userId).reduce((sum,row)=>sum+row.delta_credits,0);
 assert.equal(balance,1);
});
