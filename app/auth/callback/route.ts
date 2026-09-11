import { NextResponse, type NextRequest } from "next/server";

import { publicOrigin, safeNext } from "@/lib/redirects";
import { createClient } from "@/lib/supabase/server";

/**
 * Vuelta del flujo OAuth. Google manda a Supabase Auth y Supabase manda aquí
 * con un código de un solo uso; este handler lo cambia por la sesión y escribe
 * las cookies. El verificador PKCE lo guardó el cliente del navegador en otra
 * cookie, así que el intercambio tiene que ocurrir en este mismo dominio.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = publicOrigin(request.url);
  const next = safeNext(searchParams.get("next"));

  const failed = (reason: string) =>
    NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(reason)}&next=${encodeURIComponent(next)}`,
    );

  const providerError =
    searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError) return failed(providerError);

  const code = searchParams.get("code");
  if (!code) return failed("La respuesta de Google llegó sin código.");

  // Con varios inicios de sesión en marcha a la vez, sb_flow_id indica qué
  // verificador PKCE corresponde a este código.
  const flowId = searchParams.get("sb_flow_id");

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(
    code,
    flowId ? { flowId } : undefined,
  );
  if (error) return failed(error.message);

  return NextResponse.redirect(`${origin}${next}`);
}
