/** Llama a la API de la app y lanza un Error con el mensaje del servidor si falla. */
export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const response = await fetch(path, {
    method: init?.method ?? "GET",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Algo salió mal");
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Algo salió mal");
