import { decryptPaymentSecret } from "./_store-payment-vault.js";
import { verifyRazorpayWebhookSignature } from "./_razorpay.js";

function reply(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
async function digest(value){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");}

export async function onRequestPost({request,env}){
 if(!env?.DB)return reply({success:false,error:"Payment database is unavailable."},503);
 const declared=Number(request.headers.get("Content-Length")||0);
 if(Number.isFinite(declared)&&declared>262144)return reply({success:false,error:"Webhook body is too large."},413);
 const rawBody=await request.text();
 if(!rawBody||new TextEncoder().encode(rawBody).byteLength>262144)return reply({success:false,error:"Webhook body is invalid or too large."},400);
 const signature=request.headers.get("x-razorpay-signature")||"",eventId=request.headers.get("x-razorpay-event-id")||"";
 if(!/^evt_[A-Za-z0-9_-]{6,100}$/.test(eventId)||!/^[a-f0-9]{64}$/i.test(signature))return reply({success:false,error:"Webhook authentication headers are invalid."},400);
 let event;try{event=JSON.parse(rawBody);}catch{return reply({success:false,error:"Webhook JSON is invalid."},400);}
 if(!event||typeof event!=="object"||Array.isArray(event)||typeof event.event!=="string")return reply({success:false,error:"Webhook event payload is invalid."},400);
 const payment=event.payload?.payment?.entity||null;
 if(!payment||typeof payment.order_id!=="string"||typeof payment.id!=="string")return reply({success:true,ignored:true},202);
 try{
  const attempt=await env.DB.prepare("SELECT project_id,order_id,gateway_order_id,amount_minor,currency,status,gateway_payment_id FROM website_store_order_payments WHERE gateway_order_id=? LIMIT 1").bind(payment.order_id).first();
  if(!attempt)return reply({success:true,ignored:true},202);
  const account=await env.DB.prepare("SELECT encrypted_webhook_secret FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(attempt.project_id).first();
  if(!account?.encrypted_webhook_secret)return reply({success:false,error:"Webhook secret is unavailable."},503);
  const webhookSecret=await decryptPaymentSecret(account.encrypted_webhook_secret,env);
  if(!await verifyRazorpayWebhookSignature({rawBody,signature,webhookSecret}))return reply({success:false,error:"Webhook signature verification failed."},401);
  const now=new Date().toISOString(),payloadHash=await digest(rawBody);
  const isCaptured=event.event==="payment.captured"&&payment.status==="captured"&&payment.captured===true;
  const isFailed=event.event==="payment.failed"&&payment.status==="failed";
  const matches=payment.amount===attempt.amount_minor&&payment.currency===attempt.currency&&/^pay_[A-Za-z0-9]+$/.test(payment.id)&&(!attempt.gateway_payment_id||attempt.gateway_payment_id===payment.id);
  const processable=matches&&(isCaptured||isFailed);
  const state=processable?"processed":"ignored";
  const insert=env.DB.prepare("INSERT INTO website_store_payment_webhook_events (id,provider,provider_event_id,project_id,order_id,event_type,processing_status,payload_sha256,received_at,processed_at) VALUES (?,'razorpay',?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),eventId,attempt.project_id,attempt.order_id,event.event,state,payloadHash,now,now);
  const statements=[insert];
  if(processable&&isCaptured){
   statements.push(env.DB.prepare("UPDATE website_store_order_payments SET gateway_payment_id=?,status='captured',updated_at=? WHERE project_id=? AND order_id=? AND gateway_order_id=? AND amount_minor=? AND currency=? AND status IN ('created','authorized','failed') AND (gateway_payment_id IS NULL OR gateway_payment_id=?)").bind(payment.id,now,attempt.project_id,attempt.order_id,attempt.gateway_order_id,attempt.amount_minor,attempt.currency,payment.id));
   statements.push(env.DB.prepare("UPDATE website_store_orders SET payment_status='paid',updated_at=? WHERE id=? AND project_id=? AND payment_status='unpaid' AND status<>'cancelled'").bind(now,attempt.order_id,attempt.project_id));
  }else if(processable&&isFailed){
   statements.push(env.DB.prepare("UPDATE website_store_order_payments SET status='failed',failure_code=?,failure_description=?,updated_at=? WHERE project_id=? AND order_id=? AND gateway_order_id=? AND status IN ('created','authorized') AND gateway_payment_id IS NULL").bind(String(payment.error_code||"").slice(0,80),String(payment.error_description||"").slice(0,500),now,attempt.project_id,attempt.order_id,attempt.gateway_order_id));
  }
  try{await env.DB.batch(statements);}catch(error){
   const duplicate=await env.DB.prepare("SELECT provider_event_id FROM website_store_payment_webhook_events WHERE provider='razorpay' AND provider_event_id=? LIMIT 1").bind(eventId).first();
   if(duplicate)return reply({success:true,duplicate:true});
   throw error;
  }
  return reply({success:true,processed:processable,ignored:!processable,eventId});
 }catch(error){return reply({success:false,error:"Webhook event could not be processed safely."},500);}
}
