import { db } from "@/lib/supabase/admin";
import { ai } from "@/server/ai";
import { unwrap } from "@/server/http";

/**
 * Memoria del usuario (RAG): guarda las palabras que no entiende junto con su
 * contexto, y las recupera por significado cuando hacen falta.
 */

export interface RememberedWord {
  id: string;
  word: string;
  sentence: string;
  meaning: string;
  translation: string;
  reinforced_count: number;
  created_at: string;
  similarity: number;
}

/** Una palabra deja de reforzarse después de aparecer esta cantidad de veces en textos nuevos. */
const MAX_REINFORCEMENTS = 3;

export const toVector = (embedding: number[]) => JSON.stringify(embedding);

export async function embed(text: string): Promise<number[]> {
  const [embedding] = await ai.embed([text]);
  return embedding;
}

/** Palabras guardadas más cercanas en significado a un vector (un tema, otra palabra, etc.). */
export async function similarWords(
  userId: string,
  queryEmbedding: number[],
  count = 8,
): Promise<RememberedWord[]> {
  return unwrap(
    await db().rpc("match_user_words", {
      query_embedding: toVector(queryEmbedding),
      p_user: userId,
      match_count: count,
    }),
  );
}

/** Palabras a reforzar en un texto nuevo: las más relacionadas con el tema que aún no se repasaron lo suficiente. */
export async function wordsToReinforce(
  userId: string,
  topicEmbedding: number[],
  count = 4,
): Promise<RememberedWord[]> {
  const candidates = await similarWords(userId, topicEmbedding, 12);
  const pending = candidates.filter((w) => w.reinforced_count < MAX_REINFORCEMENTS);
  const unique = new Map<string, RememberedWord>();
  for (const word of pending) {
    const key = word.word.toLowerCase();
    if (!unique.has(key)) unique.set(key, word);
  }
  return [...unique.values()].slice(0, count);
}

export async function markReinforced(wordIds: string[]) {
  for (const id of wordIds) {
    const row = unwrap(
      await db().from("user_words").select("reinforced_count").eq("id", id).single(),
    );
    await db()
      .from("user_words")
      .update({ reinforced_count: row.reinforced_count + 1 })
      .eq("id", id);
  }
}

/** Veces anteriores en que el usuario marcó exactamente esta palabra. */
export async function previousMarks(userId: string, word: string) {
  return unwrap(
    await db()
      .from("user_words")
      .select("word, sentence, meaning, translation, created_at")
      .eq("user_id", userId)
      .ilike("word", word)
      .order("created_at", { ascending: false })
      .limit(3),
  );
}

export async function saveWord(input: {
  userId: string;
  textId: string;
  word: string;
  sentence: string;
  meaning: string;
  translation: string;
  example: string;
}) {
  // El embedding incluye la oración: la misma palabra en otro contexto es otro recuerdo.
  const embedding = await embed(`${input.word} — ${input.sentence}`);
  return unwrap(
    await db()
      .from("user_words")
      .upsert(
        {
          user_id: input.userId,
          text_id: input.textId,
          word: input.word,
          sentence: input.sentence,
          meaning: input.meaning,
          translation: input.translation,
          example: input.example,
          embedding: toVector(embedding),
        },
        { onConflict: "user_id,text_id,word" },
      )
      .select("id, word, sentence, meaning, translation, example, text_id, created_at")
      .single(),
  );
}

export async function listWords(userId: string) {
  return unwrap(
    await db()
      .from("user_words")
      .select(
        "id, word, sentence, meaning, translation, example, reinforced_count, created_at, text_id, texts(title)",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
  );
}

export async function wordsForText(userId: string, textId: string) {
  return unwrap(
    await db()
      .from("user_words")
      .select("id, word, sentence, meaning, translation, example")
      .eq("user_id", userId)
      .eq("text_id", textId),
  );
}

export async function deleteWord(userId: string, wordId: string) {
  unwrap(await db().from("user_words").delete().eq("user_id", userId).eq("id", wordId));
}
