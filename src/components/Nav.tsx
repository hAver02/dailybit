"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";

const LINKS = [
  { href: "/", label: "Biblioteca" },
  { href: "/words", label: "Mis palabras" },
  { href: "/schedules", label: "Programaciones" },
  { href: "/preferences", label: "Preferencias" },
];

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await browserClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight text-indigo-700">
          Daily Bit
        </Link>
        <nav className="flex flex-1 flex-wrap gap-1">
          {LINKS.map((link) => {
            const active = link.href === "/" ? pathname === "/" || pathname.startsWith("/texts") : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  active ? "bg-indigo-50 text-indigo-700" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <button onClick={signOut} className="text-sm text-stone-500 hover:text-stone-800">
          Salir
        </button>
      </div>
    </header>
  );
}
