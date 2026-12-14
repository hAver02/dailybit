import { withUser } from "@/server/http";
import { listWords } from "@/server/memory/memory.service";
import { explainSchema, explainWord } from "@/server/word-agent/word-agent.service";

export const GET = withUser(async (userId) => ({ words: await listWords(userId) }));

export const POST = withUser(async (userId, request) => {
  const input = explainSchema.parse(await request.json());
  return { word: await explainWord(userId, input) };
});
