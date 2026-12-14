import { withUser } from "@/server/http";
import { createSchedule, listSchedules, scheduleSchema } from "@/server/schedules/schedules.service";

export const GET = withUser(async (userId) => ({ schedules: await listSchedules(userId) }));

export const POST = withUser(async (userId, request) => {
  const input = scheduleSchema.parse(await request.json());
  return { schedule: await createSchedule(userId, input) };
});
