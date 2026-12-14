import { redirect } from "next/navigation";
import { Nav } from "@/components/Nav";
import { ConfigError } from "@/lib/supabase/admin";
import { currentUserId } from "@/lib/supabase/server";
import { getProfile } from "@/server/preferences/preferences.service";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  let onboarded: boolean;
  try {
    onboarded = (await getProfile(userId)).onboarded;
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-xl font-semibold">Falta configurar la app</h1>
        <p className="mt-2 text-stone-600">
          {error.message}. Completá el archivo <code>.env.local</code> y reiniciá el servidor.
        </p>
      </main>
    );
  }
  if (!onboarded) redirect("/onboarding");

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}
