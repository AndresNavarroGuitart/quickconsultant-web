"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp, hashValue, isSignupBlocked, recordAttempt } from "@/lib/auth/authAttempts";
import { reportToMonitor } from "@/lib/monitoring/reportToMonitor";
import { createSupabaseAuthClient } from "@/lib/supabase/authServer";

// Alta desde el servidor (antes iba directo del navegador a Supabase): así se pueden contar y frenar las
// altas masivas. El email de confirmación y el resto del flujo no cambian.

const TOO_MANY = "Se crearon demasiadas cuentas desde esta conexión. Esperá 15 minutos y volvé a probar.";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

// Dirección para el link de confirmación: el origen de la página si es este mismo sitio; si no, el configurado.
function appOrigin(h: Headers): string {
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (origin && host && new URL(origin).host === host) return origin;
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export async function signUp(email: string, password: string): Promise<{ error?: string }> {
  const parsed = schema.safeParse({ email, password });
  if (!parsed.success) return { error: "Revisá el email y la contraseña." };

  const h = await headers();
  const ip = clientIp(h);
  const emailHash = hashValue(parsed.data.email);
  const ipHash = ip ? hashValue(ip) : null;

  try {
    if (await isSignupBlocked(ipHash)) return { error: TOO_MANY };
  } catch (e) {
    reportToMonitor(e, "/signup", "action");
  }

  const now = new Date().toISOString();
  const supabase = await createSupabaseAuthClient("signup", ip);
  const { error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      emailRedirectTo: `${appOrigin(h)}/auth/callback`,
      // Viaja en el user_metadata de Supabase; ensureUser.ts lo lee para
      // no repetir el gate de /aceptar-terminos en el primer ingreso.
      data: { termsAcceptedAt: now, ageConfirmedAt: now },
    },
  });

  try {
    await recordAttempt("SIGNUP", emailHash, ipHash, !error);
  } catch (e) {
    reportToMonitor(e, "/signup", "action");
  }

  return error ? { error: error.message } : {};
}
