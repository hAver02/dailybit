import { withUser } from "@/server/http";
import { runScheduleNow } from "@/server/schedules/schedules.service";

export const POST = withUser<{ params: Promise<{ id: string }> }>(async (userId, _request, { params }) => {
  const { id } = await params;
  return runScheduleNow(userId, id);
});
