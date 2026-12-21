import { NextResponse, type NextRequest } from "next/server";

import { fetchRouteGeometry } from "@/lib/route-geometry";
import { MAX_ROUTES, ROUTE_ID, type Direction } from "@/lib/telemetry-model";

/**
 * Trazados y paraderos de las rutas seleccionadas.
 *
 * Una sola petición para toda la selección, y no un archivo por ruta: el
 * backend resuelve las 6 rutas en una llamada, no seis.
 *
 * A diferencia de /api/telemetria, aquí SÍ se cachea. Un recorrido no cambia
 * cada veinte segundos, pero tampoco es inmutable —un desvío lo cambia— así que
 * cinco minutos de caché con revalidación en segundo plano: los cambios entran
 * solos sin necesidad de desplegar, y una pantalla abierta no machaca la base.
 */
export const dynamic = "force-dynamic";

const CACHE = "public, max-age=300, stale-while-revalidate=3600";

function bad(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const rawRoutes = searchParams.get("rutas");
  if (!rawRoutes) return bad("Falta el parámetro rutas.");

  const routeIds = [...new Set(rawRoutes.split(",").filter((value) => value.length > 0))];
  if (routeIds.length === 0 || routeIds.length > MAX_ROUTES) {
    return bad("El parámetro rutas trae una lista inválida.");
  }
  if (!routeIds.every((value) => ROUTE_ID.test(value))) {
    return bad("El parámetro rutas trae un identificador inválido.");
  }

  const rawDirection = searchParams.get("sentido");
  if (rawDirection !== "1" && rawDirection !== "2") {
    return bad("El parámetro sentido tiene que ser 1 o 2.");
  }
  const direction = Number(rawDirection) as Direction;

  try {
    const shapes = await fetchRouteGeometry(routeIds, direction);
    const found = new Set(shapes.map((shape) => shape.routeId));
    // Se nombra lo que falta para que la UI pueda decirlo, en vez de que el
    // usuario crea que la ruta está rota.
    const missing = routeIds.filter((id) => !found.has(id));

    return NextResponse.json({ shapes, missing }, { headers: { "Cache-Control": CACHE } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
