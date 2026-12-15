import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { authSignals, type AuthSignals } from "@/lib/auth/authAttempts";
import { prisma } from "@/lib/prisma";

// Prueba de salud para el monitor de proyectos de Quick Consultant: le pregunta a la base "SELECT 1" y
// contesta { ok: true } (200) o { ok: false } (503), sin leer datos ni dar el motivo de la falla. Es pública.
//
// Solo si llega la clave del monitor ("Authorization: Bearer …"; en Netlify está únicamente su huella SHA-256,
// MONITOR_SALUD_HUELLA) agrega "senales": cantidades de los últimos 15 minutos de ingresos fallidos y
// correctos, cuentas e IP distintas, bloqueos y registros (ver src/lib/auth/authAttempts.ts). Ni emails ni IP.
//
// Para que no sirva para cargar la base, cada instancia reutiliza la última respuesta unos segundos y nunca
// hace dos pruebas a la vez.

const REUSE_MS = 20_000;
const TIMEOUT_MS = 5_000;

type Result = { ok: boolean; senales?: AuthSignals };

let last: (Result & { at: number }) | undefined;
let pending: Promise<Result> | undefined;

function fromMonitor(header: string | null): boolean {
  const expected = process.env.MONITOR_SALUD_HUELLA?.trim().toLowerCase();
  const key = header?.match(/^Bearer ([0-9a-f]{64})$/i)?.[1];
  if (!expected || !/^[0-9a-f]{64}$/.test(expected) || !key) return false;
  return timingSafeEqual(createHash("sha256").update(key.toLowerCase()).digest(), Buffer.from(expected, "hex"));
}

async function withTimeout<T>(query: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
  });
  try {
    return await Promise.race([query, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function check(): Promise<Result> {
  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`);
  } catch (err) {
    // Solo la clase del error al registro del sitio: el mensaje puede traer la dirección de la base.
    console.error("[salud] la base no respondió:", err instanceof Error ? err.name : "desconocido");
    return { ok: false };
  }
  try {
    return { ok: true, senales: await withTimeout(authSignals()) };
  } catch (err) {
    console.error("[salud] no se pudieron contar los ingresos:", err instanceof Error ? err.name : "desconocido");
    return { ok: true };
  }
}

export async function GET(request: Request) {
  if (!last || Date.now() - last.at > REUSE_MS) {
    pending ??= check().finally(() => {
      pending = undefined;
    });
    last = { ...(await pending), at: Date.now() };
  }
  const { ok, senales } = last;
  const body = senales && fromMonitor(request.headers.get("authorization")) ? { ok, senales } : { ok };
  return NextResponse.json(body, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
