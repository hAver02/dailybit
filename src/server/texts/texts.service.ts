import { db } from "@/lib/supabase/admin";
import { ai } from "@/server/ai";
import { AppError, unwrap } from "@/server/http";
import { embed, markReinforced, toVector, wordsForText, wordsToReinforce } from "@/server/memory/memory.service";
import { getCatalogs, getPreferences, type Level } from "@/server/preferences/preferences.service";
import { DEFAULT_SOURCE, getSource, type SourceMaterial } from "@/server/sources";

export type TextOrigin = "generated" | "scheduled" | "reused" | "library";
export type Scope = "mine" | "community";

export interface TextListItem {
  id: string;
  title: string;
  excerpt: string;
  level: string;
  categoryId: string | null;
  sourceId: string | null;
  createdAt: string;
  mine: boolean;
  similarity?: number;
}

const LEVEL_GUIDE: Record<Level, string> = {
  A1: "80-100 words. Very short, simple sentences in the present tense. Only the most common words.",
  A2: "100-130 words. Simple sentences, present and past simple. Everyday vocabulary.",
  B1: "130-170 words. Connected sentences with common linking words. Some less frequent vocabulary.",
  B2: "170-220 words. Varied sentence structures, some idiomatic expressions.",
  C1: "220-280 words. Complex structures, nuanced and precise vocabulary.",
};

const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
const excerpt = (content: string) => (content.length > 180 ? `${content.slice(0, 180).trim()}…` : content);

/**
 * Entrega un texto al usuario. Flujo RAG:
 * 1. Recupera de la memoria las palabras que el usuario no entiende y que se relacionan con el tema.
 * 2. Si no hay nada que reforzar y se permite, reutiliza un texto de la comunidad.
 * 3. Si no, pide material a una fuente y genera un texto nuevo que incluye esas palabras.
 */
export async function generateForUser(
  userId: string,
  options: { categoryId?: string | null; topic?: string; origin: TextOrigin; allowReuse?: boolean },
) {
  const [prefs, catalogs] = await Promise.all([getPreferences(userId), getCatalogs()]);
  const topic = options.topic?.trim() || undefined;

  const preferred = catalogs.categories.filter((c) => prefs.categoryIds.includes(c.id));
  const category = options.categoryId
    ? catalogs.categories.find((c) => c.id === options.categoryId)
    : pick(preferred.length ? preferred : catalogs.categories);
  if (!category) throw new AppError("La categoría no existe");

  // La fuente no la elige el usuario: se alterna entre las que estén activas.
  let sourceRow = pick(catalogs.sources);

  // 1. Recuperación: palabras de la memoria relacionadas con el tema.
  const categoryLabel = category.slug.replace("-", " ");
  const topicEmbedding = await embed(topic ? `${categoryLabel}: ${topic}` : categoryLabel);
  const reinforce = await wordsToReinforce(userId, topicEmbedding);

  // 2. Reutilización: si no hay nada que personalizar, sirve un texto ya escrito.
  if (options.allowReuse && !topic && reinforce.length === 0) {
    const [existing] = unwrap(
      await db().rpc("match_texts", {
        query_embedding: toVector(topicEmbedding),
        p_user: userId,
        p_level: prefs.level,
        p_category: category.id,
        p_scope: "community",
        match_count: 1,
      }),
    ) as { id: string; title: string }[];
    if (existing) {
      await linkToUser(userId, existing.id, "reused");
      return { id: existing.id, title: existing.title, reused: true, reinforcedWords: [], source: null };
    }
  }

  // 3. Generación a partir de una fuente.
  let material: SourceMaterial;
  try {
    material = await getSource(sourceRow.slug).fetch({ category: category.slug, topic });
  } catch (error) {
    console.warn(`La fuente "${sourceRow.slug}" falló; se usa la fuente por defecto.`, error);
    material = await DEFAULT_SOURCE.fetch({ category: category.slug, topic });
    sourceRow = catalogs.sources.find((s) => s.slug === DEFAULT_SOURCE.slug) ?? sourceRow;
  }

  const draft = await ai.json<{ title?: string; content?: string }>({
    system: [
      "You write short reading texts for Spanish-speaking students learning English.",
      `The student's CEFR level is ${prefs.level}. ${LEVEL_GUIDE[prefs.level]}`,
      "Write in English only. Plain prose in 2-4 paragraphs separated by a blank line. No markdown, no lists, no word glossary.",
      'Reply with a JSON object: {"title": string, "content": string}.',
    ].join("\n"),
    user: [
      `Category: ${categoryLabel}`,
      `Topic: ${material.topic}`,
      material.material
        ? `Base the text on these facts, rewritten in your own words at the student's level:\n"""${material.material}"""`
        : "",
      reinforce.length
        ? `The student did not understand these words before. Use each one naturally so they see it again in a clear context:\n${reinforce
            .map((w) => `- "${w.word}" (earlier seen in: "${w.sentence}")`)
            .join("\n")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
  });
  if (!draft.title || !draft.content) throw new AppError("La IA no devolvió un texto válido. Probá de nuevo.", 502);

  const embedding = await embed(`${draft.title}\n${draft.content}`);
  const included = reinforce.filter((w) => draft.content!.toLowerCase().includes(w.word.toLowerCase()));

  const text = unwrap(
    await db()
      .from("texts")
      .insert({
        title: draft.title,
        content: draft.content,
        level: prefs.level,
        category_id: category.id,
        source_id: sourceRow.id,
        source_url: material.url ?? null,
        created_by: userId,
        target_words: included.map((w) => w.word),
        embedding: toVector(embedding),
      })
      .select("id, title")
      .single(),
  );
  await linkToUser(userId, text.id, options.origin);
  await markReinforced(included.map((w) => w.id));

  return {
    id: text.id as string,
    title: text.title as string,
    reused: false,
    reinforcedWords: included.map((w) => w.word),
    source: sourceRow.name,
  };
}

async function linkToUser(userId: string, textId: string, origin: TextOrigin) {
  unwrap(
    await db()
      .from("user_texts")
      .upsert(
        { user_id: userId, text_id: textId, origin },
        { onConflict: "user_id,text_id", ignoreDuplicates: true },
      ),
  );
}

/** Biblioteca: con búsqueda usa similitud semántica; sin búsqueda, los más recientes. */
export async function listTexts(
  userId: string,
  filters: { q?: string; scope: Scope; categoryId?: string; level?: string },
): Promise<TextListItem[]> {
  const q = filters.q?.trim();

  if (q) {
    const rows = unwrap(
      await db().rpc("match_texts", {
        query_embedding: toVector(await embed(q)),
        p_user: userId,
        p_level: filters.level || null,
        p_category: filters.categoryId || null,
        p_scope: filters.scope,
        match_count: 20,
      }),
    ) as Record<string, unknown>[];
    return rows.map((row) => ({ ...toItem(row, Boolean(row.mine)), similarity: row.similarity as number }));
  }

  const mineRows = unwrap(
    await db()
      .from("user_texts")
      .select("text_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200),
  ) as { text_id: string }[];
  const mineIds = mineRows.map((row) => row.text_id);

  let query = db()
    .from("texts")
    .select("id, title, content, level, category_id, source_id, created_at")
    .order("created_at", { ascending: false })
    .limit(60);
  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.level) query = query.eq("level", filters.level);

  if (filters.scope === "mine") {
    if (mineIds.length === 0) return [];
    const rows = unwrap(await query.in("id", mineIds)) as Record<string, unknown>[];
    // Se respeta el orden en que el usuario los recibió.
    return rows
      .sort((a, b) => mineIds.indexOf(a.id as string) - mineIds.indexOf(b.id as string))
      .map((row) => toItem(row, true));
  }

  const rows = unwrap(await query.eq("is_public", true)) as Record<string, unknown>[];
  return rows.filter((row) => !mineIds.includes(row.id as string)).map((row) => toItem(row, false));
}

function toItem(row: Record<string, unknown>, mine: boolean): TextListItem {
  return {
    id: row.id as string,
    title: row.title as string,
    excerpt: excerpt(row.content as string),
    level: row.level as string,
    categoryId: (row.category_id as string) ?? null,
    sourceId: (row.source_id as string) ?? null,
    createdAt: row.created_at as string,
    mine,
  };
}

async function loadAccessibleText(userId: string, textId: string) {
  const text = unwrap(
    await db()
      .from("texts")
      .select(
        "id, title, content, level, is_public, source_url, target_words, audio_path, created_at, categories(name), sources(name)",
      )
      .eq("id", textId)
      .maybeSingle(),
  );
  if (!text) throw new AppError("El texto no existe", 404);
  if (!text.is_public) {
    const link = unwrap(
      await db().from("user_texts").select("text_id").eq("user_id", userId).eq("text_id", textId).maybeSingle(),
    );
    if (!link) throw new AppError("El texto no existe", 404);
  }
  return text;
}

/** Abre un texto para leer. Si era de la comunidad, queda guardado en la biblioteca del usuario. */
export async function openText(userId: string, textId: string) {
  const text = await loadAccessibleText(userId, textId);
  await linkToUser(userId, textId, "library");
  const words = await wordsForText(userId, textId);
  const named = (value: unknown) =>
    ((Array.isArray(value) ? value[0] : value) as { name?: string } | null)?.name ?? null;
  return {
    id: text.id as string,
    title: text.title as string,
    content: text.content as string,
    level: text.level as string,
    category: named(text.categories),
    source: named(text.sources),
    sourceUrl: text.source_url as string | null,
    targetWords: text.target_words as string[],
    createdAt: text.created_at as string,
    words,
  };
}

/** Audio del texto: se genera la primera vez y después se sirve desde Storage. */
export async function getAudio(userId: string, textId: string): Promise<Buffer> {
  const text = await loadAccessibleText(userId, textId);
  const bucket = db().storage.from("audio");

  if (text.audio_path) {
    const { data } = await bucket.download(text.audio_path);
    if (data) return Buffer.from(await data.arrayBuffer());
  }

  const audio = await ai.speech(`${text.title}.\n\n${text.content}`);
  const path = `${textId}.mp3`;
  const { error } = await bucket.upload(path, audio, { contentType: "audio/mpeg", upsert: true });
  if (!error) await db().from("texts").update({ audio_path: path }).eq("id", textId);
  return audio;
}
