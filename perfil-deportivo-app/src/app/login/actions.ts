"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp, hashValue, isLoginBlocked, recordAttempt } from "@/lib/auth/authAttempts";
import { reportToMonitor } from "@/lib/monitoring/reportToMonitor";
import { createSupabaseAuthClient } from "@/lib/supabase/authServer";

// Ingreso desde el servidor (antes iba directo del navegador a Supabase): así se pueden contar y frenar los
// intentos fallidos. Mismo mensaje para email inexistente o contraseña errónea: no se revela qué cuentas existen.

const WRONG = "Email o contraseña incorrectos.";
const BLOCKED = "Demasiados intentos fallidos. Esperá 15 minutos y volvé a probar.";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export async function signIn(email: string, password: string): Promise<{ error?: string }> {
  const parsed = schema.safeParse({ email, password });
  if (!parsed.success) return { error: WRONG };

  const ip = clientIp(await headers());
  const emailHash = hashValue(parsed.data.email);
  const ipHash = ip ? hashValue(ip) : null;

  // Si la base no contesta, no se le impide entrar a nadie: se informa y se sigue.
  try {
    if (await isLoginBlocked(emailHash, ipHash)) return { error: BLOCKED };
  } catch (e) {
    reportToMonitor(e, "/login", "action");
  }

  const supabase = await createSupabaseAuthClient("login", ip);
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  try {
    await recordAttempt("LOGIN", emailHash, ipHash, !error);
  } catch (e) {
    reportToMonitor(e, "/login", "action");
  }

  if (error) {
    // Supabase frenó por su propio límite: se avisa igual que el bloqueo propio.
    return { error: error.status === 429 ? BLOCKED : WRONG };
  }
  return {};
}
