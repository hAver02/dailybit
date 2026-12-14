import { withUser } from "@/server/http";
import { getAudio } from "@/server/texts/texts.service";

export const GET = withUser<{ params: Promise<{ id: string }> }>(async (userId, _request, { params }) => {
  const { id } = await params;
  const audio = await getAudio(userId, id);
  return new Response(new Uint8Array(audio), {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=3600" },
  });
});
