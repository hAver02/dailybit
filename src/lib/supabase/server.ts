import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Cliente ligado a la sesión del usuario (cookies). Solo se usa para autenticación. */
export async function sessionClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // En Server Components no se pueden escribir cookies; el proxy las refresca.
          }
        },
      },
    },
  );
}

export async function currentUserId(): Promise<string | null> {
  const supabase = await sessionClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
