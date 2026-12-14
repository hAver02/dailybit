import { createBrowserClient } from "@supabase/ssr";

/** Cliente del navegador: solo para iniciar y cerrar sesión. */
export function browserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
