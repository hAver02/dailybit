"use client";

import { useRouter } from "next/navigation";
import { PreferencesForm } from "@/components/PreferencesForm";

export default function OnboardingPage() {
  const router = useRouter();
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Armemos tu perfil</h1>
      <p className="mt-1 mb-8 text-stone-600">
        Con esto elegimos los textos. Podés cambiarlo cuando quieras.
      </p>
      <PreferencesForm
        submitLabel="Empezar"
        onSaved={() => {
          router.replace("/");
          router.refresh();
        }}
      />
    </main>
  );
}
