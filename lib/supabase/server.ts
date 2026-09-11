import { cookies } from "next/headers";

import { createServerClient } from "@supabase/ssr";

import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Cliente para Server Components, Server Actions y Route Handlers. Hay que
 * crear uno nuevo en cada request: nunca compartirlo entre requests, porque
 * lleva pegadas las cookies de sesión de una persona concreta.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Durante el render de un Server Component no se pueden escribir
          // cookies. El refresco de sesión lo hace proxy.ts antes de llegar
          // aquí, así que perder esta escritura no rompe la sesión.
        }
      },
    },
  });
}

/**
 * Claims del JWT ya verificado, o null si no hay sesión. `getClaims` valida la
 * firma en el servidor; el objeto `user` que devuelve `getSession` viene de una
 * cookie y no es de fiar.
 */
export async function getClaims() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error) return null;
  return data?.claims ?? null;
}
