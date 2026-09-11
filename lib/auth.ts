import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/**
 * Persona detrás de la request, o null si no hay sesión.
 *
 * La identidad sale de los claims del JWT, ya verificados. El nombre y la foto
 * salen de `profiles`, que el trigger de la base mantiene sincronizada con
 * Google; si esa fila aún no existe, se usan los metadatos del token.
 *
 * `cache` deduplica la llamada dentro de un mismo render: la cabecera y la
 * página comparten el resultado en vez de verificar el JWT dos veces.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = error ? null : data?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, full_name, avatar_url")
    .eq("id", claims.sub)
    .maybeSingle();

  const metadata = claims.user_metadata ?? {};

  return {
    id: claims.sub,
    email: profile?.email ?? text(claims.email),
    fullName:
      profile?.full_name ??
      text(metadata.full_name) ??
      text(metadata.name),
    avatarUrl:
      profile?.avatar_url ??
      text(metadata.avatar_url) ??
      text(metadata.picture),
  };
});

/** Iniciales para el avatar cuando Google no devuelve foto. */
export function initials(user: SessionUser): string {
  const source = user.fullName ?? user.email ?? "?";
  const parts = source.split(/[\s@.]+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
