import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Prueba de salud para el monitor de proyectos de Quick Consultant: le pregunta a la base "SELECT 1"
// y contesta solo { ok: true } (200) o { ok: false } (503). No lee ninguna tabla ni devuelve el motivo
// de la falla, así que no expone datos ni detalles de la infraestructura.
//
// Es pública (el monitor no tiene sesión), así que para que nadie la use para cargar la base, cada
// instancia reutiliza la última respuesta durante unos segundos y nunca hay dos pruebas a la vez.

const REUSE_MS = 20_000;
const TIMEOUT_MS = 5_000;

let last: { ok: boolean; at: number } | undefined;
let pending: Promise<boolean> | undefined;

async function checkDatabase(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
    });
    await Promise.race([prisma.$queryRaw`SELECT 1`, timeout]);
    return true;
  } catch (err) {
    // Solo la clase del error al registro del sitio: el mensaje puede traer la dirección de la base.
    console.error("[salud] la base no respondió:", err instanceof Error ? err.name : "desconocido");
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  if (!last || Date.now() - last.at > REUSE_MS) {
    pending ??= checkDatabase().finally(() => {
      pending = undefined;
    });
    last = { ok: await pending, at: Date.now() };
  }
  return NextResponse.json(
    { ok: last.ok },
    { status: last.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
