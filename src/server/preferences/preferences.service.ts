import { z } from "zod";
import { db } from "@/lib/supabase/admin";
import { unwrap } from "@/server/http";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type Level = (typeof LEVELS)[number];

export interface Profile {
  id: string;
  level: Level;
  timezone: string;
  onboarded: boolean;
}

export interface CatalogItem {
  id: string;
  slug: string;
  name: string;
  description?: string;
}

export const preferencesSchema = z.object({
  level: z.enum(LEVELS),
  timezone: z.string().min(1).max(64).optional(),
  categoryIds: z.array(z.string().uuid()).min(1),
});

/** Devuelve el perfil; lo crea la primera vez que el usuario entra. */
export async function getProfile(userId: string): Promise<Profile> {
  const existing = unwrap(
    await db().from("profiles").select("id, level, timezone, onboarded").eq("id", userId).maybeSingle(),
  );
  if (existing) return existing;
  return unwrap(
    await db()
      .from("profiles")
      .upsert({ id: userId })
      .select("id, level, timezone, onboarded")
      .single(),
  );
}

/** Categorías y fuentes disponibles. Agregar una es agregar una fila en la tabla. */
export async function getCatalogs(): Promise<{ categories: CatalogItem[]; sources: CatalogItem[] }> {
  const [categories, sources] = await Promise.all([
    db().from("categories").select("id, slug, name").eq("active", true).order("name"),
    db().from("sources").select("id, slug, name, description").eq("active", true).order("name"),
  ]);
  return { categories: unwrap(categories), sources: unwrap(sources) };
}

export async function getPreferences(userId: string) {
  const profile = await getProfile(userId);
  const categories = await db().from("user_categories").select("category_id").eq("user_id", userId);
  return {
    ...profile,
    categoryIds: unwrap<{ category_id: string }[]>(categories).map((row) => row.category_id),
  };
}

export async function savePreferences(userId: string, input: z.infer<typeof preferencesSchema>) {
  await getProfile(userId);
  unwrap(
    await db()
      .from("profiles")
      .update({
        level: input.level,
        onboarded: true,
        ...(input.timezone ? { timezone: input.timezone } : {}),
      })
      .eq("id", userId),
  );
  unwrap(await db().from("user_categories").delete().eq("user_id", userId));
  unwrap(
    await db()
      .from("user_categories")
      .insert(input.categoryIds.map((category_id) => ({ user_id: userId, category_id }))),
  );
  return getPreferences(userId);
}
