/**
 * Prueba de punta a punta de los módulos del servidor, sin pasar por el navegador.
 * Uso: npx tsx --env-file=.env.local scripts/smoke.ts
 * Usa el primer usuario registrado y deja en su cuenta los textos y palabras que crea.
 */
import { db } from "@/lib/supabase/admin";
import { listWords } from "@/server/memory/memory.service";
import { createSchedule, deleteSchedule, runScheduleNow, tick } from "@/server/schedules/schedules.service";
import { generateForUser, getAudio, listTexts, openText } from "@/server/texts/texts.service";
import { explainWord } from "@/server/word-agent/word-agent.service";

const step = async <T>(name: string, run: () => Promise<T>): Promise<T> => {
  const started = Date.now();
  try {
    const result = await run();
    console.log(`OK   ${name} (${Date.now() - started} ms)`);
    return result;
  } catch (error) {
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : error}`);
    throw error;
  }
};

async function main() {
  const { data } = await db().from("profiles").select("id, level").limit(1).single();
  if (!data) throw new Error("No hay usuarios: creá una cuenta primero.");
  const userId = data.id as string;
  console.log(`Usuario nivel ${data.level}\n`);

  const first = await step("Generar texto (fuente al azar)", () =>
    generateForUser(userId, { topic: "remote work", origin: "generated" }),
  );
  console.log(`     "${first.title}" · fuente: ${first.source}`);

  const text = await step("Abrir texto", () => openText(userId, first.id));
  const sentence = text.content.split(/(?<=[.!?])\s+/)[1] ?? text.content;
  const word = [...sentence.matchAll(/[A-Za-z]{6,}/g)].map((m) => m[0]).sort((a, b) => b.length - a.length)[0];

  const explained = await step(`Agente explica "${word}"`, () =>
    explainWord(userId, { textId: first.id, word, sentence }),
  );
  console.log(`     ${explained.translation} — ${explained.meaning}`);
  console.log(`     herramientas: ${explained.steps.map((s: { tool: string }) => s.tool).join(", ") || "ninguna"}`);

  const second = await step("Generar segundo texto (debería repasar la palabra)", () =>
    generateForUser(userId, { topic: "remote work", origin: "generated" }),
  );
  console.log(`     "${second.title}" · repasa: ${second.reinforcedWords.join(", ") || "nada"}`);

  const found = await step('Búsqueda semántica "trabajar desde casa"', () =>
    listTexts(userId, { q: "trabajar desde casa", scope: "mine" }),
  );
  console.log(found.map((t) => `     ${Math.round((t.similarity ?? 0) * 100)}% ${t.title}`).join("\n"));

  const audio = await step("Audio del texto", () => getAudio(userId, first.id));
  console.log(`     ${Math.round(audio.length / 1024)} KB`);

  const schedule = await step("Crear programación", () =>
    createSchedule(userId, { days: [1, 2, 3, 4, 5], time: "08:00", categoryId: null }),
  );
  console.log(`     próxima: ${schedule.nextRunAt}`);
  const scheduled = await step("Ejecutar programación ahora", () => runScheduleNow(userId, schedule.id));
  console.log(`     "${scheduled.title}" · reutilizado: ${scheduled.reused}`);
  console.log(`     tick: ${JSON.stringify(await step("Tick del reloj", tick))}`);
  await step("Eliminar programación", () => deleteSchedule(userId, schedule.id));

  const words = await step("Listar mis palabras", () => listWords(userId));
  console.log(`     ${words.length} palabra(s), repasos: ${words.map((w: { reinforced_count: number }) => w.reinforced_count).join(", ")}`);
}

main().then(
  () => process.exit(0),
  () => process.exit(1),
);
