import { z } from "zod";
import { withUser } from "@/server/http";
import { deleteSchedule, setScheduleActive } from "@/server/schedules/schedules.service";

type Context = { params: Promise<{ id: string }> };

export const PATCH = withUser<Context>(async (userId, request, { params }) => {
  const { id } = await params;
  const { active } = z.object({ active: z.boolean() }).parse(await request.json());
  return { schedule: await setScheduleActive(userId, id, active) };
});

export const DELETE = withUser<Context>(async (userId, _request, { params }) => {
  const { id } = await params;
  await deleteSchedule(userId, id);
  return { ok: true };
});
