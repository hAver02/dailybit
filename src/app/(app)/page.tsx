"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { badge, button, card, chip, errorBox, input } from "@/components/ui";
import { api, messageOf } from "@/lib/api";

interface Category {
  id: string;
  name: string;
}

interface TextItem {
  id: string;
  title: string;
  excerpt: string;
  level: string;
  categoryId: string | null;
  mine: boolean;
  similarity?: number;
}

type Scope = "mine" | "community";

export default function LibraryPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [scope, setScope] = useState<Scope>("mine");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [texts, setTexts] = useState<TextItem[] | null>(null);
  const [error, setError] = useState("");

  const [newCategoryId, setNewCategoryId] = useState("");
  const [topic, setTopic] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");

  useEffect(() => {
    api<{ categories: Category[] }>("/api/preferences")
      .then((data) => setCategories(data.categories))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setTexts(null);
    setError("");
    try {
      const params = new URLSearchParams({ scope });
      if (query) params.set("q", query);
      if (categoryId) params.set("categoryId", categoryId);
      const data = await api<{ texts: TextItem[] }>(`/api/texts?${params}`);
      setTexts(data.texts);
    } catch (e) {
      setError(messageOf(e));
      setTexts([]);
    }
  }, [scope, query, categoryId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial y al cambiar filtros
    load();
  }, [load]);

  async function generate(event: FormEvent) {
    event.preventDefault();
    setGenerating(true);
    setGenerateError("");
    try {
      const text = await api<{ id: string }>("/api/texts/generate", {
        method: "POST",
        body: { categoryId: newCategoryId || null, topic: topic || undefined },
      });
      router.push(`/texts/${text.id}`);
    } catch (e) {
      setGenerateError(messageOf(e));
      setGenerating(false);
    }
  }

  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name;

  return (
    <div className="space-y-8">
      <form onSubmit={generate} className={`${card} space-y-3`}>
        <h2 className="font-medium">Nuevo texto para vos</h2>
        <p className="text-sm text-stone-500">
          Se escribe a tu nivel y repasa palabras que marcaste antes.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={newCategoryId}
            onChange={(e) => setNewCategoryId(e.target.value)}
            className={`${input} sm:w-56`}
            aria-label="Categoría"
          >
            <option value="">Cualquiera de mis temas</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={120}
            placeholder="Tema puntual (opcional). Ej.: electric cars"
            className={input}
          />
          <button type="submit" disabled={generating} className={`${button} shrink-0`}>
            {generating ? "Generando…" : "Generar texto"}
          </button>
        </div>
        {generateError && <p className={errorBox}>{generateError}</p>}
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setScope("mine")} className={chip(scope === "mine")}>
            Mis textos
          </button>
          <button onClick={() => setScope("community")} className={chip(scope === "community")}>
            De la comunidad
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por tema o idea. Ej.: viajar barato, hábitos saludables"
            className={input}
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={`${input} sm:w-56`}
            aria-label="Filtrar por categoría"
          >
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" className={`${button} shrink-0`}>
            Buscar
          </button>
        </form>
        {query && (
          <p className="text-sm text-stone-500">
            Resultados por significado para “{query}”.{" "}
            <button
              onClick={() => {
                setSearch("");
                setQuery("");
              }}
              className="text-indigo-700 hover:underline"
            >
              Limpiar
            </button>
          </p>
        )}

        {error && <p className={errorBox}>{error}</p>}
        {texts === null && <p className="text-sm text-stone-500">Cargando…</p>}
        {texts?.length === 0 && !error && (
          <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            {query
              ? "No encontramos textos para esa búsqueda."
              : scope === "mine"
                ? "Todavía no tenés textos. Generá el primero arriba."
                : "Todavía no hay textos de otras personas."}
          </p>
        )}

        <ul className="grid gap-3 sm:grid-cols-2">
          {texts?.map((text) => (
            <li key={text.id}>
              <Link href={`/texts/${text.id}`} className={`${card} block h-full transition hover:border-indigo-300`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={badge}>{text.level}</span>
                  {categoryName(text.categoryId) && <span className={badge}>{categoryName(text.categoryId)}</span>}
                  {text.similarity !== undefined && (
                    <span className="text-xs text-stone-400">{Math.round(text.similarity * 100)}% de coincidencia</span>
                  )}
                </div>
                <h3 className="mt-2 font-medium">{text.title}</h3>
                <p className="mt-1 text-sm text-stone-600">{text.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
