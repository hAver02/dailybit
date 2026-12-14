"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { button, buttonGhost, card, chip, errorBox, input } from "@/components/ui";
import { api, messageOf } from "@/lib/api";

interface Category {
  id: string;
  name: string;
}

interface Schedule {
  id: string;
  days: number[];
  time: string;
  categoryId: string | null;
  active: boolean;
  nextRunAt: string;
  lastRunAt: string | null;
}

// Orden de lunes a domingo; el valor es el día en formato cron (0 = domingo).
const DAYS = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mié" },
  { value: 4, label: "Jue" },
  { value: 5, label: "Vie" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" },
];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function SchedulesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [time, setTime] = useState("08:00");
  const [categoryId, setCategoryId] = useState("");
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [lastText, setLastText] = useState<{ id: string; title: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ categories: Category[] }>("/api/preferences")
      .then((data) => setCategories(data.categories))
      .catch(() => {});
    api<{ schedules: Schedule[] }>("/api/schedules")
      .then((data) => setSchedules(data.schedules))
      .catch((e) => setError(messageOf(e)));
  }, []);

  async function run<T>(action: () => Promise<T>) {
    setError("");
    try {
      return await action();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    await run(async () => {
      const data = await api<{ schedule: Schedule }>("/api/schedules", {
        method: "POST",
        body: {
          days,
          time,
          categoryId: categoryId || null,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      });
      setSchedules((list) => [...(list ?? []), data.schedule]);
    });
    setSaving(false);
  }

  const toggleActive = (schedule: Schedule) =>
    run(async () => {
      const data = await api<{ schedule: Schedule }>(`/api/schedules/${schedule.id}`, {
        method: "PATCH",
        body: { active: !schedule.active },
      });
      setSchedules((list) => list?.map((s) => (s.id === schedule.id ? data.schedule : s)) ?? null);
    });

  const remove = (id: string) =>
    run(async () => {
      await api(`/api/schedules/${id}`, { method: "DELETE" });
      setSchedules((list) => list?.filter((s) => s.id !== id) ?? null);
    });

  async function runNow(id: string) {
    setRunning(id);
    setLastText(null);
    await run(async () => setLastText(await api<{ id: string; title: string }>(`/api/schedules/${id}/run`, { method: "POST" })));
    setRunning(null);
  }

  const describe = (schedule: Schedule) => {
    const labels = DAYS.filter((d) => schedule.days.includes(d.value)).map((d) => d.label);
    const category = categories.find((c) => c.id === schedule.categoryId)?.name ?? "Cualquiera de mis temas";
    return `${labels.length === 7 ? "Todos los días" : labels.join(", ")} · ${schedule.time} · ${category}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Programaciones</h1>
        <p className="text-stone-600">Elegí cuándo querés recibir un texto nuevo en tu biblioteca.</p>
      </div>

      <form onSubmit={create} className={`${card} space-y-4`}>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((day) => (
            <button
              type="button"
              key={day.value}
              onClick={() =>
                setDays((list) => (list.includes(day.value) ? list.filter((d) => d !== day.value) : [...list, day.value]))
              }
              className={chip(days.includes(day.value))}
            >
              {day.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={`${input} sm:w-36`}
            aria-label="Hora"
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={input}
            aria-label="Categoría"
          >
            <option value="">Cualquiera de mis temas</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" disabled={saving || days.length === 0} className={`${button} shrink-0`}>
            {saving ? "Creando…" : "Crear programación"}
          </button>
        </div>
      </form>

      {error && <p className={errorBox}>{error}</p>}
      {lastText && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Listo: “{lastText.title}” ya está en tu biblioteca.{" "}
          <Link href={`/texts/${lastText.id}`} className="font-medium underline">
            Leer
          </Link>
        </p>
      )}

      {schedules === null && !error && <p className="text-sm text-stone-500">Cargando…</p>}
      {schedules?.length === 0 && (
        <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
          Todavía no tenés programaciones.
        </p>
      )}

      <ul className="space-y-3">
        {schedules?.map((schedule) => (
          <li key={schedule.id} className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div className={schedule.active ? "" : "opacity-50"}>
              <p className="font-medium">{describe(schedule)}</p>
              <p className="text-sm text-stone-500">
                {schedule.active ? `Próximo texto: ${formatDate(schedule.nextRunAt)}` : "En pausa"}
                {schedule.lastRunAt && ` · Último: ${formatDate(schedule.lastRunAt)}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => runNow(schedule.id)} disabled={running !== null} className={buttonGhost}>
                {running === schedule.id ? "Generando…" : "Ejecutar ahora"}
              </button>
              <button onClick={() => toggleActive(schedule)} className={buttonGhost}>
                {schedule.active ? "Pausar" : "Reanudar"}
              </button>
              <button onClick={() => remove(schedule.id)} className={`${buttonGhost} text-red-600`}>
                Eliminar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
