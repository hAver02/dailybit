import { withUser } from "@/server/http";
import { openText } from "@/server/texts/texts.service";

export const GET = withUser<{ params: Promise<{ id: string }> }>(async (userId, _request, { params }) => {
  const { id } = await params;
  return { text: await openText(userId, id) };
});
