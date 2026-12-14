import { withUser } from "@/server/http";
import { deleteWord } from "@/server/memory/memory.service";

export const DELETE = withUser<{ params: Promise<{ id: string }> }>(async (userId, _request, { params }) => {
  const { id } = await params;
  await deleteWord(userId, id);
  return { ok: true };
});
