/**
 * Variables de Supabase que el navegador también necesita. Next reemplaza cada
 * `process.env.NEXT_PUBLIC_*` por su literal al compilar, así que hay que
 * leerlas de forma directa y no por índice dinámico.
 *
 * Los proyectos nuevos usan una publishable key (`sb_publishable_…`); los
 * anteriores, la anon key. Se acepta cualquiera de las dos.
 */
const URL_VAR = "NEXT_PUBLIC_SUPABASE_URL";
const KEY_VAR = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";

export type SupabaseEnv = { url: string; key: string };

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Falta ${name}. Copia .env.example a .env.local y complétalo con los datos de tu proyecto Supabase.`,
    );
  }
  return value;
}

export function supabaseEnv(): SupabaseEnv {
  return {
    url: required(URL_VAR, process.env.NEXT_PUBLIC_SUPABASE_URL),
    key: required(
      `${KEY_VAR} (o NEXT_PUBLIC_SUPABASE_ANON_KEY)`,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
  };
}

/** Origen público de la web, usado para armar el redirect de OAuth. */
export function siteUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SITE_URL;
}
