import type { Instrumentation } from "next";
import { sendToMonitor } from "@/lib/monitoring/reportToMonitor";

// Next.js llama acá con cada error del servidor que nadie atrapó. `request` no se usa a propósito: trae la
// dirección visitada y los encabezados.
export const onRequestError: Instrumentation.onRequestError = (error, _request, context) =>
  sendToMonitor(error, context.routePath, context.routeType);
