import { publicPlatformAuthConfig } from "../_platform-auth.js";
export async function onRequestGet({ env }) {
 const config = publicPlatformAuthConfig(env);
 return Response.json({ success: true, ...config }, { headers: { "Cache-Control": "no-store" } });
}
