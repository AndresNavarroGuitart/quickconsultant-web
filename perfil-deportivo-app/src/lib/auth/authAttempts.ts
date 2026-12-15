import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { AuthAttemptKind } from "@/generated/prisma/client";

// Intentos de ingreso y de registro: frenan ataques y dan las cantidades que ve el monitor de proyectos.
//
// Sin datos personales en claro: email e IP se guardan como HMAC con una clave del servidor (derivada de la
// clave secreta de Supabase). Alcanza para contar y para bloquear, pero no para saber de quién se trata.
// Los registros se borran a los 30 días.

const WINDOW_MS = 15 * 60_000;
const RETENTION_MS = 30 * 24 * 60 * 60_000;

// Límites por ventana de 15 minutos. Se miden antes de llamar a Supabase, así un atacante no agota el
// límite de Supabase de todos los usuarios.
export const LIMITS = {
  loginFailuresPerEmail: 10,
  loginFailuresPerIp: 30,
  signupsPerIp: 10,
} as const;

function hmacKey(): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!secret && process.env.NODE_ENV === "production") throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  return `potrero-auth-attempts:${secret || "desarrollo"}`;
}

export function hashValue(value: string): string {
  return createHmac("sha256", hmacKey()).update(value.trim().toLowerCase()).digest("hex");
}

// IP del usuario, tomada SOLO del encabezado que indica AUTH_IP_HEADER. Sin esa variable devuelve null, y
// entonces no se aplican los límites por IP ni se reenvía nada a Supabase; el límite por cuenta sigue igual.
//
// Está apagado a propósito: el 2026-12-15 se comprobó en producción que la IP que llegaba acá no era la del
// usuario. Con una IP intermedia compartida, los fallos de uno frenarían a otros. Para activarlo, ver en
// /api/admin/diagnostico-ip qué encabezado trae la IP real y que el navegador no lo pueda inventar.
export function clientIp(headers: Headers): string | null {
  const name = process.env.AUTH_IP_HEADER?.trim();
  if (!name) return null;
  const ip = (headers.get(name)?.split(",")[0] ?? "").trim();
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
}

const since = () => new Date(Date.now() - WINDOW_MS);

export async function isLoginBlocked(emailHash: string, ipHash: string | null): Promise<boolean> {
  const [byEmail, byIp] = await Promise.all([
    prisma.authAttempt.count({ where: { kind: "LOGIN", success: false, emailHash, createdAt: { gt: since() } } }),
    ipHash
      ? prisma.authAttempt.count({ where: { kind: "LOGIN", success: false, ipHash, createdAt: { gt: since() } } })
      : 0,
  ]);
  return byEmail >= LIMITS.loginFailuresPerEmail || byIp >= LIMITS.loginFailuresPerIp;
}

export async function isSignupBlocked(ipHash: string | null): Promise<boolean> {
  if (!ipHash) return false;
  const n = await prisma.authAttempt.count({ where: { kind: "SIGNUP", ipHash, createdAt: { gt: since() } } });
  return n >= LIMITS.signupsPerIp;
}

export async function recordAttempt(kind: AuthAttemptKind, emailHash: string, ipHash: string | null, success: boolean) {
  await prisma.authAttempt.create({ data: { kind, emailHash, ipHash, success } });
  // Limpieza ocasional de lo viejo, sin tarea programada aparte.
  if (Math.random() < 0.02) {
    await prisma.authAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } } });
  }
}

export type AuthSignals = {
  minutos: number;
  fallidos: number;
  cuentas: number;
  ips: number;
  correctos: number;
  bloqueos: number;
  registros: number;
};

// Solo cantidades de los últimos 15 minutos. "bloqueos" = cuentas que llegaron al límite de fallos.
export async function authSignals(): Promise<AuthSignals> {
  const [row] = await prisma.$queryRaw<
    { fallidos: bigint; cuentas: bigint; ips: bigint; correctos: bigint; bloqueos: bigint; registros: bigint }[]
  >`
    WITH w AS (SELECT * FROM "AuthAttempt" WHERE "createdAt" > ${since()})
    SELECT
      (SELECT count(*) FROM w WHERE kind = 'LOGIN' AND NOT success) AS fallidos,
      (SELECT count(DISTINCT "emailHash") FROM w WHERE kind = 'LOGIN' AND NOT success) AS cuentas,
      (SELECT count(DISTINCT "ipHash") FROM w WHERE kind = 'LOGIN' AND NOT success) AS ips,
      (SELECT count(*) FROM w WHERE kind = 'LOGIN' AND success) AS correctos,
      (SELECT count(*) FROM (
        SELECT "emailHash" FROM w WHERE kind = 'LOGIN' AND NOT success
        GROUP BY "emailHash" HAVING count(*) >= ${LIMITS.loginFailuresPerEmail}
      ) b) AS bloqueos,
      (SELECT count(*) FROM w WHERE kind = 'SIGNUP') AS registros`;
  return {
    minutos: WINDOW_MS / 60_000,
    fallidos: Number(row.fallidos),
    cuentas: Number(row.cuentas),
    ips: Number(row.ips),
    correctos: Number(row.correctos),
    bloqueos: Number(row.bloqueos),
    registros: Number(row.registros),
  };
}
