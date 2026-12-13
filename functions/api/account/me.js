import { getPlatformUser } from "../_platform-auth.js";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "../_contact.js";
function reply(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});}
export async function onRequestGet({request,env}){
 if(!previewDatabaseIsolated(request,env))return reply(previewDatabaseIsolationError(),503);
 if(!env?.DB)return reply({success:false,error:"Account database is unavailable."},503);
 try{
  const user=await getPlatformUser(request,env);
  if(!user)return reply({success:false,error:"Please sign in to your AI Creation Universe account."},401);
  const now=new Date().toISOString(),name=String(user.userMetadata?.full_name||user.userMetadata?.name||"").slice(0,100);
  await env.DB.prepare("INSERT INTO acu_user_profiles (user_id,email,display_name,email_verified,created_at,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,display_name=CASE WHEN acu_user_profiles.display_name='' THEN excluded.display_name ELSE acu_user_profiles.display_name END,email_verified=excluded.email_verified,updated_at=excluded.updated_at")
   .bind(user.id,user.email,name,user.emailVerified?1:0,now,now).run();
  const [subscription,credits,usage]=await Promise.all([
   env.DB.prepare("SELECT s.plan_code,s.status,s.billing_cycle,s.current_period_end,p.display_name,p.included_credits,p.entitlements_json FROM user_subscriptions s JOIN subscription_plans p ON p.code=s.plan_code WHERE s.user_id=? AND s.status IN ('active','trialing') ORDER BY s.created_at DESC LIMIT 1").bind(user.id).first().catch(()=>null),
   env.DB.prepare("SELECT COALESCE(SUM(delta_credits),0) AS balance FROM credit_ledger WHERE user_id=?").bind(user.id).first().catch(()=>({balance:0})),
   env.DB.prepare("SELECT request_count FROM acu_user_generation_limits WHERE user_id=? AND window_start=? LIMIT 1").bind(user.id,new Date().toISOString().slice(0,10)).first().catch(()=>null)
  ]);
  let dailyLimit=10;
  if(subscription?.entitlements_json){try{const entitlements=JSON.parse(subscription.entitlements_json);const configured=Number(entitlements.dailyGenerations);if(Number.isSafeInteger(configured)&&configured>=0)dailyLimit=configured;if(entitlements.unlimitedGenerations===true)dailyLimit=1000000;}catch{}}
  return reply({success:true,user:{id:user.id,email:user.email,emailVerified:user.emailVerified,displayName:name},
   plan:subscription?{code:subscription.plan_code,name:subscription.display_name,status:subscription.status,billingCycle:subscription.billing_cycle,periodEnd:subscription.current_period_end}: {code:"free",name:"Free",status:"active"},
   credits:{balance:Number(credits?.balance||0)},usage:{generationsToday:Number(usage?.request_count||0),dailyLimit}});
 }catch(error){return reply({success:false,error:error?.message||"Could not verify account session."},error?.status||500);}
}
