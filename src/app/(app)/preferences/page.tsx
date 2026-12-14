"use client";

import { useState } from "react";
import { PreferencesForm } from "@/components/PreferencesForm";

export default function PreferencesPage() {
  const [saved, setSaved] = useState(false);
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Preferencias</h1>
        <p className="text-stone-600">Los textos nuevos se arman con lo que elijas acá.</p>
      </div>
      <PreferencesForm submitLabel="Guardar cambios" onSaved={() => setSaved(true)} />
      {saved && <p className="text-sm text-emerald-700">Cambios guardados.</p>}
    </div>
  );
}
