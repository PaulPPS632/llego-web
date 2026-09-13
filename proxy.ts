import { NextResponse, type NextRequest } from "next/server";

import { createServerClient, type CookieOptions } from "@supabase/ssr";

import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";

/** Rutas que exigen sesión. Todo lo demás es de lectura pública. */
const PRIVATE_PREFIXES = ["/favoritos", "/cuenta"];

/** Rutas que no tienen sentido con sesión abierta. */
const GUEST_ONLY_PREFIXES = ["/login"];

type PendingCookie = { name: string; value: string; options: CookieOptions };

function matches(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Refresca la sesión de Supabase antes de cada render y decide el acceso.
 *
 * El token de refresco es de un solo uso, así que conviene renovarlo en un
 * único punto por navegación. Las cookies nuevas se escriben tanto en la
 * respuesta (para el navegador) como en la request (para que el render que
 * viene detrás ya vea la sesión renovada).
 */
export async function proxy(request: NextRequest) {
  const pendingCookies: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};
  const { url, key } = supabaseEnv();

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        pendingCookies.push(...cookiesToSet);
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        Object.assign(pendingHeaders, headers);
      },
    },
  });

  // Dispara la inicialización diferida de la sesión y, si toca, el refresco.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  let response: NextResponse;
  if (!signedIn && matches(pathname, PRIVATE_PREFIXES)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `${pathname}${search}`);
    response = NextResponse.redirect(login);
  } else if (signedIn && matches(pathname, GUEST_ONLY_PREFIXES)) {
    response = NextResponse.redirect(new URL("/rutas", request.url));
  } else {
    response = NextResponse.next({ request: { headers: request.headers } });
  }

  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  // Cabeceras `Cache-Control: private, no-store` que manda @supabase/ssr para
  // que ningún CDN guarde una respuesta con Set-Cookie de sesión.
  for (const [name, value] of Object.entries(pendingHeaders)) {
    response.headers.set(name, value);
  }
  return response;
}

export const config = {
  matcher: [
    // Todo menos los estáticos de Next y los archivos de public/.
    //
    // `api/telemetria` queda fuera porque el mapa lo sondea cada 20 s: pasar por
    // aquí verificaría el JWT en cada sondeo y podría rotar un token de refresco
    // que es de un solo uso, fuera de una navegación. Ese handler es público y no
    // toca Supabase. Se excluye solo esa ruta, no `api` entero, para no dejar sin
    // protección cualquier handler autenticado que venga después.
    "/((?!api/telemetria|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|webmanifest)$).*)",
  ],
};
