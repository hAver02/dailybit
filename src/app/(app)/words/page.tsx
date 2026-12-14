"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { card, errorBox } from "@/components/ui";
import { api, messageOf } from "@/lib/api";

interface Word {
  id: string;
  word: string;
  sentence: string;
  meaning: string;
  translation: string;
  example: string;
  reinforced_count: number;
  text_id: string | null;
  texts: { title: string } | null;
}

export default function WordsPage() {
  const [words, setWords] = useState<Word[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ words: Word[] }>("/api/words")
      .then((data) => setWords(data.words))
      .catch((e) => setError(messageOf(e)));
  }, []);

  async function remove(id: string) {
    try {
      await api(`/api/words/${id}`, { method: "DELETE" });
      setWords((list) => list?.filter((w) => w.id !== id) ?? null);
    } catch (e) {
      setError(messageOf(e));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Mis palabras</h1>
        <p className="text-stone-600">
          Lo que marcaste al leer. Los textos nuevos las vuelven a usar para que las repases.
        </p>
      </div>

      {error && <p className={errorBox}>{error}</p>}
      {words === null && !error && <p className="text-sm text-stone-500">Cargando…</p>}
      {words?.length === 0 && (
        <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
          Todavía no marcaste palabras. Abrí un texto y tocá una que no entiendas.
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {words?.map((word) => (
          <li key={word.id} className={`${card} space-y-2`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold">{word.word}</p>
                <p className="text-indigo-700">{word.translation}</p>
              </div>
              <button onClick={() => remove(word.id)} className="text-xs text-stone-400 hover:text-red-600">
                Quitar
              </button>
            </div>
            <p className="text-sm text-stone-700">{word.meaning}</p>
            <p className="border-l-2 border-stone-200 pl-3 text-sm italic text-stone-600">“{word.sentence}”</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-400">
              {word.text_id && word.texts && (
                <Link href={`/texts/${word.text_id}`} className="text-indigo-700 hover:underline">
                  {word.texts.title}
                </Link>
              )}
              {word.reinforced_count > 0 && (
                <span>
                  Repasada en {word.reinforced_count} {word.reinforced_count === 1 ? "texto" : "textos"}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
