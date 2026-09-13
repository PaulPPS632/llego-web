import { NextResponse, type NextRequest } from "next/server";

import { TelemetryError, fetchBusFeed } from "@/lib/telemetry";
import { MAX_ROUTES, ROUTE_ID, type Direction } from "@/lib/telemetry-model";

/**
 * Puerta única a llego-telemetry-sync. Existe para que TELEMETRY_API_KEY nunca
 * salga del servidor: el navegador pide aquí y este handler pone la credencial.
 *
 * No reenvía la query tal cual ni las cabeceras entrantes. Reenviarlas dejaría
 * pasar parámetros de contrabando hacia un upstream autenticado y filtraría las
 * cookies de sesión al microservicio, que no tiene nada que ver con ellas.
 */
export const dynamic = "force-dynamic";

/** Tope defensivo: el catálogo son 31 rutas, nadie legítimo pide más. */
const MAX_REQUESTED = 40;

function bad(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const rawRoutes = searchParams.get("rutas");
  let routeIds: string[] = [];
  if (rawRoutes !== null) {
    routeIds = rawRoutes.split(",").filter((value) => value.length > 0);
    if (routeIds.length === 0 || routeIds.length > MAX_REQUESTED) {
      return bad("El parámetro rutas trae una lista inválida.");
    }
    if (!routeIds.every((value) => ROUTE_ID.test(value))) {
      return bad("El parámetro rutas trae un identificador inválido.");
    }
    routeIds = [...new Set(routeIds)].slice(0, MAX_ROUTES);
  }

  const rawDirection = searchParams.get("sentido");
  if (rawDirection !== null && rawDirection !== "1" && rawDirection !== "2") {
    return bad("El parámetro sentido tiene que ser 1 o 2.");
  }
  const direction: Direction | null = rawDirection === null ? null : (Number(rawDirection) as Direction);

  try {
    const feed = await fetchBusFeed(routeIds, direction);
    const notice =
      rawRoutes !== null && routeIds.length < new Set(rawRoutes.split(",")).size
        ? `Se limitó a ${MAX_ROUTES} rutas.`
        : null;

    return NextResponse.json({ ...feed, notice }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof TelemetryError) {
      switch (error.kind) {
        case "ruta-desconocida":
          return NextResponse.json({ error: error.message }, { status: 404 });
        // Una API key mal configurada es un fallo nuestro, no del visitante: un
        // 401 en el navegador parecería un problema con su sesión.
        case "credencial":
          return NextResponse.json({ error: error.message }, { status: 502 });
        case "sin-datos":
          return NextResponse.json(
            { error: error.message },
            { status: 503, headers: { "Retry-After": error.retryAfter ?? "20" } },
          );
        case "contacto":
          return NextResponse.json({ error: error.message }, { status: 502 });
      }
    }
    // Falta una variable de entorno: que falle ruidosamente en desarrollo.
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
