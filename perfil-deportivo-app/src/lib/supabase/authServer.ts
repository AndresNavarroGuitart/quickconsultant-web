import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Cliente de Supabase SOLO para ingresar y registrarse desde el servidor (ver src/app/login/actions.ts).
 *
 * Como el pedido a Supabase sale del servidor y no del navegador, Supabase vería siempre la IP del servidor
 * y su límite por IP frenaría a todos los usuarios juntos. Por eso usa la clave secreta (sb_secret_…) y
 * reenvía la IP real en "sb-forwarded-for". Supabase solo la respeta con "Enable IP address forwarding"
 * activado (Authentication → Rate Limits) y con una clave secreta: las claves anon/service_role viejas no sirven.
 * Si la clave no es secreta, usa la pública sin reenviar la IP (funciona, con el límite compartido).
 *
 * La clave secreta queda solo en este pedido: la sesión que se guarda en las cookies es la del usuario.
 *
 * El registro ("signup") va siempre con la clave pública, como antes: un alta hecha con la clave secreta
 * podría saltarse controles de Supabase pensados para el público. Ahí manda el límite propio por IP
 * (authAttempts.ts) y el de emails de Supabase.
 */
export async function createSupabaseAuthClient(purpose: "login" | "signup", ip: string | null) {
  const cookieStore = await cookies();
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const useSecret = purpose === "login" && Boolean(secret?.startsWith("sb_secret_"));

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    useSecret ? secret! : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        },
      },
      global: { headers: useSecret && ip ? { "sb-forwarded-for": ip } : {} },
    }
  );
}
