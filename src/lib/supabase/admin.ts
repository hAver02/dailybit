import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Cliente con la clave secreta: solo se usa en el servidor.
 * Las tablas tienen RLS sin políticas, así que todo acceso a datos pasa por acá
 * y cada servicio filtra por el usuario ya autenticado.
 */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new ConfigError("Falta SUPABASE_SECRET_KEY en .env.local");
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export class ConfigError extends Error {}
