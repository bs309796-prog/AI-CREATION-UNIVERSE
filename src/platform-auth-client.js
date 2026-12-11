import { createClient } from "@supabase/supabase-js";
let clientPromise = null;
export async function getPlatformSupabaseClient() {
  if (typeof window === "undefined") return null;
  if (!clientPromise) {
    clientPromise = (async () => {
      const response = await fetch("/api/account/config", { cache: "no-store" });
      const config = await response.json().catch(() => ({}));
      if (!response.ok || !config.configured || !config.supabaseUrl || !config.supabaseAnonKey) return null;
      return createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "acu-platform-auth" } });
    })().catch(() => null);
  }
  return clientPromise;
}
export async function getPlatformSession() {
  const client = await getPlatformSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data?.session || null;
}
export async function getPlatformAuthHeaders() {
  const session = await getPlatformSession();
  return session?.access_token ? { Authorization: "Bearer " + session.access_token } : {};
}
