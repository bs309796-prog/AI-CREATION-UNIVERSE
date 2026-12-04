import { getPlatformUser } from "./_platform-auth.js";
import { verifyWebsitePublicOrigin, withWebsiteCors, websitePreflightResponse } from "./_website-public-origin.js";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";
import { decryptPaymentSecret, encryptPaymentSecret, validateRazorpayCredentials } from "./_store-payment-vault.js";
import { createRazorpayOrder, createRazorpayRefund, fetchRazorpayPayment, verifyRazorpayPaymentSignature } from "./_razorpay.js";
const PROJECT_RE=/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i, KEY_RE=/^[A-Za-z0-9_-]{40,64}$/, ID_RE=/^[A-Za-z0-9_-]{8,80}$/;
function reply(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
function clean(v,n=1000){return typeof v==="string"?v.trim().slice(0,n):"";}
function slug(v){return clean(v,120).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,100);}
function safeImage(v){const s=clean(v,2048);if(!s)return"";try{const u=new URL(s);return u.protocol==="https:"&&u.hostname&&!u.username&&!u.password?u.href:"";}catch{return"";}}
function money(v){return Number.isSafeInteger(v)&&v>=0?v:null;}
async function bodyOf(req){const n=Number(req.headers.get("Content-Length")||0);if(Number.isFinite(n)&&n>65536)return null;const rd=req.body?.getReader();if(!rd)return null;const chunks=[];let size=0;try{while(true){const p=await rd.read();if(p.done)break;size+=p.value.byteLength;if(size>65536){await rd.cancel().catch(()=>{});return null;}chunks.push(p.value);}}catch{return null;}finally{rd.releaseLock();}try{const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length;}const x=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b));return x&&typeof x==="object"&&!Array.isArray(x)?x:null;}catch{return null;}}
async function hash(s){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function paymentActivationReadiness(env,row){
 if(!row)return{ready:false,reason:"Save Razorpay credentials for this website first."};
 if(!env?.PAYMENT_ENCRYPTION_KEY)return{ready:false,reason:"Platform payment encryption secret is not configured."};
 if(env.PAYMENT_ACTIVATION_ALLOWED!=="true")return{ready:false,reason:"Platform administrator has not opened the payment activation gate."};
 const mode=String(row.key_id||"").startsWith("rzp_live_")?"live":"test";
 if(mode==="live"&&env.PAYMENT_LIVE_ENABLED!=="true")return{ready:false,reason:"Live payments are locked until the platform administrator enables live merchant processing."};
 if(mode==="test"&&env.PAYMENT_TEST_ENABLED!=="true")return{ready:false,reason:"Test payments are locked until the platform administrator enables the sandbox gate."};
 try{
  const keySecret=await decryptPaymentSecret(row.encrypted_key_secret,env);
  const webhookSecret=await decryptPaymentSecret(row.encrypted_webhook_secret,env);
  if(!keySecret||!webhookSecret)return{ready:false,reason:"Saved payment credentials could not be verified."};
  return{ready:true,reason:"Credential vault and platform activation gates are ready for owner confirmation.",mode};
 }catch{return{ready:false,reason:"Saved credentials could not be decrypted. Re-save the Razorpay credentials or check the platform vault secret."};}
}
function same(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;}
async function owner(db,p,k,userId=null){if(!PROJECT_RE.test(p))return false;const r=await db.prepare("SELECT owner_key_hash,owner_user_id FROM website_cloud_projects WHERE project_id=? LIMIT 1").bind(p).first();if(!r)return false;if(userId&&r.owner_user_id===userId)return true;if(!KEY_RE.test(k))return false;return !!r.owner_key_hash&&same(r.owner_key_hash,await hash(k));}
function productRow(r){return{id:r.id,projectId:r.project_id,categoryId:r.category_id,sku:r.sku,slug:r.slug,name:r.name,description:r.description,imageUrl:r.image_url,priceMinor:r.price_minor,compareAtMinor:r.compare_at_minor,currency:r.currency,inventoryQuantity:r.inventory_quantity,isActive:!!r.is_active};}
function orderRow(r){let a={};try{a=JSON.parse(r.shipping_address_json||"{}");}catch{}return{id:r.id,orderNumber:r.order_number,customerName:r.customer_name,customerEmail:r.customer_email,customerPhone:r.customer_phone,shippingAddress:a,currency:r.currency,subtotalMinor:r.subtotal_minor,shippingMinor:r.shipping_minor,taxMinor:r.tax_minor||0,taxRateBps:r.tax_rate_bps||0,taxLabel:r.tax_label||"Tax",totalMinor:r.total_minor,paymentMethod:r.gateway_order_id?"razorpay":r.payment_method,paymentStatus:r.gateway_payment_status==="captured"?"paid":r.gateway_payment_status==="refunded"?"refunded":r.payment_status,paymentGatewayStatus:r.gateway_payment_status||null,status:r.status,createdAt:r.created_at,updatedAt:r.updated_at};}
async function products(db,p,active){const r=await db.prepare("SELECT * FROM website_store_products WHERE project_id=? "+(active?"AND is_active=1 ":"")+"ORDER BY updated_at DESC LIMIT 100").bind(p).all();return(r.results||[]).map(productRow);}
export async function onRequestGet({request,env}){
 if(!env?.DB)return reply({success:false,error:"Store database is not configured."},503);
 const u=new URL(request.url),p=u.searchParams.get("projectId")||"";if(!PROJECT_RE.test(p))return reply({success:false,error:"A valid projectId is required."},400);
 const access=await verifyWebsitePublicOrigin(request,env,p);
 if(!access.allowed)return send({success:false,error:"This origin is not verified for this website."},403);
 const send=(data,status=200)=>withWebsiteCors(reply(data,status),access.origin);
 try{const s=clean(u.searchParams.get("productSlug")||"",110);if(s){const r=await env.DB.prepare("SELECT * FROM website_store_products WHERE project_id=? AND slug=? AND is_active=1 LIMIT 1").bind(p,s).first();return r?send({success:true,product:productRow(r)}):send({success:false,error:"Product not found."},404);}
 const [ps,cs,settings,payment]=await Promise.all([products(env.DB,p,true),env.DB.prepare("SELECT id,name,slug,created_at FROM website_store_categories WHERE project_id=? ORDER BY name LIMIT 100").bind(p).all(),env.DB.prepare("SELECT store_name,currency,cod_enabled,shipping_fee_minor,tax_rate_bps,tax_label,tax_shipping_enabled FROM website_store_settings WHERE project_id=? LIMIT 1").bind(p).first(),env.DB.prepare("SELECT key_id,enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first()]);
 return send({success:true,products:ps,categories:cs.results||[],settings:settings||{store_name:"",currency:"INR",cod_enabled:1,shipping_fee_minor:0,tax_rate_bps:0,tax_label:"Tax",tax_shipping_enabled:0},payment:{enabled:!!payment?.enabled,keyId:payment?.enabled?payment.key_id:null,provider:"razorpay"}});
 }catch{return send({success:false,error:"Store migration is not applied in this environment."},503);}
}
export async function onRequestPost({request,env}){
 if(!previewDatabaseIsolated(request,env))return reply(previewDatabaseIsolationError(),503);
 if(!env?.DB)return reply({success:false,error:"Store database is not configured."},503);
 const b=await bodyOf(request);if(!b)return reply({success:false,error:"A valid JSON request under 64 KB is required."},400);
 const p=clean(b.projectId,80),a=clean(b.action,40),now=new Date().toISOString();
 const access=await verifyWebsitePublicOrigin(request,env,p);
 if(!access.allowed)return send({success:false,error:"This origin is not verified for this website."},403);
 const send=(data,status=200)=>withWebsiteCors(reply(data,status),access.origin);
 try{
 if(a==="verify_online_payment"){
  if(!PROJECT_RE.test(p))return send({success:false,error:"A valid projectId is required."},400);
  const orderId=clean(b.orderId,80),email=clean(b.customerEmail,254).toLowerCase(),gatewayOrderId=clean(b.razorpay_order_id,80),paymentId=clean(b.razorpay_payment_id,80),signature=clean(b.razorpay_signature,128);
  if(!ID_RE.test(orderId)||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^order_[A-Za-z0-9]+$/.test(gatewayOrderId)||!/^pay_[A-Za-z0-9]+$/.test(paymentId)||! /^[a-f0-9]{64}$/i.test(signature))return send({success:false,error:"Payment verification details are invalid."},400);
  const order=await env.DB.prepare("SELECT id,project_id,customer_email,currency,total_minor,payment_status,status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(orderId,p).first();
  if(!order||order.customer_email!==email)return send({success:false,error:"Order not found for these checkout details."},404);
  if(order.status==="cancelled")return send({success:false,error:"Cancelled orders cannot be paid."},409);
  const attempt=await env.DB.prepare("SELECT gateway_order_id,amount_minor,currency,status,gateway_payment_id FROM website_store_order_payments WHERE project_id=? AND order_id=? AND gateway_order_id=? LIMIT 1").bind(p,orderId,gatewayOrderId).first();
  if(!attempt||attempt.gateway_order_id!==gatewayOrderId||attempt.amount_minor!==order.total_minor||attempt.currency!==order.currency)return send({success:false,error:"Payment does not match this website order."},409);
  if(attempt.status==="captured"&&attempt.gateway_payment_id===paymentId&&order.payment_status==="paid")return send({success:true,verified:true,alreadyVerified:true,orderId});
  const account=await env.DB.prepare("SELECT key_id,encrypted_key_secret FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  if(!account)return send({success:false,error:"Payment credentials are unavailable for verification."},503);
  const keySecret=await decryptPaymentSecret(account.encrypted_key_secret,env);
  const valid=await verifyRazorpayPaymentSignature({orderId:gatewayOrderId,paymentId,signature,keySecret});
  if(!valid)return send({success:false,error:"Razorpay payment signature is invalid."},400);
  const providerPayment=await fetchRazorpayPayment({keyId:account.key_id,keySecret,paymentId,expectedOrderId:gatewayOrderId,expectedAmountMinor:order.total_minor,expectedCurrency:order.currency},env.RAZORPAY_FETCH||fetch);
  if(providerPayment.status!=="captured"||providerPayment.captured!==true)return send({success:false,error:"Payment is not captured yet. Please wait for confirmation."},409);
  const paymentUpdate=env.DB.prepare("UPDATE website_store_order_payments SET gateway_payment_id=?,status='captured',updated_at=? WHERE project_id=? AND order_id=? AND gateway_order_id=? AND amount_minor=? AND currency=? AND status IN ('created','authorized','failed') AND (gateway_payment_id IS NULL OR gateway_payment_id=?)").bind(paymentId,now,p,orderId,gatewayOrderId,order.total_minor,order.currency,paymentId);
  const orderUpdate=env.DB.prepare("UPDATE website_store_orders SET payment_status='paid',updated_at=? WHERE id=? AND project_id=? AND payment_status='unpaid' AND status<>'cancelled' AND EXISTS (SELECT 1 FROM website_store_order_payments p WHERE p.project_id=? AND p.order_id=? AND p.gateway_order_id=? AND p.gateway_payment_id=? AND p.amount_minor=? AND p.currency=? AND p.status='captured')").bind(now,orderId,p,p,orderId,gatewayOrderId,paymentId,order.total_minor,order.currency);
  const results=await env.DB.batch([paymentUpdate,orderUpdate]);
  const paymentChanged=Number(results?.[0]?.meta?.changes||0),orderChanged=Number(results?.[1]?.meta?.changes||0);
  if(paymentChanged===1&&orderChanged===1)return send({success:true,verified:true,orderId,paymentId,paymentStatus:"paid"});
  const latest=await env.DB.prepare("SELECT gateway_payment_id,status FROM website_store_order_payments WHERE project_id=? AND order_id=? LIMIT 1").bind(p,orderId).first();
  const latestOrder=await env.DB.prepare("SELECT payment_status,status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(orderId,p).first();
  if(latest?.status==="captured"&&latest.gateway_payment_id===paymentId&&latestOrder?.payment_status==="paid")return send({success:true,verified:true,alreadyVerified:true,orderId});
  return send({success:false,error:"Payment state changed concurrently. Refresh the order before retrying."},409);
 }
 if(a==="start_online_payment"){
  if(!PROJECT_RE.test(p))return send({success:false,error:"A valid projectId is required."},400);
  const orderId=clean(b.orderId,80),email=clean(b.customerEmail,254).toLowerCase(),idempotencyKey=clean(b.idempotencyKey,80);
  if(!ID_RE.test(orderId)||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[A-Za-z0-9_-]{16,80}$/.test(idempotencyKey))return send({success:false,error:"Valid order, customer email and idempotency key are required."},400);
  const order=await env.DB.prepare("SELECT id,project_id,customer_email,currency,total_minor,payment_status,status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(orderId,p).first();
  if(!order||order.customer_email!==email)return send({success:false,error:"Order not found for these checkout details."},404);
  if(order.status==="cancelled"||order.payment_status==="paid"||order.payment_status==="refunded")return send({success:false,error:"This order is not eligible for online payment."},409);
  const replay=await env.DB.prepare("SELECT order_id,gateway_order_id,amount_minor,currency,status FROM website_store_order_payments WHERE project_id=? AND idempotency_key=? LIMIT 1").bind(p,idempotencyKey).first();
  if(replay){
   if(replay.order_id!==order.id||replay.amount_minor!==order.total_minor||replay.currency!==order.currency)return send({success:false,error:"Idempotency key is already bound to another order."},409);
   const configured=await env.DB.prepare("SELECT key_id,enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
   if(!configured?.enabled)return send({success:false,error:"Online payment is not enabled for this website."},503);
   return send({success:true,payment:{provider:"razorpay",keyId:configured.key_id,orderId:replay.gateway_order_id,amount:replay.amount_minor,currency:replay.currency,status:replay.status,localOrderId:order.id},reused:true});
  }
  const latest=await env.DB.prepare("SELECT attempt_number,gateway_order_id,amount_minor,currency,status FROM website_store_order_payments WHERE project_id=? AND order_id=? ORDER BY attempt_number DESC LIMIT 1").bind(p,order.id).first();
  if(latest&&latest.status!=="failed"){
   if(["captured","refunded"].includes(latest.status))return send({success:false,error:"This order already has a completed payment."},409);
   const configured=await env.DB.prepare("SELECT key_id,enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
   if(!configured?.enabled)return send({success:false,error:"Online payment is not enabled for this website."},503);
   return send({success:true,payment:{provider:"razorpay",keyId:configured.key_id,orderId:latest.gateway_order_id,amount:latest.amount_minor,currency:latest.currency,status:latest.status,localOrderId:order.id},reused:true});
  }
  const account=await env.DB.prepare("SELECT key_id,encrypted_key_secret,enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  if(!account||!account.enabled)return send({success:false,error:"Online payment is not enabled for this website. The owner must complete payment setup and activation first."},503);
  if(!Number.isSafeInteger(order.total_minor)||order.total_minor<100||!/^[A-Z]{3}$/.test(order.currency||""))return send({success:false,error:"Order amount or currency is invalid for online payment."},409);
  const keySecret=await decryptPaymentSecret(account.encrypted_key_secret,env);
  const gateway=await createRazorpayOrder({keyId:account.key_id,keySecret,amountMinor:order.total_minor,currency:order.currency,receipt:("acu"+order.id.replace(/-/g,"")).slice(0,40),notes:{project_id:p,store_order_id:order.id}},env.RAZORPAY_FETCH||fetch);
  const attemptNumber=(latest?.attempt_number||0)+1;
  try{
   await env.DB.prepare("INSERT INTO website_store_order_payments (id,project_id,order_id,provider,payment_method,gateway_order_id,amount_minor,currency,status,attempt_number,idempotency_key,created_at,updated_at) VALUES (?,?,?,'razorpay','razorpay',?,?,?,'created',?,?,?,?)").bind(crypto.randomUUID(),p,order.id,gateway.id,gateway.amount,gateway.currency,attemptNumber,idempotencyKey,now,now).run();
  }catch(error){
   const winner=await env.DB.prepare("SELECT order_id,gateway_order_id,amount_minor,currency,status FROM website_store_order_payments WHERE project_id=? AND idempotency_key=? LIMIT 1").bind(p,idempotencyKey).first();
   if(winner&&winner.order_id===order.id&&winner.amount_minor===order.total_minor&&winner.currency===order.currency)return send({success:true,payment:{provider:"razorpay",keyId:account.key_id,orderId:winner.gateway_order_id,amount:winner.amount_minor,currency:winner.currency,status:winner.status,localOrderId:order.id},reused:true});
   throw error;
  }
  return send({success:true,payment:{provider:"razorpay",keyId:account.key_id,orderId:gateway.id,amount:gateway.amount,currency:gateway.currency,status:gateway.status,localOrderId:order.id,attemptNumber}},201);
 }
 if(a==="place_order"){
  if(!PROJECT_RE.test(p))return send({success:false,error:"A valid projectId is required."},400);
  const n=clean(b.customer?.name,120),email=clean(b.customer?.email,254).toLowerCase(),phone=clean(b.customer?.phone,32),addr=b.shippingAddress;
  if(!n||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||! /^[+0-9() .-]{7,32}$/.test(phone)||!addr||typeof addr!=="object"||!clean(addr.line1,180)||!clean(addr.city,80)||!clean(addr.postalCode,20)||!clean(addr.country,80))return send({success:false,error:"Name, valid email/phone and complete shipping address are required."},400);
  const paymentMethod=clean(b.paymentMethod,32);
  if(!["cash_on_delivery","razorpay"].includes(paymentMethod))return send({success:false,error:"Choose a supported payment method."},400);
  let onlineAccount=null,onlineKeySecret=null;
  if(paymentMethod==="razorpay"){
   const idempotencyKey=clean(b.idempotencyKey,80);
   if(!/^[A-Za-z0-9_-]{16,80}$/.test(idempotencyKey))return send({success:false,error:"A valid checkout idempotency key is required for online payment."},400);
   const prior=await env.DB.prepare("SELECT pay.order_id,pay.gateway_order_id,pay.amount_minor,pay.currency,pay.status,o.order_number,o.customer_email FROM website_store_order_payments pay JOIN website_store_orders o ON o.id=pay.order_id AND o.project_id=pay.project_id WHERE pay.project_id=? AND pay.idempotency_key=? LIMIT 1").bind(p,idempotencyKey).first();
   if(prior){if(prior.customer_email!==email)return send({success:false,error:"Checkout idempotency key is already used."},409);const account=await env.DB.prepare("SELECT key_id,enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();if(!account?.enabled)return send({success:false,error:"Online payment is not enabled for this website."},503);return send({success:true,reused:true,order:{id:prior.order_id,orderNumber:prior.order_number,totalMinor:prior.amount_minor,currency:prior.currency,paymentMethod:"razorpay",paymentStatus:prior.status==="captured"?"paid":"unpaid"},payment:{provider:"razorpay",keyId:account.key_id,orderId:prior.gateway_order_id,amount:prior.amount_minor,currency:prior.currency,status:prior.status}},200);}
   onlineAccount=await env.DB.prepare("SELECT key_id,encrypted_key_secret,enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
   if(!onlineAccount?.enabled)return send({success:false,error:"Online payment is not enabled for this website. The owner must complete payment setup and activation first."},503);
   onlineKeySecret=await decryptPaymentSecret(onlineAccount.encrypted_key_secret,env);
  }
  const clientIp=request.headers.get("CF-Connecting-IP");
  if(!clientIp)return send({success:false,error:"Trusted client network identity is unavailable; checkout cannot continue safely."},503);
  const ipHash=await hash(clientIp),windowStart=Math.floor(Date.now()/900000)*900000;
  const rate=await env.DB.prepare("INSERT INTO website_store_order_rate_limits (project_id,ip_hash,window_start,attempt_count,updated_at) VALUES (?,?,?,1,?) ON CONFLICT(project_id,ip_hash) DO UPDATE SET attempt_count=CASE WHEN window_start=excluded.window_start THEN attempt_count+1 ELSE 1 END,window_start=excluded.window_start,updated_at=excluded.updated_at RETURNING attempt_count").bind(p,ipHash,windowStart,now).first();
  if(!rate||rate.attempt_count>5)return send({success:false,error:"Order limit reached. Please wait 15 minutes before trying again."},429);
  if(!Array.isArray(b.items)||b.items.length<1||b.items.length>20)return send({success:false,error:"Choose between 1 and 20 products."},400);
  const settings=await env.DB.prepare("SELECT currency,cod_enabled,shipping_fee_minor,tax_rate_bps,tax_label,tax_shipping_enabled FROM website_store_settings WHERE project_id=? LIMIT 1").bind(p).first();
  if(paymentMethod==="cash_on_delivery"&&settings&&!settings.cod_enabled)return send({success:false,error:"Cash on Delivery is unavailable."},409);
  const currency=(settings?.currency||"INR").toUpperCase(),shipping=money(settings?.shipping_fee_minor??0),taxRateBps=Number(settings?.tax_rate_bps??0),taxLabel=clean(settings?.tax_label||"Tax",40)||"Tax",taxShipping=!!settings?.tax_shipping_enabled;if(shipping===null||!Number.isInteger(taxRateBps)||taxRateBps<0||taxRateBps>10000)return send({success:false,error:"Store shipping or tax settings are invalid."},503);
  const items=[],seen=new Set();let subtotal=0;
  for(const it of b.items){const pid=clean(it?.productId,80),q=Number(it?.quantity);if(!ID_RE.test(pid)||!Number.isInteger(q)||q<1||q>20||seen.has(pid))return send({success:false,error:"Invalid or duplicate cart item."},400);seen.add(pid);
   const pr=await env.DB.prepare("SELECT id,project_id,sku,name,price_minor,currency,inventory_quantity,is_active FROM website_store_products WHERE id=? AND project_id=? AND is_active=1 LIMIT 1").bind(pid,p).first();
   if(!pr||(pr.inventory_quantity!==null&&pr.inventory_quantity<q))return send({success:false,error:"A product is unavailable or out of stock."},409);
   if(pr.currency!==currency)return send({success:false,error:"All products must use the store currency."},409);
   const price=money(pr.price_minor);if(price===null)return send({success:false,error:"Invalid product price."},503);subtotal+=price*q;if(!Number.isSafeInteger(subtotal))return send({success:false,error:"Order total is too large."},400);items.push({pr,q,price});
  }
  const taxBase=subtotal+(taxShipping?shipping:0),tax=Math.round(taxBase*taxRateBps/10000),id=crypto.randomUUID(),orderNo="ACU-"+Date.now().toString(36).toUpperCase()+"-"+crypto.randomUUID().slice(0,6).toUpperCase(),total=subtotal+shipping+tax;if(!Number.isSafeInteger(tax)||!Number.isSafeInteger(total))return send({success:false,error:"Order total is too large."},400);
  const address={line1:clean(addr.line1,180),line2:clean(addr.line2,180),city:clean(addr.city,80),state:clean(addr.state,80),postalCode:clean(addr.postalCode,20),country:clean(addr.country,80)};
  const statements=[env.DB.prepare("INSERT INTO website_store_orders (id,project_id,order_number,customer_name,customer_email,customer_phone,shipping_address_json,currency,subtotal_minor,shipping_minor,tax_minor,tax_rate_bps,tax_label,total_minor,payment_method,payment_status,status,customer_note,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'cash_on_delivery','unpaid','placed',?,?,?)").bind(id,p,orderNo,n,email,phone,JSON.stringify(address),currency,subtotal,shipping,tax,taxRateBps,taxLabel,total,clean(b.customerNote,500),now,now)];
  for(const it of items)statements.push(env.DB.prepare("INSERT INTO website_store_order_items (id,project_id,order_id,product_id,product_name_snapshot,sku_snapshot,unit_price_minor,quantity,line_total_minor) VALUES (?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),p,id,it.pr.id,it.pr.name,it.pr.sku,it.price,it.q,it.price*it.q));
  try{await env.DB.batch(statements);}catch(e){if(String(e?.message||"").includes("PRODUCT_UNAVAILABLE_OR_OUT_OF_STOCK"))return send({success:false,error:"Stock changed during checkout. Refresh the cart and try again."},409);throw e;}
  let payment=null;
  if(paymentMethod==="razorpay"){
   if(total<100){await env.DB.prepare("UPDATE website_store_orders SET status='cancelled',updated_at=? WHERE id=? AND project_id=? AND status='placed'").bind(now,id,p).run();return send({success:false,error:"Razorpay requires a minimum order amount of ₹1.00."},400);}
   try{
    const gateway=await createRazorpayOrder({keyId:onlineAccount.key_id,keySecret:onlineKeySecret,amountMinor:total,currency,receipt:("acu"+id.replace(/-/g,"")).slice(0,40),notes:{project_id:p,store_order_id:id}},env.RAZORPAY_FETCH||fetch);
    const idempotencyKey=clean(b.idempotencyKey,80);
    await env.DB.prepare("INSERT INTO website_store_order_payments (id,project_id,order_id,provider,payment_method,gateway_order_id,amount_minor,currency,status,attempt_number,idempotency_key,created_at,updated_at) VALUES (?,?,?,'razorpay','razorpay',?,?,?,'created',1,?,?,?)").bind(crypto.randomUUID(),p,id,gateway.id,gateway.amount,gateway.currency,idempotencyKey,now,now).run();
    payment={provider:"razorpay",keyId:onlineAccount.key_id,orderId:gateway.id,amount:gateway.amount,currency:gateway.currency,status:gateway.status};
   }catch(error){
    await env.DB.prepare("UPDATE website_store_orders SET status='cancelled',updated_at=? WHERE id=? AND project_id=? AND status='placed'").bind(now,id,p).run();
    return send({success:false,error:"Online payment could not be started. No payment was taken; please retry checkout."},502);
   }
  }
  return send({success:true,order:{id,orderNumber:orderNo,currency,subtotalMinor:subtotal,shippingMinor:shipping,taxMinor:tax,taxRateBps,taxLabel,totalMinor:total,status:"placed",paymentMethod,paymentStatus:"unpaid"},payment},201);
 }
 let platformUser=null;try{platformUser=await getPlatformUser(request,env);}catch(authError){return send({success:false,error:authError?.message||"Platform account session is invalid."},authError?.status||401);}
 if(!await owner(env.DB,p,clean(b.ownerKey,80),platformUser?.id||null))return send({success:false,error:"Website owner authentication failed."},401);
 if(a==="get_payment_configuration"){
  const row=await env.DB.prepare("SELECT provider,key_id,encrypted_key_secret,encrypted_webhook_secret,enabled,updated_at FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  const readiness=await paymentActivationReadiness(env,row);
  return send({success:true,configuration:row?{provider:row.provider,configured:true,mode:row.key_id.startsWith("rzp_test_")?"test":"live",enabled:!!row.enabled,webhookConfigured:!!row.encrypted_webhook_secret,activationReady:readiness.ready,activationReason:readiness.reason,updatedAt:row.updated_at}:{provider:"razorpay",configured:false,mode:null,enabled:false,webhookConfigured:false,activationReady:false,activationReason:readiness.reason}});
 }
 if(a==="enable_online_payments"){
  const row=await env.DB.prepare("SELECT provider,key_id,encrypted_key_secret,encrypted_webhook_secret,enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  const readiness=await paymentActivationReadiness(env,row);
  if(!readiness.ready)return send({success:false,error:readiness.reason,activationReady:false},409);
  const updated=await env.DB.prepare("UPDATE website_store_payment_accounts SET enabled=1,updated_at=? WHERE project_id=? AND enabled=0").bind(now,p).run();
  return send({success:true,enabled:true,activationReady:true,message:updated.meta?.changes?"Online payments enabled for this website.":"Online payments were already enabled."});
 }
 if(a==="disable_online_payments"){
  await env.DB.prepare("UPDATE website_store_payment_accounts SET enabled=0,updated_at=? WHERE project_id=?").bind(now,p).run();
  return send({success:true,enabled:false,message:"New online checkouts are disabled. Existing payments, refunds and webhook reconciliation can still complete."});
 }
 if(a==="get_payment_diagnostics"){
  const account=await env.DB.prepare("SELECT key_id,enabled,encrypted_key_secret,encrypted_webhook_secret,updated_at FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  const [events,attempts]=await Promise.all([
   env.DB.prepare("SELECT event_type,processing_status,received_at,processed_at FROM website_store_payment_webhook_events WHERE project_id=? ORDER BY received_at DESC LIMIT 20").bind(p).all(),
   env.DB.prepare("SELECT status,COUNT(*) AS total FROM website_store_order_payments WHERE project_id=? GROUP BY status").bind(p).all()
  ]);
  return send({success:true,readiness:{configured:!!account,mode:account?(account.key_id.startsWith("rzp_test_")?"test":"live"):null,enabled:!!account?.enabled,encryptionKeyReady:!!env.PAYMENT_ENCRYPTION_KEY,webhookSecretConfigured:!!account?.encrypted_webhook_secret,webhookEndpoint:"/api/website-store-webhook",credentialsUpdatedAt:account?.updated_at||null},attemptCounts:(attempts.results||[]).map(x=>({status:x.status,total:Number(x.total)||0})),recentWebhookEvents:(events.results||[]).map(x=>({eventType:x.event_type,status:x.processing_status,receivedAt:x.received_at,processedAt:x.processed_at}))});
 }
 if(a==="get_payment_ledger"){
  const [attempts,refunds,attemptTotals,refundTotals]=await Promise.all([
   env.DB.prepare("SELECT p.id,p.order_id,o.order_number,p.gateway_order_id,p.gateway_payment_id,p.amount_minor,p.currency,p.status,p.failure_code,p.failure_description,p.created_at,p.updated_at FROM website_store_order_payments p JOIN website_store_orders o ON o.id=p.order_id AND o.project_id=p.project_id WHERE p.project_id=? ORDER BY p.created_at DESC LIMIT 100").bind(p).all(),
   env.DB.prepare("SELECT r.id,r.order_id,o.order_number,r.gateway_payment_id,r.gateway_refund_id,r.amount_minor,r.currency,r.status,r.failure_description,r.created_at,r.updated_at FROM website_store_payment_refunds r JOIN website_store_orders o ON o.id=r.order_id AND o.project_id=r.project_id WHERE r.project_id=? ORDER BY r.created_at DESC LIMIT 100").bind(p).all(),
   env.DB.prepare("SELECT COUNT(*) AS total_count,COALESCE(SUM(CASE WHEN status IN ('captured','refunded') THEN amount_minor ELSE 0 END),0) AS captured_gross_minor,COALESCE(SUM(CASE WHEN status IN ('created','authorized') THEN amount_minor ELSE 0 END),0) AS payment_pending_minor,COALESCE(SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END),0) AS failed_count,COALESCE(SUM(CASE WHEN refund_status='processed' THEN refund_amount_minor ELSE 0 END),0) AS legacy_refunds_processed_minor,COALESCE(SUM(CASE WHEN refund_status IN ('requested','pending') THEN COALESCE(refund_amount_minor,amount_minor) ELSE 0 END),0) AS legacy_refunds_pending_minor FROM website_store_order_payments WHERE project_id=?").bind(p).first(),
   env.DB.prepare("SELECT COUNT(*) AS total_count,COALESCE(SUM(CASE WHEN status='processed' THEN amount_minor ELSE 0 END),0) AS processed_refund_minor,COALESCE(SUM(CASE WHEN status IN ('requested','pending') THEN amount_minor ELSE 0 END),0) AS pending_refund_minor,COALESCE(SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END),0) AS failed_count FROM website_store_payment_refunds WHERE project_id=?").bind(p).first()
  ]);
  const rows=[
   ...(attempts.results||[]).map(x=>({id:x.id,orderId:x.order_id,orderNumber:x.order_number,type:"payment_attempt",gatewayReference:x.gateway_payment_id||x.gateway_order_id||null,amountMinor:Number(x.amount_minor)||0,currency:x.currency,status:x.status,failureCode:x.failure_code||"",failureDescription:x.failure_description||"",createdAt:x.created_at,updatedAt:x.updated_at})),
   ...(refunds.results||[]).map(x=>({id:x.id,orderId:x.order_id,orderNumber:x.order_number,type:"refund",gatewayReference:x.gateway_refund_id||x.gateway_payment_id||null,amountMinor:Number(x.amount_minor)||0,currency:x.currency,status:x.status,failureCode:"",failureDescription:x.failure_description||"",createdAt:x.created_at,updatedAt:x.updated_at}))
  ].sort((x,y)=>String(y.createdAt||"").localeCompare(String(x.createdAt||""))).slice(0,150);
  const capturedGrossMinor=Number(attemptTotals?.captured_gross_minor)||0;
  const refundsProcessedMinor=(Number(attemptTotals?.legacy_refunds_processed_minor)||0)+(Number(refundTotals?.processed_refund_minor)||0);
  const refundsPendingMinor=(Number(attemptTotals?.legacy_refunds_pending_minor)||0)+(Number(refundTotals?.pending_refund_minor)||0);
  const paymentPendingMinor=Number(attemptTotals?.payment_pending_minor)||0;
  const transactionCount=(Number(attemptTotals?.total_count)||0)+(Number(refundTotals?.total_count)||0);
  const failedCount=(Number(attemptTotals?.failed_count)||0)+(Number(refundTotals?.failed_count)||0);
  return send({success:true,summary:{transactionCount,currency:(attempts.results?.[0]?.currency||refunds.results?.[0]?.currency||"INR"),capturedGrossMinor,refundsProcessedMinor,refundsPendingMinor,netCapturedMinor:capturedGrossMinor-refundsProcessedMinor,paymentPendingMinor,failedCount},transactions:rows});
 }
 if(a==="save_payment_credentials"){
  if(!env.PAYMENT_ENCRYPTION_KEY)return send({success:false,error:"Payment credential vault is not configured on this environment. Ask the platform administrator to configure PAYMENT_ENCRYPTION_KEY."},503);
  const activePayments=await env.DB.prepare("SELECT COUNT(*) AS count FROM website_store_order_payments WHERE project_id=? AND (status IN ('created','authorized','captured') OR refund_status IN ('requested','pending'))").bind(p).first();
  if(Number(activePayments?.count||0)>0)return send({success:false,error:"Payment credentials cannot be replaced while this website has pending, captured or refund-in-progress payments. Resolve those payments first."},409);
  const credentials=validateRazorpayCredentials({keyId:b.keyId,keySecret:b.keySecret,webhookSecret:b.webhookSecret});
  if(!credentials.valid)return send({success:false,error:credentials.error},400);
  const encryptedKeySecret=await encryptPaymentSecret(credentials.keySecret,env);
  const encryptedWebhookSecret=await encryptPaymentSecret(credentials.webhookSecret,env);
  await env.DB.prepare("INSERT INTO website_store_payment_accounts (project_id,provider,key_id,encrypted_key_secret,encrypted_webhook_secret,credential_version,enabled,created_at,updated_at) VALUES (?,'razorpay',?,?,?,1,0,?,?) ON CONFLICT(project_id) DO UPDATE SET provider='razorpay',key_id=excluded.key_id,encrypted_key_secret=excluded.encrypted_key_secret,encrypted_webhook_secret=excluded.encrypted_webhook_secret,credential_version=1,enabled=0,updated_at=excluded.updated_at").bind(p,credentials.keyId,encryptedKeySecret,encryptedWebhookSecret,now,now).run();
  const readiness=await paymentActivationReadiness(env,{key_id:credentials.keyId,encrypted_key_secret:encryptedKeySecret,encrypted_webhook_secret:encryptedWebhookSecret});
  return send({success:true,configuration:{provider:"razorpay",configured:true,mode:credentials.mode,enabled:false,webhookConfigured:true,activationReady:readiness.ready,activationReason:readiness.reason,activationRequired:true},message:"Credentials encrypted and saved. Online checkout remains disabled until platform gates are open and the owner explicitly activates payments."},201);
 }
 if(a==="remove_payment_credentials"){
  const account=await env.DB.prepare("SELECT enabled FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  if(account?.enabled)return send({success:false,error:"Disable new online checkouts before removing payment credentials."},409);
  const activePayments=await env.DB.prepare("SELECT COUNT(*) AS count FROM website_store_order_payments WHERE project_id=? AND (status IN ('created','authorized','captured') OR refund_status IN ('requested','pending'))").bind(p).first();
  if(Number(activePayments?.count||0)>0)return send({success:false,error:"Credentials are still required to verify or refund existing payments. Resolve all pending/captured payments first."},409);
  await env.DB.prepare("DELETE FROM website_store_payment_accounts WHERE project_id=?").bind(p).run();
  return send({success:true,removed:true});
 }
 if(a==="refund_online_order_partial"){
  const id=clean(b.id,80),idempotencyKey=clean(b.idempotencyKey,80),amountMinor=Number(b.amountMinor);
  if(!ID_RE.test(id)||!/^[A-Za-z0-9_-]{16,80}$/.test(idempotencyKey)||!Number.isSafeInteger(amountMinor)||amountMinor<100)return send({success:false,error:"A valid order, refund idempotency key and amount of at least 100 minor units are required."},400);
  const order=await env.DB.prepare("SELECT id,project_id,total_minor,currency,payment_status,status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(id,p).first();
  if(!order)return send({success:false,error:"Order not found."},404);
  if(order.payment_status!=="paid")return send({success:false,error:"Only paid online orders can receive a partial refund."},409);
  const attempt=await env.DB.prepare("SELECT id,gateway_payment_id,amount_minor,currency,status,refund_status FROM website_store_order_payments WHERE project_id=? AND order_id=? ORDER BY attempt_number DESC LIMIT 1").bind(p,id).first();
  if(!attempt||attempt.status!=="captured"||!attempt.gateway_payment_id||attempt.amount_minor!==order.total_minor||attempt.currency!==order.currency)return send({success:false,error:"A matching captured Razorpay payment was not found for this order."},409);
  const prior=await env.DB.prepare("SELECT id,gateway_refund_id,amount_minor,currency,status FROM website_store_payment_refunds WHERE project_id=? AND idempotency_key=? LIMIT 1").bind(p,idempotencyKey).first();
  if(prior){
   if(prior.gateway_refund_id)return send({success:prior.status!=="failed",reused:true,error:prior.status==="failed"?"This refund was marked failed by Razorpay. Check the merchant dashboard before creating another request.":undefined,refund:{id:prior.gateway_refund_id,amount:prior.amount_minor,currency:prior.currency,status:prior.status}},prior.status==="failed"?502:200);
   return send({success:false,error:"This refund request is already recorded. Refresh the order before retrying."},409);
  }
  if(["requested","pending","processed"].includes(attempt.refund_status))return send({success:false,error:"A legacy full-refund request already exists for this payment."},409);
  const totals=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN status IN ('requested','pending','processed') THEN amount_minor ELSE 0 END),0) AS reserved_minor,COALESCE(SUM(CASE WHEN status='processed' THEN amount_minor ELSE 0 END),0) AS processed_minor FROM website_store_payment_refunds WHERE project_id=? AND payment_attempt_id=?").bind(p,attempt.id).first();
  const reserved=Number(totals?.reserved_minor)||0,processed=Number(totals?.processed_minor)||0,remaining=attempt.amount_minor-reserved;
  if(amountMinor>remaining)return send({success:false,error:"Refund amount exceeds the remaining refundable balance."},409);
  const account=await env.DB.prepare("SELECT key_id,encrypted_key_secret FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  if(!account)return send({success:false,error:"Razorpay credentials are unavailable for this website."},503);
  const keySecret=await decryptPaymentSecret(account.encrypted_key_secret,env),refundRowId=crypto.randomUUID();
  try{
   await env.DB.prepare("INSERT INTO website_store_payment_refunds (id,project_id,order_id,payment_attempt_id,gateway_payment_id,amount_minor,currency,status,idempotency_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,'requested',?,?,?)").bind(refundRowId,p,id,attempt.id,attempt.gateway_payment_id,amountMinor,attempt.currency,idempotencyKey,now,now).run();
  }catch{
   return send({success:false,error:"Another refund request is already active or this idempotency key was already used. Refresh the order."},409);
  }
  let refund;
  try{
   refund=await createRazorpayRefund({keyId:account.key_id,keySecret,paymentId:attempt.gateway_payment_id,amountMinor,currency:attempt.currency,notes:{project_id:p,store_order_id:id,refund_record_id:refundRowId}},env.RAZORPAY_FETCH||fetch);
  }catch(error){
   if(error?.uncertain)return send({success:false,error:"Razorpay refund status is unknown. Do not retry automatically; reconcile this refund in the merchant dashboard."},503);
   await env.DB.prepare("UPDATE website_store_payment_refunds SET status='failed',failure_description=?,updated_at=? WHERE id=? AND project_id=? AND status='requested'").bind(String(error?.message||"Refund request failed.").slice(0,240),now,refundRowId,p).run();
   return send({success:false,error:"Razorpay could not process the partial refund request. Review the merchant dashboard before trying again."},502);
  }
  const refundStatus=refund.status==="processed"?"processed":refund.status==="failed"?"failed":"pending";
  if(refund.paymentId!==attempt.gateway_payment_id||refund.amount!==amountMinor||refund.currency!==attempt.currency){
   return send({success:false,error:"Razorpay returned refund details that do not match the requested payment, amount and currency. Reconcile this refund in the merchant dashboard."},503);
  }
  const nextProcessed=processed+(refundStatus==="processed"?refund.amount:0);
  const fullyRefunded=refundStatus==="processed"&&nextProcessed>=attempt.amount_minor;
  let writes;
  try{
   writes=await env.DB.batch([
    env.DB.prepare("UPDATE website_store_payment_refunds SET gateway_refund_id=?,status=?,failure_description=?,updated_at=? WHERE id=? AND project_id=? AND status='requested'").bind(refund.id,refundStatus,refundStatus==="failed"?"Razorpay reported refund failure.":"",now,refundRowId,p),
    ...(fullyRefunded?[
     env.DB.prepare("UPDATE website_store_order_payments SET status='refunded',updated_at=? WHERE id=? AND project_id=? AND status='captured'").bind(now,attempt.id,p),
     env.DB.prepare("UPDATE website_store_orders SET payment_status='refunded',updated_at=? WHERE id=? AND project_id=? AND payment_status='paid'").bind(now,id,p)
    ]:[])
   ]);
  }catch{
   return send({success:false,error:"Razorpay returned a refund, but the Website Studio ledger write could not be confirmed. Do not retry this refund; reconcile it in the merchant dashboard."},503);
  }
  if(Number(writes?.[0]?.meta?.changes||0)!==1){
   const currentRefund=await env.DB.prepare("SELECT status,gateway_refund_id FROM website_store_payment_refunds WHERE id=? AND project_id=? LIMIT 1").bind(refundRowId,p).first();
   if(currentRefund?.status!==refundStatus||currentRefund?.gateway_refund_id!==refund.id){
    return send({success:false,error:"Razorpay returned a refund, but the Website Studio refund ledger could not confirm it. Do not retry this refund; reconcile it in the merchant dashboard."},503);
   }
  }
  if(fullyRefunded){
   const [currentPayment,currentOrder]=await Promise.all([
    env.DB.prepare("SELECT status FROM website_store_order_payments WHERE id=? AND project_id=? LIMIT 1").bind(attempt.id,p).first(),
    env.DB.prepare("SELECT payment_status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(id,p).first()
   ]);
   if(currentPayment?.status!=="refunded"||currentOrder?.payment_status!=="refunded"){
    return send({success:false,error:"The refund was accepted, but final payment/order reconciliation is incomplete. Do not retry; reconcile this order in the merchant dashboard."},503);
   }
  }
  return send({success:refundStatus!=="failed",error:refundStatus==="failed"?"Razorpay reported that the refund failed. Check the merchant dashboard before creating a new request.":undefined,refund:{id:refund.id,amount:refund.amount,currency:refund.currency,status:refundStatus},processedRefundMinor:nextProcessed,remainingRefundableMinor:Math.max(0,attempt.amount_minor-nextProcessed),paymentStatus:fullyRefunded?"refunded":"paid"},refundStatus==="failed"?502:200);
 }
 if(a==="refund_online_order"){
  const id=clean(b.id,80),idempotencyKey=clean(b.idempotencyKey,80);
  if(!ID_RE.test(id)||!/^[A-Za-z0-9_-]{16,80}$/.test(idempotencyKey))return send({success:false,error:"A valid order ID and refund idempotency key are required."},400);
  const order=await env.DB.prepare("SELECT id,project_id,total_minor,currency,payment_status,status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(id,p).first();
  if(!order)return send({success:false,error:"Order not found."},404);
  if(order.payment_status==="refunded")return send({success:true,alreadyRefunded:true,paymentStatus:"refunded"});
  if(order.payment_status!=="paid")return send({success:false,error:"Only captured and paid online orders can be refunded."},409);
  const attempt=await env.DB.prepare("SELECT id,gateway_payment_id,amount_minor,currency,status,refund_status,refund_idempotency_key,gateway_refund_id FROM website_store_order_payments WHERE project_id=? AND order_id=? ORDER BY attempt_number DESC LIMIT 1").bind(p,id).first();
  if(!attempt||attempt.status!=="captured"||!attempt.gateway_payment_id||attempt.amount_minor!==order.total_minor||attempt.currency!==order.currency)return send({success:false,error:"A matching captured Razorpay payment was not found for this order."},409);
  const partialRefunds=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN status IN ('requested','pending','processed') THEN amount_minor ELSE 0 END),0) AS reserved_minor FROM website_store_payment_refunds WHERE project_id=? AND payment_attempt_id=?").bind(p,attempt.id).first();
  if(Number(partialRefunds?.reserved_minor)>0)return send({success:false,error:"Partial refund history exists for this payment. Use the partial-refund action for any remaining balance."},409);
  if(attempt.refund_idempotency_key===idempotencyKey){
   if(attempt.gateway_refund_id)return send({success:attempt.refund_status!=="failed",reused:true,error:attempt.refund_status==="failed"?"This refund was marked failed by Razorpay. Check the merchant dashboard before creating another request.":undefined,refund:{id:attempt.gateway_refund_id,amount:attempt.refund_amount_minor,currency:attempt.currency,status:attempt.refund_status}},attempt.refund_status==="failed"?502:200);
   return send({success:false,error:"This refund request is already being processed or has failed. Refresh the order before retrying."},409);
  }
  if(["requested","pending","processed"].includes(attempt.refund_status))return send({success:false,error:"A refund request already exists for this payment. Refresh the order for its latest status."},409);
  const account=await env.DB.prepare("SELECT key_id,encrypted_key_secret FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(p).first();
  if(!account)return send({success:false,error:"Razorpay credentials are unavailable for this website."},503);
  const keySecret=await decryptPaymentSecret(account.encrypted_key_secret,env);
  const claimed=await env.DB.prepare("UPDATE website_store_order_payments SET refund_status='requested',refund_idempotency_key=?,refund_amount_minor=?,refund_failure_description='',updated_at=? WHERE id=? AND project_id=? AND status='captured' AND (refund_status IS NULL OR refund_status='failed')").bind(idempotencyKey,attempt.amount_minor,now,attempt.id,p).run();
  if(!claimed.meta?.changes)return send({success:false,error:"Payment or refund state changed concurrently. Refresh orders and try again."},409);
  let refund;
  try{
   refund=await createRazorpayRefund({keyId:account.key_id,keySecret,paymentId:attempt.gateway_payment_id,amountMinor:attempt.amount_minor,currency:attempt.currency,notes:{project_id:p,store_order_id:id}},env.RAZORPAY_FETCH||fetch);
  }catch(error){
   if(error?.uncertain)return send({success:false,error:"Razorpay refund status is unknown. Do not retry automatically; check the Razorpay merchant dashboard and refresh this order."},503);
   await env.DB.prepare("UPDATE website_store_order_payments SET refund_status='failed',refund_failure_description=?,updated_at=? WHERE id=? AND project_id=? AND refund_idempotency_key=? AND refund_status='requested'").bind(String(error?.message||"Refund request failed.").slice(0,240),now,attempt.id,p,idempotencyKey).run();
   return send({success:false,error:"Razorpay could not process the refund request. Review the merchant dashboard before trying again."},502);
  }
  const refundStatus=refund.status==="processed"?"processed":refund.status==="failed"?"failed":"pending";
  if(refund.paymentId!==attempt.gateway_payment_id||refund.amount!==attempt.amount_minor||refund.currency!==attempt.currency){
   return send({success:false,error:"Razorpay returned refund details that do not match the captured payment. Do not retry; reconcile this refund in the merchant dashboard."},503);
  }
  let writes;
  try{
   writes=await env.DB.batch([
    env.DB.prepare("UPDATE website_store_order_payments SET gateway_refund_id=?,refund_amount_minor=?,refund_status=?,refund_failure_description=?,status=CASE WHEN ?='processed' THEN 'refunded' ELSE status END,updated_at=? WHERE id=? AND project_id=? AND refund_idempotency_key=? AND refund_status='requested'")
     .bind(refund.id,refund.amount,refundStatus,refundStatus==="failed"?"Razorpay reported refund failure.":"",refundStatus,now,attempt.id,p,idempotencyKey),
    ...(refundStatus==="processed"?[env.DB.prepare("UPDATE website_store_orders SET payment_status='refunded',updated_at=? WHERE id=? AND project_id=? AND payment_status='paid' AND EXISTS (SELECT 1 FROM website_store_order_payments p WHERE p.id=? AND p.project_id=? AND p.gateway_refund_id=? AND p.refund_status='processed' AND p.status='refunded')").bind(now,id,p,attempt.id,p,refund.id)]:[])
   ]);
  }catch{
   return send({success:false,error:"Razorpay returned a refund, but the Website Studio ledger write could not be confirmed. Do not retry; reconcile this refund in the merchant dashboard."},503);
  }
  if(Number(writes?.[0]?.meta?.changes||0)!==1){
   const currentAttempt=await env.DB.prepare("SELECT status,refund_status,gateway_refund_id,refund_amount_minor,refund_idempotency_key FROM website_store_order_payments WHERE id=? AND project_id=? LIMIT 1").bind(attempt.id,p).first();
   if(currentAttempt?.refund_status!==refundStatus||currentAttempt?.gateway_refund_id!==refund.id||Number(currentAttempt?.refund_amount_minor)!==refund.amount||currentAttempt?.refund_idempotency_key!==idempotencyKey||
      (refundStatus==="processed"&&currentAttempt?.status!=="refunded")){
    return send({success:false,error:"Razorpay returned a refund, but the Website Studio payment ledger could not confirm it. Do not retry; reconcile this refund in the merchant dashboard."},503);
   }
  }
  if(refundStatus==="processed"){
   const currentOrder=await env.DB.prepare("SELECT payment_status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(id,p).first();
   if(currentOrder?.payment_status!=="refunded"){
    return send({success:false,error:"The refund was accepted, but the order refund state is not confirmed. Do not retry; reconcile this order in the merchant dashboard."},503);
   }
  }
  return send({success:refundStatus!=="failed",error:refundStatus==="failed"?"Razorpay reported that the refund failed. Check the merchant dashboard before creating a new request.":undefined,refund:{id:refund.id,amount:refund.amount,currency:refund.currency,status:refundStatus},paymentStatus:refundStatus==="processed"?"refunded":"paid"},refundStatus==="failed"?502:200);
 }
 if(a==="get_settings"){
  const settings=await env.DB.prepare("SELECT store_name,currency,cod_enabled,shipping_fee_minor,tax_rate_bps,tax_label,tax_shipping_enabled FROM website_store_settings WHERE project_id=? LIMIT 1").bind(p).first();
  return send({success:true,settings:settings||{store_name:"",currency:"INR",cod_enabled:1,shipping_fee_minor:0,tax_rate_bps:0,tax_label:"Tax",tax_shipping_enabled:0}});
 }
 if(a==="update_settings"){
  const storeName=clean(b.storeName,120),currency=clean(b.currency||"INR",3).toUpperCase();
  const shipping=money(Number(b.shippingFeeMinor)),taxRateBps=Number(b.taxRateBps??0),taxLabel=clean(b.taxLabel||"Tax",40)||"Tax",taxShipping=b.taxShippingEnabled===true?1:0;
  const cod=b.codEnabled===false?0:1;
  if(!/^[A-Z]{3}$/.test(currency)||shipping===null||!Number.isInteger(taxRateBps)||taxRateBps<0||taxRateBps>10000)return send({success:false,error:"Enter a valid currency, shipping fee and tax rate from 0% to 100%."},400);
  await env.DB.prepare("INSERT INTO website_store_settings (project_id,store_name,currency,cod_enabled,shipping_fee_minor,tax_rate_bps,tax_label,tax_shipping_enabled,updated_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET store_name=excluded.store_name,currency=excluded.currency,cod_enabled=excluded.cod_enabled,shipping_fee_minor=excluded.shipping_fee_minor,tax_rate_bps=excluded.tax_rate_bps,tax_label=excluded.tax_label,tax_shipping_enabled=excluded.tax_shipping_enabled,updated_at=excluded.updated_at").bind(p,storeName,currency,cod,shipping,taxRateBps,taxLabel,taxShipping,now).run();
  return send({success:true,settings:{store_name:storeName,currency,cod_enabled:cod,shipping_fee_minor:shipping,tax_rate_bps:taxRateBps,tax_label:taxLabel,tax_shipping_enabled:taxShipping}});
 }
 if(a==="list_products")return send({success:true,products:await products(env.DB,p,false)});
 if(a==="list_categories"){const r=await env.DB.prepare("SELECT id,name,slug FROM website_store_categories WHERE project_id=? ORDER BY name LIMIT 100").bind(p).all();return send({success:true,categories:r.results||[]});}
 if(a==="create_category"){const n=clean(b.name,80),s=slug(b.slug||n);if(!n||!s)return send({success:false,error:"Category name and slug are required."},400);const id=crypto.randomUUID();await env.DB.prepare("INSERT INTO website_store_categories (id,project_id,name,slug,created_at,updated_at) VALUES (?,?,?,?,?,?)").bind(id,p,n,s,now,now).run();return send({success:true,category:{id,name:n,slug:s}},201);}
 if(a==="update_category"){const id=clean(b.id,80),n=clean(b.name,80),s=slug(b.slug||n);if(!ID_RE.test(id)||!n||!s)return send({success:false,error:"A valid category id, name and slug are required."},400);const r=await env.DB.prepare("UPDATE website_store_categories SET name=?,slug=?,updated_at=? WHERE id=? AND project_id=?").bind(n,s,now,id,p).run();if(!r.meta?.changes)return send({success:false,error:"Category not found."},404);return send({success:true,category:{id,name:n,slug:s}});}
 if(a==="delete_category"){const id=clean(b.id,80);if(!ID_RE.test(id))return send({success:false,error:"A valid category id is required."},400);const r=await env.DB.prepare("DELETE FROM website_store_categories WHERE id=? AND project_id=?").bind(id,p).run();if(!r.meta?.changes)return send({success:false,error:"Category not found."},404);return send({success:true,deleted:true});}
 if(a==="create_product"||a==="update_product"){
  const upd=a==="update_product",id=upd?clean(b.id,80):crypto.randomUUID();if(upd&&!ID_RE.test(id))return send({success:false,error:"Invalid product id."},400);
  const old=upd?await env.DB.prepare("SELECT * FROM website_store_products WHERE id=? AND project_id=? LIMIT 1").bind(id,p).first():null;if(upd&&!old)return send({success:false,error:"Product not found."},404);
  const name=clean(b.name??old?.name,160),s=slug(b.slug??old?.slug??name),sku=clean(b.sku??old?.sku,60)||("SKU-"+id.slice(0,8).toUpperCase()),desc=clean(b.description??old?.description,4000),img=safeImage(b.imageUrl??old?.image_url??"");
  const price=money(b.priceMinor===undefined?old?.price_minor:Number(b.priceMinor)),cmpRaw=b.compareAtMinor===undefined?(old?.compare_at_minor??null):b.compareAtMinor,cmp=cmpRaw===null||cmpRaw===""?null:money(Number(cmpRaw)),cmpBad=cmpRaw!==null&&cmpRaw!==""&&cmp===null;
  const currency=clean(b.currency??old?.currency??"INR",3).toUpperCase(),stock=b.inventoryQuantity===undefined?(old?.inventory_quantity??null):(b.inventoryQuantity===""||b.inventoryQuantity===null?null:Number(b.inventoryQuantity)),active=b.isActive===undefined?!!old?.is_active:b.isActive===true,cat=clean(b.categoryId??old?.category_id??"",80)||null;
  if(!name||!s||price===null||cmpBad||! /^[A-Z]{3}$/.test(currency)||!(stock===null||(Number.isInteger(stock)&&stock>=0))||(b.imageUrl&&!img))return send({success:false,error:"Check product name, slug, price, currency, stock and HTTPS image URL."},400);
  if(cat&&!await env.DB.prepare("SELECT id FROM website_store_categories WHERE id=? AND project_id=?").bind(cat,p).first())return send({success:false,error:"Category does not belong to this website."},400);
  if(upd)await env.DB.prepare("UPDATE website_store_products SET category_id=?,sku=?,slug=?,name=?,description=?,image_url=?,price_minor=?,compare_at_minor=?,currency=?,inventory_quantity=?,is_active=?,updated_at=? WHERE id=? AND project_id=?").bind(cat,sku,s,name,desc,img,price,cmp,currency,stock,active?1:0,now,id,p).run();
  else await env.DB.prepare("INSERT INTO website_store_products (id,project_id,category_id,sku,slug,name,description,image_url,price_minor,compare_at_minor,currency,inventory_quantity,is_active,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,p,cat,sku,s,name,desc,img,price,cmp,currency,stock,active?1:0,now,now).run();
  return send({success:true,product:{id,projectId:p,categoryId:cat,sku,slug:s,name,description:desc,imageUrl:img,priceMinor:price,compareAtMinor:cmp,currency,inventoryQuantity:stock,isActive:active}},upd?200:201);
 }
 if(a==="archive_product"){const id=clean(b.id,80);if(!ID_RE.test(id))return send({success:false,error:"Invalid product id."},400);const r=await env.DB.prepare("UPDATE website_store_products SET is_active=0,updated_at=? WHERE id=? AND project_id=?").bind(now,id,p).run();return r.meta?.changes?reply({success:true,archived:true}):reply({success:false,error:"Product not found."},404);}
 if(a==="list_orders"){const r=await env.DB.prepare("SELECT o.*,p.gateway_order_id AS gateway_order_id,p.gateway_payment_id AS gateway_payment_id,p.status AS gateway_payment_status FROM website_store_orders o LEFT JOIN website_store_order_payments p ON p.id=(SELECT p2.id FROM website_store_order_payments p2 WHERE p2.order_id=o.id AND p2.project_id=o.project_id ORDER BY p2.attempt_number DESC LIMIT 1) WHERE o.project_id=? ORDER BY o.created_at DESC LIMIT 100").bind(p).all(),orders=[];for(const row of r.results||[]){const [lines,attempts,refunds]=await Promise.all([env.DB.prepare("SELECT product_name_snapshot,sku_snapshot,unit_price_minor,quantity,line_total_minor FROM website_store_order_items WHERE order_id=? AND project_id=?").bind(row.id,p).all(),env.DB.prepare("SELECT attempt_number,gateway_order_id,gateway_payment_id,amount_minor,currency,status,failure_code,failure_description,gateway_refund_id,refund_amount_minor,refund_status,refund_failure_description,created_at,updated_at FROM website_store_order_payments WHERE order_id=? AND project_id=? ORDER BY attempt_number DESC LIMIT 20").bind(row.id,p).all(),env.DB.prepare("SELECT amount_minor,currency,status,gateway_refund_id,failure_description,created_at,updated_at FROM website_store_payment_refunds WHERE order_id=? AND project_id=? ORDER BY created_at DESC LIMIT 20").bind(row.id,p).all()]);const refundRows=refunds.results||[],latestAttempt=(attempts.results||[])[0],ledgerProcessed=refundRows.filter(x=>x.status==="processed").reduce((sum,x)=>sum+Number(x.amount_minor||0),0),ledgerReserved=refundRows.filter(x=>["requested","pending","processed"].includes(x.status)).reduce((sum,x)=>sum+Number(x.amount_minor||0),0),processedRefundMinor=refundRows.length?ledgerProcessed:(latestAttempt?.refund_status==="processed"?Number(latestAttempt.refund_amount_minor||0):0),reservedRefundMinor=refundRows.length?ledgerReserved:(["requested","pending","processed"].includes(latestAttempt?.refund_status)?Number(latestAttempt.refund_amount_minor||latestAttempt.amount_minor||0):0),remainingRefundableMinor=Math.max(0,Number(latestAttempt?.amount_minor||0)-reservedRefundMinor);orders.push({...orderRow(row),refundSummary:{processedRefundMinor,reservedRefundMinor,remainingRefundableMinor},items:lines.results||[],paymentAttempts:(attempts.results||[]).map(x=>({attemptNumber:x.attempt_number,gatewayOrderId:x.gateway_order_id,gatewayPaymentId:x.gateway_payment_id,amountMinor:x.amount_minor,currency:x.currency,status:x.status,failureCode:x.failure_code||"",failureDescription:x.failure_description||"",gatewayRefundId:x.gateway_refund_id||null,refundAmountMinor:x.refund_amount_minor??null,refundStatus:x.refund_status||null,refundFailureDescription:x.refund_failure_description||"",createdAt:x.created_at,updatedAt:x.updated_at})),paymentRefunds:(refunds.results||[]).map(x=>({amountMinor:x.amount_minor,currency:x.currency,status:x.status,gatewayRefundId:x.gateway_refund_id||null,failureDescription:x.failure_description||"",createdAt:x.created_at,updatedAt:x.updated_at}))});}return send({success:true,orders});}
 if(a==="update_order_status"){const id=clean(b.id,80),status=clean(b.status,30);if(!ID_RE.test(id)||!["confirmed","processing","shipped","delivered","cancelled"].includes(status))return send({success:false,error:"Invalid order or status."},400);const row=await env.DB.prepare("SELECT status,payment_status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(id,p).first();if(!row)return send({success:false,error:"Order not found."},404);if(status==="cancelled"){const payment=await env.DB.prepare("SELECT status FROM website_store_order_payments WHERE project_id=? AND order_id=? ORDER BY attempt_number DESC LIMIT 1").bind(p,id).first();if(payment&&["created","authorized","captured"].includes(payment.status))return send({success:false,error:payment.status==="captured"?"Refund the captured online payment before cancelling this order.":"An online payment attempt is still active; wait for payment confirmation before cancelling."},409);}const allowed={placed:["confirmed","cancelled"],confirmed:["processing","cancelled"],processing:["shipped","cancelled"],shipped:["delivered","cancelled"],delivered:[],cancelled:[]};if(!(allowed[row.status]||[]).includes(status))return send({success:false,error:"Order status transition is not allowed."},409);const updated=await env.DB.prepare("UPDATE website_store_orders SET status=?,updated_at=? WHERE id=? AND project_id=? AND status=?").bind(status,now,id,p,row.status).run();if(!updated.meta?.changes)return send({success:false,error:"Order status changed concurrently. Refresh orders and try again."},409);return send({success:true,orderId:id,status,paymentStatus:row.payment_status});}
 if(a==="mark_order_paid"){const id=clean(b.id,80);if(!ID_RE.test(id))return send({success:false,error:"Invalid order id."},400);const row=await env.DB.prepare("SELECT status,payment_status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1").bind(id,p).first();if(!row)return send({success:false,error:"Order not found."},404);const onlineAttempt=await env.DB.prepare("SELECT status FROM website_store_order_payments WHERE project_id=? AND order_id=? LIMIT 1").bind(p,id).first();if(onlineAttempt)return send({success:false,error:"This order has a Razorpay payment attempt. Verify its gateway status instead of recording a Cash-on-Delivery collection."},409);if(row.status!=="delivered")return send({success:false,error:"Only delivered Cash on Delivery orders can be marked paid."},409);if(row.payment_status==="paid")return send({success:true,orderId:id,paymentStatus:"paid",alreadyPaid:true});const updated=await env.DB.prepare("UPDATE website_store_orders SET payment_status=?,updated_at=? WHERE id=? AND project_id=? AND status=? AND payment_status=?").bind("paid",now,id,p,"delivered","unpaid").run();if(!updated.meta?.changes)return send({success:false,error:"Payment status changed concurrently. Refresh orders and try again."},409);return send({success:true,orderId:id,paymentStatus:"paid"});}
 return send({success:false,error:"Unsupported store action."},400);
 }catch(e){if(String(e?.message||"").includes("UNIQUE"))return send({success:false,error:"A product, SKU or category with this name/slug already exists."},409);return send({success:false,error:"Store request could not be completed."},500);}
}

export async function onRequestOptions({request,env}){
 const projectId=new URL(request.url).searchParams.get("projectId")||"";
 return websitePreflightResponse(await verifyWebsitePublicOrigin(request,env,projectId));
}
