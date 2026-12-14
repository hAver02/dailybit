"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { button, errorBox, input } from "@/components/ui";
import { api, messageOf } from "@/lib/api";
import { browserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "signup") {
        await api("/api/auth/signup", { method: "POST", body: { email, password } });
      }
      const { error: signInError } = await browserClient().auth.signInWithPassword({ email, password });
      if (signInError) throw new Error("Email o contraseña incorrectos.");
      router.replace("/");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="text-3xl font-semibold tracking-tight text-indigo-700">Daily Bit</h1>
      <p className="mt-2 text-stone-600">Aprendé inglés leyendo textos cortos hechos a tu medida.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${input} mt-1`}
          />
        </label>
        <label className="block text-sm font-medium">
          Contraseña
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${input} mt-1`}
          />
        </label>
        {error && <p className={errorBox}>{error}</p>}
        <button type="submit" disabled={loading} className={`${button} w-full`}>
          {loading ? "Un momento…" : mode === "login" ? "Entrar" : "Crear cuenta"}
        </button>
      </form>

      <button
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setError("");
        }}
        className="mt-4 text-sm text-indigo-700 hover:underline"
      >
        {mode === "login" ? "¿No tenés cuenta? Creá una" : "Ya tengo cuenta"}
      </button>
    </main>
  );
}
