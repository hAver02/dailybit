import { z } from "zod";
import { db } from "@/lib/supabase/admin";
import { ai, type AgentTool } from "@/server/ai";
import { AppError, unwrap } from "@/server/http";
import { embed, previousMarks, saveWord, similarWords } from "@/server/memory/memory.service";
import { getProfile } from "@/server/preferences/preferences.service";

export const explainSchema = z.object({
  textId: z.string().uuid(),
  word: z.string().trim().min(1).max(60),
  sentence: z.string().trim().min(1).max(600),
});

interface Explanation {
  meaning?: string;
  translation?: string;
  example?: string;
  seen_before?: boolean;
}

/**
 * Agente de palabras: explica una palabra o frase según la oración donde aparece.
 * Decide por su cuenta si consulta el diccionario y la memoria del usuario,
 * y al terminar guarda la palabra en esa memoria.
 */
export async function explainWord(userId: string, input: z.infer<typeof explainSchema>) {
  const [profile, text] = await Promise.all([
    getProfile(userId),
    db().from("texts").select("id").eq("id", input.textId).maybeSingle().then(unwrap),
  ]);
  if (!text) throw new AppError("El texto no existe", 404);

  const tools: AgentTool[] = [
    {
      name: "lookup_dictionary",
      description:
        "Looks up an English word in a dictionary and returns its possible senses. Use the base form (e.g. 'run', not 'running').",
      parameters: {
        type: "object",
        properties: { word: { type: "string" } },
        required: ["word"],
      },
      execute: ({ word }) => lookupDictionary(String(word)),
    },
    {
      name: "search_student_memory",
      description:
        "Searches the words this student marked as not understood before: exact earlier marks of the word, and related words they also struggled with.",
      parameters: {
        type: "object",
        properties: { word: { type: "string" } },
        required: ["word"],
      },
      execute: async ({ word }) => {
        const [exact, related] = await Promise.all([
          previousMarks(userId, String(word)),
          embed(`${word} — ${input.sentence}`).then((vector) => similarWords(userId, vector, 4)),
        ]);
        return {
          marked_before: exact,
          related_words: related
            .filter((w) => w.similarity > 0.45 && w.word.toLowerCase() !== String(word).toLowerCase())
            .map((w) => ({ word: w.word, translation: w.translation, sentence: w.sentence })),
        };
      },
    },
  ];

  const { result, steps } = await ai.runAgent<Explanation>({
    system: [
      `You are an English tutor for a Spanish-speaking student at CEFR level ${profile.level}.`,
      "The student marked a word or phrase they did not understand while reading. Explain what it means IN THAT SENTENCE, not every possible meaning.",
      "Use lookup_dictionary to check the senses of the word and pick the one that fits the sentence. Use search_student_memory to see whether the student met this word before or struggles with related words; if so, connect your explanation to that.",
      "When you are done, reply with a JSON object:",
      '{"meaning": "explicación breve en español de lo que significa en esta oración", "translation": "traducción al español (1-4 palabras)", "example": "a new English sentence at the student\'s level using the word with the same meaning", "seen_before": boolean}',
    ].join("\n"),
    user: `Word or phrase: "${input.word}"\nSentence: "${input.sentence}"`,
    tools,
  });

  if (!result.meaning || !result.translation) {
    throw new AppError("El agente no pudo explicar la palabra. Probá de nuevo.", 502);
  }

  const saved = await saveWord({
    userId,
    textId: input.textId,
    word: input.word,
    sentence: input.sentence,
    meaning: result.meaning,
    translation: result.translation,
    example: result.example ?? "",
  });

  return { ...saved, seenBefore: Boolean(result.seen_before), steps };
}

async function lookupDictionary(word: string) {
  const response = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`,
    { signal: AbortSignal.timeout(6000) },
  );
  if (!response.ok) return { found: false };
  const entries = (await response.json()) as {
    meanings?: { partOfSpeech: string; definitions: { definition: string }[] }[];
  }[];
  const senses = entries
    .flatMap((entry) => entry.meanings ?? [])
    .flatMap((meaning) =>
      meaning.definitions.slice(0, 3).map((d) => ({
        part_of_speech: meaning.partOfSpeech,
        definition: d.definition,
      })),
    )
    .slice(0, 8);
  return { found: senses.length > 0, senses };
}
