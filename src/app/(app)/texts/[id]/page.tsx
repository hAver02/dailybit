"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { badge, buttonGhost, card, errorBox } from "@/components/ui";
import { api, messageOf } from "@/lib/api";

interface SavedWord {
  id: string;
  word: string;
  sentence: string;
  meaning: string;
  translation: string;
  example: string;
}

interface Explained extends SavedWord {
  seenBefore: boolean;
  steps: { tool: string }[];
}

interface TextDetail {
  id: string;
  title: string;
  content: string;
  level: string;
  category: string | null;
  source: string | null;
  sourceUrl: string | null;
  targetWords: string[];
  words: SavedWord[];
}

const TOOL_LABELS: Record<string, string> = {
  lookup_dictionary: "el diccionario",
  search_student_memory: "tus palabras guardadas",
};

const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
const SENTENCE = /[^.!?]+(?:[.!?]+["”’)]*|$)\s*/g;

/** Parte un párrafo en oraciones, y cada oración en palabras y separadores. */
function tokenize(paragraph: string) {
  return (paragraph.match(SENTENCE) ?? [paragraph]).map((sentence) => {
    const tokens: { text: string; isWord: boolean }[] = [];
    let last = 0;
    for (const match of sentence.matchAll(WORD)) {
      if (match.index > last) tokens.push({ text: sentence.slice(last, match.index), isWord: false });
      tokens.push({ text: match[0], isWord: true });
      last = match.index + match[0].length;
    }
    if (last < sentence.length) tokens.push({ text: sentence.slice(last), isWord: false });
    return { sentence: sentence.trim(), tokens };
  });
}

export default function ReaderPage() {
  const { id } = useParams<{ id: string }>();
  const [text, setText] = useState<TextDetail | null>(null);
  const [error, setError] = useState("");

  const [pending, setPending] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ phrase: string; sentence: string } | null>(null);
  const [current, setCurrent] = useState<Explained | SavedWord | null>(null);
  const [explainError, setExplainError] = useState("");

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);

  useEffect(() => {
    api<{ text: TextDetail }>(`/api/texts/${id}`)
      .then((data) => setText(data.text))
      .catch((e) => setError(messageOf(e)));
  }, [id]);

  const paragraphs = useMemo(
    () => (text ? text.content.split(/\n+/).filter(Boolean).map(tokenize) : []),
    [text],
  );
  const marked = useMemo(() => new Set(text?.words.map((w) => w.word.toLowerCase())), [text]);
  const reinforced = useMemo(() => new Set(text?.targetWords.map((w) => w.toLowerCase())), [text]);

  async function explain(word: string, sentence: string) {
    if (!text || pending) return;
    const saved = text.words.find((w) => w.word.toLowerCase() === word.toLowerCase() && w.sentence === sentence);
    setSelection(null);
    setExplainError("");
    if (saved) {
      setCurrent(saved);
      return;
    }
    setPending(word);
    setCurrent(null);
    try {
      const data = await api<{ word: Explained }>("/api/words", {
        method: "POST",
        body: { textId: text.id, word, sentence },
      });
      setCurrent(data.word);
      setText((t) => t && { ...t, words: [...t.words.filter((w) => w.id !== data.word.id), data.word] });
    } catch (e) {
      setExplainError(messageOf(e));
    } finally {
      setPending(null);
    }
  }

  /** Si el usuario selecciona varias palabras, ofrece explicar la frase entera. */
  function onMouseUp() {
    const selected = window.getSelection();
    const phrase = selected?.toString().trim().replace(/\s+/g, " ") ?? "";
    const node = selected?.anchorNode?.parentElement?.closest<HTMLElement>("[data-sentence]");
    if (phrase.includes(" ") && phrase.length <= 60 && node?.dataset.sentence) {
      setSelection({ phrase, sentence: node.dataset.sentence });
    } else {
      setSelection(null);
    }
  }

  async function loadAudio() {
    setAudioLoading(true);
    try {
      const response = await fetch(`/api/texts/${id}/audio`);
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "No se pudo generar el audio");
      setAudioUrl(URL.createObjectURL(await response.blob()));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setAudioLoading(false);
    }
  }

  if (!text) {
    return error ? <p className={errorBox}>{error}</p> : <p className="text-sm text-stone-500">Cargando…</p>;
  }

  const steps = current && "steps" in current ? current.steps : [];
  const consulted = [...new Set(steps.map((s) => TOOL_LABELS[s.tool] ?? s.tool))];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <article>
        <Link href="/" className="text-sm text-indigo-700 hover:underline">
          ← Biblioteca
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className={badge}>{text.level}</span>
          {text.category && <span className={badge}>{text.category}</span>}
          {text.source && <span className={badge}>{text.source}</span>}
        </div>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight">{text.title}</h1>

        <div className="mt-4">
          {audioUrl ? (
            <audio controls autoPlay src={audioUrl} className="w-full" />
          ) : (
            <button onClick={loadAudio} disabled={audioLoading} className={buttonGhost}>
              {audioLoading ? "Preparando audio…" : "▶ Escuchar"}
            </button>
          )}
        </div>
        {error && <p className={`${errorBox} mt-3`}>{error}</p>}

        <p className="mt-6 text-sm text-stone-500">
          Tocá una palabra que no entiendas. Para una frase, seleccionala con el mouse.
        </p>
        <div onMouseUp={onMouseUp} className="mt-3 space-y-5 font-serif text-xl leading-9">
          {paragraphs.map((sentences, p) => (
            <p key={p}>
              {sentences.map(({ sentence, tokens }, s) => (
                <span key={s} data-sentence={sentence}>
                  {tokens.map((token, t) => {
                    if (!token.isWord) return token.text;
                    const lower = token.text.toLowerCase();
                    const tone = marked.has(lower)
                      ? "bg-amber-100 decoration-amber-400 underline decoration-2 underline-offset-4"
                      : reinforced.has(lower)
                        ? "underline decoration-indigo-300 decoration-dotted decoration-2 underline-offset-4"
                        : "";
                    return (
                      <span
                        key={t}
                        role="button"
                        tabIndex={0}
                        onClick={() => !window.getSelection()?.toString().trim() && explain(token.text, sentence)}
                        onKeyDown={(e) => e.key === "Enter" && explain(token.text, sentence)}
                        className={`cursor-pointer rounded px-0.5 hover:bg-indigo-100 ${tone} ${
                          pending === token.text ? "animate-pulse bg-indigo-100" : ""
                        }`}
                      >
                        {token.text}
                      </span>
                    );
                  })}
                </span>
              ))}
            </p>
          ))}
        </div>

        {reinforced.size > 0 && (
          <p className="mt-6 text-sm text-stone-500">
            Las palabras con subrayado punteado son palabras que marcaste antes y este texto repasa.
          </p>
        )}
        {text.sourceUrl && (
          <p className="mt-2 text-sm text-stone-500">
            Basado en{" "}
            <a href={text.sourceUrl} target="_blank" rel="noreferrer" className="text-indigo-700 hover:underline">
              este artículo
            </a>
            .
          </p>
        )}
      </article>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        {selection && !pending && (
          <button onClick={() => explain(selection.phrase, selection.sentence)} className={`${buttonGhost} w-full`}>
            Explicar “{selection.phrase}”
          </button>
        )}

        <div className={card}>
          {pending ? (
            <p className="text-sm text-stone-600">
              Buscando <strong>{pending}</strong> en este contexto…
            </p>
          ) : current ? (
            <div className="space-y-3">
              <div>
                <p className="text-lg font-semibold">{current.word}</p>
                <p className="text-indigo-700">{current.translation}</p>
              </div>
              <p className="text-sm text-stone-700">{current.meaning}</p>
              {current.example && (
                <p className="border-l-2 border-stone-200 pl-3 text-sm italic text-stone-600">{current.example}</p>
              )}
              {"seenBefore" in current && current.seenBefore && (
                <p className="text-xs font-medium text-amber-700">Ya habías marcado esta palabra antes.</p>
              )}
              {consulted.length > 0 && (
                <p className="text-xs text-stone-400">El agente consultó {consulted.join(" y ")}.</p>
              )}
              <p className="text-xs text-stone-400">Guardada en tus palabras.</p>
            </div>
          ) : (
            <p className="text-sm text-stone-500">Acá vas a ver la explicación de la palabra que marques.</p>
          )}
          {explainError && <p className={`${errorBox} mt-3`}>{explainError}</p>}
        </div>

        {text.words.length > 0 && (
          <div className={card}>
            <h2 className="text-sm font-medium">Marcadas en este texto</h2>
            <ul className="mt-2 space-y-1">
              {text.words.map((word) => (
                <li key={word.id}>
                  <button onClick={() => setCurrent(word)} className="text-left text-sm hover:text-indigo-700">
                    <strong>{word.word}</strong> <span className="text-stone-500">· {word.translation}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
