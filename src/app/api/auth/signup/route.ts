import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/supabase/admin";
import { AppError, errorResponse } from "@/server/http";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(72),
});

/** Crea la cuenta ya confirmada (el MVP no verifica el email). */
export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) throw new AppError("Ingresá un email válido y una contraseña de 6 caracteres o más.");
    const { error } = await db().auth.admin.createUser({ ...parsed.data, email_confirm: true });
    if (error) {
      const taken = error.message.toLowerCase().includes("already");
      throw new AppError(taken ? "Ya existe una cuenta con ese email." : "No se pudo crear la cuenta.");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
