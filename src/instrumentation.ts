/**
 * Reloj local para desarrollo: llama al endpoint de programaciones una vez por minuto.
 * En producción esto lo hace Supabase Cron (ver supabase/migrations/0002_cron.sql)
 * y esta variable queda apagada.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.LOCAL_SCHEDULER !== "true") return;

  const state = globalThis as { __dailyBitScheduler?: boolean };
  if (state.__dailyBitScheduler) return;
  state.__dailyBitScheduler = true;

  const port = process.env.PORT ?? "3000";
  setInterval(() => {
    fetch(`http://localhost:${port}/api/cron/tick`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
    }).catch(() => {
      // El servidor todavía no levantó o se está reiniciando: se reintenta en el próximo minuto.
    });
  }, 60_000);
}
