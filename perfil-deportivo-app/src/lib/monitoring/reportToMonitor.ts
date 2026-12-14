import { after } from "next/server";

// Informa los errores internos al monitor de proyectos de Quick Consultant.
// Viaja SOLO la pantalla como plantilla ("/athletes/[id]"), la clase del error, su código y la referencia
// que Next.js deja en el registro. Nunca el mensaje, la dirección visitada, el usuario ni el contenido del
// formulario: pueden traer datos personales. Sin MONITOR_URL y MONITOR_CLAVE no hace nada.

type ErrorKind = "render" | "route" | "action" | "proxy";

const MAX_PER_MINUTE = 20;
let currentMinute = 0;
let sentCount = 0;

const si = (forma: RegExp, v: unknown) => (typeof v === "string" && forma.test(v) ? v : undefined);

export async function sendToMonitor(e: unknown, ruta: string, tipo: ErrorKind): Promise<void> {
  const url = process.env.MONITOR_URL;
  const clave = process.env.MONITOR_CLAVE;
  if (!url || !clave) return;
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== currentMinute) [currentMinute, sentCount] = [minute, 0];
  if (++sentCount > MAX_PER_MINUTE) return;

  const { name, code, digest } = (typeof e === "object" && e !== null ? e : {}) as Record<string, unknown>;
  try {
    await fetch(new URL("/api/errores", url), {
      method: "POST",
      headers: { authorization: `Bearer ${clave}`, "content-type": "application/json" },
      body: JSON.stringify({
        ruta: si(/^\/[\w\-./[\]()@]{0,160}$/, ruta) ?? "/desconocida",
        tipo,
        nombre: si(/^[A-Za-z_]\w{0,60}$/, name) ?? "Error",
        codigo: si(/^[A-Z0-9_]{1,30}$/, typeof code === "string" ? code.toUpperCase() : undefined),
        referencia: si(/^[\w@-]{1,60}$/, digest),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Si el monitor no responde, la app sigue igual.
  }
}

// Para los errores que se atrapan y se muestran como mensaje: se envía después de responder, sin demorar al usuario.
export function reportToMonitor(e: unknown, ruta: string, tipo: ErrorKind = "route"): void {
  try {
    after(() => sendToMonitor(e, ruta, tipo));
  } catch {
    void sendToMonitor(e, ruta, tipo);
  }
}
