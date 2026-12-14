import { withUser } from "@/server/http";
import { listTexts } from "@/server/texts/texts.service";

export const GET = withUser(async (userId, request) => {
  const params = new URL(request.url).searchParams;
  const texts = await listTexts(userId, {
    q: params.get("q") ?? undefined,
    scope: params.get("scope") === "community" ? "community" : "mine",
    categoryId: params.get("categoryId") ?? undefined,
    level: params.get("level") ?? undefined,
  });
  return { texts };
});
