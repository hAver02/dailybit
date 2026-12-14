import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ConfigError } from "@/lib/supabase/admin";
import { currentUserId } from "@/lib/supabase/server";

/** Error con un mensaje que se le puede mostrar al usuario. */
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ConfigError) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }
  console.error(error);
  return NextResponse.json(
    { error: "Algo falló en el servidor. Revisá la consola." },
    { status: 500 },
  );
}

/** Envuelve un endpoint: exige sesión y convierte errores en respuestas JSON. */
export function withUser<C>(
  handler: (userId: string, request: Request, context: C) => Promise<Response | object>,
) {
  return async (request: Request, context: C) => {
    try {
      const userId = await currentUserId();
      if (!userId) throw new AppError("No iniciaste sesión", 401);
      const result = await handler(userId, request, context);
      return result instanceof Response ? result : NextResponse.json(result);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Lanza si Supabase devolvió un error; si no, devuelve los datos. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- el cliente de Supabase no tiene tipos generados todavía
export function unwrap<T = any>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}
