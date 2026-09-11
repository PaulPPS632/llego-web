import type { RoutePlateData } from "@/lib/route-model";
import { createClient } from "@/lib/supabase/server";

const ROUTE_FIELDS = "id, name, full_name, sort_order, lines ( id, name, color )";

/** Catálogo de rutas activas, en el orden del corredor. Lectura pública. */
export async function listRoutes(): Promise<RoutePlateData[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routes")
    .select(ROUTE_FIELDS)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  if (error) throw new Error(`No se pudo leer el catálogo de rutas: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    fullName: row.full_name,
    line: row.lines,
  }));
}

/**
 * IDs de las rutas guardadas por quien hace la request. Devuelve un conjunto
 * vacío sin sesión: las políticas RLS solo dejan ver las filas propias, así que
 * no hace falta filtrar por usuario aquí.
 */
export async function listFavoriteRouteIds(): Promise<Set<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("favorites").select("route_id");
  if (error) return new Set();
  return new Set((data ?? []).map((row) => row.route_id));
}

/** Rutas guardadas, la más reciente primero. */
export async function listFavoriteRoutes(): Promise<RoutePlateData[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("favorites")
    .select(`created_at, routes ( ${ROUTE_FIELDS} )`)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`No se pudieron leer tus favoritos: ${error.message}`);

  return (data ?? []).flatMap((row) => {
    const route = row.routes;
    if (!route) return [];
    return [
      {
        id: route.id,
        name: route.name,
        fullName: route.full_name,
        line: route.lines,
      },
    ];
  });
}
