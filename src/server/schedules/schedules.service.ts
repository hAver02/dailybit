import { CronExpressionParser } from "cron-parser";
import { z } from "zod";
import { db } from "@/lib/supabase/admin";
import { AppError, unwrap } from "@/server/http";
import { getProfile } from "@/server/preferences/preferences.service";
import { generateForUser } from "@/server/texts/texts.service";
import { jobQueue } from "./job-queue";

const MAX_SCHEDULES = 10;
const GENERATE_TEXT = "generate-text";

export const scheduleSchema = z.object({
  /** 0 = domingo … 6 = sábado */
  days: z.array(z.number().int().min(0).max(6)).min(1),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  categoryId: z.string().uuid().nullable(),
  timezone: z.string().min(1).max(64).optional(),
});

// La tarea que corre cuando toca una programación.
jobQueue.register(GENERATE_TEXT, async (payload) => {
  await generateForUser(payload.userId as string, {
    categoryId: (payload.categoryId as string | null) ?? null,
    origin: "scheduled",
    allowReuse: true,
  });
});

function nextRun(cron: string, timezone: string, from = new Date()): string {
  return CronExpressionParser.parse(cron, { tz: timezone, currentDate: from }).next().toDate().toISOString();
}

function present(row: Record<string, unknown>) {
  const [minute, hour, , , days] = (row.cron as string).split(" ");
  return {
    id: row.id as string,
    days: days.split(",").map(Number),
    time: `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`,
    timezone: row.timezone as string,
    categoryId: (row.category_id as string) ?? null,
    active: row.active as boolean,
    nextRunAt: row.next_run_at as string,
    lastRunAt: (row.last_run_at as string) ?? null,
  };
}

export async function listSchedules(userId: string) {
  const rows = unwrap(
    await db().from("schedules").select("*").eq("user_id", userId).order("created_at"),
  ) as Record<string, unknown>[];
  return rows.map(present);
}

export async function createSchedule(userId: string, input: z.infer<typeof scheduleSchema>) {
  const profile = await getProfile(userId);
  const existing = await listSchedules(userId);
  if (existing.length >= MAX_SCHEDULES) {
    throw new AppError(`Podés tener hasta ${MAX_SCHEDULES} programaciones.`);
  }

  const [hour, minute] = input.time.split(":").map(Number);
  const days = [...new Set(input.days)].sort();
  const cron = `${minute} ${hour} * * ${days.join(",")}`;
  const timezone = input.timezone ?? profile.timezone;

  let next: string;
  try {
    next = nextRun(cron, timezone);
  } catch {
    throw new AppError("La zona horaria no es válida");
  }

  const row = unwrap(
    await db()
      .from("schedules")
      .insert({ user_id: userId, cron, timezone, category_id: input.categoryId, next_run_at: next })
      .select("*")
      .single(),
  );
  return present(row);
}

export async function setScheduleActive(userId: string, id: string, active: boolean) {
  const current = unwrap(
    await db().from("schedules").select("*").eq("user_id", userId).eq("id", id).maybeSingle(),
  );
  if (!current) throw new AppError("La programación no existe", 404);
  const row = unwrap(
    await db()
      .from("schedules")
      .update({
        active,
        // Al reactivar se recalcula, para no ejecutar de golpe lo que quedó atrasado.
        ...(active ? { next_run_at: nextRun(current.cron, current.timezone) } : {}),
      })
      .eq("id", id)
      .select("*")
      .single(),
  );
  return present(row);
}

export async function deleteSchedule(userId: string, id: string) {
  unwrap(await db().from("schedules").delete().eq("user_id", userId).eq("id", id));
}

/** Ejecuta una programación ahora, sin esperar a su horario. */
export async function runScheduleNow(userId: string, id: string) {
  const row = unwrap(
    await db().from("schedules").select("*").eq("user_id", userId).eq("id", id).maybeSingle(),
  );
  if (!row) throw new AppError("La programación no existe", 404);
  const result = await generateForUser(userId, {
    categoryId: row.category_id,
    origin: "scheduled",
    allowReuse: true,
  });
  await db().from("schedules").update({ last_run_at: new Date().toISOString() }).eq("id", id);
  return result;
}

/**
 * Se llama una vez por minuto. Busca las programaciones vencidas, les calcula
 * la próxima ejecución y encola la generación del texto.
 */
export async function tick() {
  const now = new Date();
  const due = unwrap(
    await db()
      .from("schedules")
      .select("*")
      .eq("active", true)
      .lte("next_run_at", now.toISOString())
      .limit(50),
  ) as Record<string, unknown>[];

  let enqueued = 0;
  for (const schedule of due) {
    // El filtro por `next_run_at` evita ejecutar dos veces si dos ticks se pisan.
    const claimed = unwrap(
      await db()
        .from("schedules")
        .update({
          next_run_at: nextRun(schedule.cron as string, schedule.timezone as string, now),
          last_run_at: now.toISOString(),
        })
        .eq("id", schedule.id)
        .eq("next_run_at", schedule.next_run_at)
        .select("id"),
    ) as unknown[];
    if (claimed.length === 0) continue;

    await jobQueue.enqueue({
      name: GENERATE_TEXT,
      payload: { userId: schedule.user_id, categoryId: schedule.category_id, scheduleId: schedule.id },
    });
    enqueued++;
  }
  return { due: due.length, enqueued };
}
