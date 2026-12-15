"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "./actions";
import Logo from "@/components/Logo";
import WavyBanner from "@/components/WavyBanner";
import TeamShieldIllustration from "@/components/TeamShieldIllustration";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    // El ingreso pasa por el servidor (actions.ts), que cuenta y frena los intentos fallidos.
    let result: { error?: string };
    try {
      result = await signIn(email, password);
    } catch {
      result = { error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
    }

    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.push("/estadisticas");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white px-4">
      <WavyBanner className="absolute inset-0 h-full w-full" />
      <TeamShieldIllustration className="pointer-events-none absolute right-[-60px] top-1/2 hidden w-80 -translate-y-1/2 opacity-25 sm:block" />

      <div className="relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-lg">
        <div className="mb-6 flex justify-center">
          <Logo className="text-2xl" />
        </div>
        <h1 className="mb-6 text-center text-sm font-medium text-slate-500">
          Iniciar sesión
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="password"
              className="text-sm font-medium text-slate-700"
            >
              Contraseña
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Ingresando..." : "Ingresar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          ¿No tenés cuenta?{" "}
          <Link href="/signup" className="font-medium text-brand-600 hover:underline">
            Creá una
          </Link>
        </p>
      </div>
    </div>
  );
}
