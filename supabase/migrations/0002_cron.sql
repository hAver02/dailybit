-- Reloj de producción: Supabase Cron llama a la app una vez por minuto.
-- NO está aplicado todavía: hace falta la URL pública de la app.
-- Reemplazar <APP_URL> y <CRON_SECRET>, ejecutar en el SQL Editor de Supabase
-- y apagar LOCAL_SCHEDULER en el hosting.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'daily-bit-tick',
  '* * * * *',
  $$
  select net.http_post(
    url := '<APP_URL>/api/cron/tick',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>')
  );
  $$
);
