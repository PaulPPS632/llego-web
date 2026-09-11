/**
 * Solo se admiten destinos internos: un `next=` con host propio sería un
 * redirect abierto hacia cualquier sitio.
 */
export function safeNext(value: string | null | undefined, fallback = "/rutas") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

/**
 * Origen con el que se arman los redirects de OAuth. Detrás de un proxy la
 * cabecera Host puede no ser la pública, así que NEXT_PUBLIC_SITE_URL manda
 * cuando está definida.
 */
export function publicOrigin(requestUrl: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  return new URL(requestUrl).origin;
}
