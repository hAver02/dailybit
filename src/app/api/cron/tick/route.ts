import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse } from "@/server/http";
import { tick } from "@/server/schedules/schedules.service";

/** Lo llama el reloj (Supabase Cron o el reloj local) una vez por minuto. */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json(await tick());
  } catch (error) {
    return errorResponse(error);
  }
}
