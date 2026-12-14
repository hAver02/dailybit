import { z } from "zod";
import { withUser } from "@/server/http";
import { generateForUser } from "@/server/texts/texts.service";

const schema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  topic: z.string().trim().max(120).optional(),
});

export const POST = withUser(async (userId, request) => {
  const input = schema.parse(await request.json());
  return generateForUser(userId, { ...input, origin: "generated" });
});
