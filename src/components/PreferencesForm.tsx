"use client";

import { useEffect, useState } from "react";
import { api, messageOf } from "@/lib/api";
import { button, chip, errorBox } from "./ui";

interface Category {
  id: string;
  name: string;
}

interface PreferencesResponse {
  preferences: { level: string; categoryIds: string[] };
  categories: Category[];
}

const LEVELS = [
  { value: "A1", label: "A1 · Principiante" },
  { value: "A2", label: "A2 · Básico" },
  { value: "B1", label: "B1 · Intermedio" },
  { value: "B2", label: "B2 · Intermedio alto" },
  { value: "C1", label: "C1 · Avanzado" },
];

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

export function PreferencesForm({ submitLabel, onSaved }: { submitLabel: string; onSaved: () => void }) {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [level, setLevel] = useState("A2");
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<PreferencesResponse>("/api/preferences")
      .then((data) => {
        setCategories(data.categories);
        setLevel(data.preferences.level);
        setCategoryIds(data.preferences.categoryIds);
      })
      .catch((e) => setError(messageOf(e)));
  }, []);

  async function save() {
    setSaving(true);
    setError("");
    try {
      await api("/api/preferences", {
        method: "PUT",
        body: {
          level,
          categoryIds,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      });
      onSaved();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setSaving(false);
    }
  }

  if (!categories) {
    return error ? <p className={errorBox}>{error}</p> : <p className="text-sm text-stone-500">Cargando…</p>;
  }

  return (
    <div className="space-y-8">
      <section>
        <h2 className="font-medium">Tu nivel de inglés</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEVELS.map((option) => (
            <button key={option.value} onClick={() => setLevel(option.value)} className={chip(level === option.value)}>
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-medium">Temas que te interesan</h2>
        <p className="text-sm text-stone-500">Elegí al menos uno.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => setCategoryIds((list) => toggle(list, category.id))}
              className={chip(categoryIds.includes(category.id))}
            >
              {category.name}
            </button>
          ))}
        </div>
      </section>

      {error && <p className={errorBox}>{error}</p>}
      <button onClick={save} disabled={categoryIds.length === 0 || saving} className={button}>
        {saving ? "Guardando…" : submitLabel}
      </button>
    </div>
  );
}
