import { getPlatformUser } from "../_platform-auth.js";
import { validProjectId, sha256Hex, constantTimeEqual, previewDatabaseIsolated, previewDatabaseIsolationError } from "../_contact.js";
function reply(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});}

export async function linkProjectToUser(db, projectId, userId) {
 const updated=await db.prepare("UPDATE website_cloud_projects SET owner_user_id=?,updated_at=? WHERE project_id=? AND (owner_user_id IS NULL OR owner_user_id=?)").bind(userId,new Date().toISOString(),projectId,userId).run();
 if(updated?.meta?.changes>0)return true;
 const current=await db.prepare("SELECT owner_user_id FROM website_cloud_projects WHERE project_id=? LIMIT 1").bind(projectId).first();
 return current?.owner_user_id===userId;
}

export async function onRequestPost({request,env}){
 if(!previewDatabaseIsolated(request,env))return reply(previewDatabaseIsolationError(),503);
 if(!env?.DB)return reply({success:false,error:"Project database is unavailable."},503);
 try{
  const user=await getPlatformUser(request,env);if(!user)return reply({success:false,error:"Please sign in first."},401);if(!user.emailVerified)return reply({success:false,error:"Verify your account email before linking cloud projects."},403);
  const body=await request.json(),projectId=String(body.projectId||""),ownerKey=String(body.ownerKey||"");
  if(!validProjectId(projectId)||! /^[A-Za-z0-9_-]{40,64}$/.test(ownerKey))return reply({success:false,error:"Valid Website ID and private Owner Key are required."},400);
  const row=await env.DB.prepare("SELECT owner_key_hash,owner_user_id FROM website_cloud_projects WHERE project_id=? LIMIT 1").bind(projectId).first();
  if(!row||!constantTimeEqual(row.owner_key_hash,await sha256Hex(ownerKey)))return reply({success:false,error:"Website owner verification failed."},401);
  if(row.owner_user_id&&row.owner_user_id!==user.id)return reply({success:false,error:"This website is already linked to another account."},409);
  if(!await linkProjectToUser(env.DB,projectId,user.id))return reply({success:false,error:"This website was linked to another account before the request completed. Refresh My Projects and try again."},409);
  return reply({success:true,message:"Website linked to your account. It will appear in My Projects."});
 }catch(error){return reply({success:false,error:error?.message||"Could not link this website."},error?.status||500);}
}
