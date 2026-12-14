import { withUser } from "@/server/http";
import {
  getCatalogs,
  getPreferences,
  preferencesSchema,
  savePreferences,
} from "@/server/preferences/preferences.service";

export const GET = withUser(async (userId) => {
  const [preferences, catalogs] = await Promise.all([getPreferences(userId), getCatalogs()]);
  return { preferences, ...catalogs };
});

export const PUT = withUser(async (userId, request) => {
  const input = preferencesSchema.parse(await request.json());
  return { preferences: await savePreferences(userId, input) };
});
