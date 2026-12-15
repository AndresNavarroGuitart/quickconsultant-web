import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";

// Diagnóstico: qué encabezado trae la IP real en producción (ver clientIp en src/lib/auth/authAttempts.ts).
// Solo para administradores, y solo muestra los encabezados de IP de su propio pedido. No guarda nada.
// Uso: entrar a /api/admin/diagnostico-ip y comparar con la IP propia. Se puede borrar una vez verificado.

const IP_HEADERS = ["x-nf-client-connection-ip", "x-forwarded-for", "x-real-ip", "client-ip", "forwarded", "cf-connecting-ip"];

export async function GET(request: Request) {
  const result = await requireAdmin();
  if ("error" in result) return result.error;

  const encabezados = Object.fromEntries(IP_HEADERS.map((name) => [name, request.headers.get(name)]));
  return NextResponse.json(
    { enUso: process.env.AUTH_IP_HEADER || null, encabezados },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
