import { getPlatformUser } from "../_platform-auth.js";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "../_contact.js";
function reply(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});}
export async function onRequestGet({request,env}){
 if(!previewDatabaseIsolated(request,env))return reply(previewDatabaseIsolationError(),503);
 if(!env?.DB)return reply({success:false,error:"Project database is unavailable."},503);
 try{
  const user=await getPlatformUser(request,env);
  if(!user)return reply({success:false,error:"Please sign in first."},401);
  const result=await env.DB.prepare("SELECT project_id,project_name,current_version,created_at,updated_at FROM website_cloud_projects WHERE owner_user_id=? ORDER BY updated_at DESC LIMIT 100").bind(user.id).all();
  return reply({success:true,projects:(result.results||[]).map(row=>({projectId:row.project_id,name:row.project_name,version:Number(row.current_version),createdAt:row.created_at,updatedAt:row.updated_at}))});
 }catch(error){return reply({success:false,error:error?.message||"Could not load account projects."},error?.status||500);}
}
