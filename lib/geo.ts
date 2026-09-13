/**
 * Distancias y mensajes de geolocalización. Puro e isomorfo: el filtrado por
 * cercanía ocurre en el navegador para que la ubicación no salga de ahí.
 */

export type Coords = { lat: number; lon: number; accuracy: number };

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

const distanceFormat = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1 });

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${distanceFormat.format(meters / 1000)} km`;
}

/** Radios ofrecidos. 1 km por defecto: a pie es un rango razonable. */
export const RADII = [500, 1000, 2000] as const;
export type Radius = (typeof RADII)[number];
export const DEFAULT_RADIUS: Radius = 1000;

export function formatRadius(meters: Radius): string {
  return meters < 1000 ? `${meters} m` : `${meters / 1000} km`;
}

/**
 * Mensajes accionables. Un "permiso denegado" sin decir cómo revertirlo deja al
 * usuario en un callejón sin salida.
 */
export function geolocationMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "Bloqueaste la ubicación para este sitio. Puedes activarla desde el candado de la barra de direcciones.";
    case error.POSITION_UNAVAILABLE:
      return "No se pudo obtener tu ubicación.";
    case error.TIMEOUT:
      return "La ubicación tardó demasiado. Inténtalo de nuevo.";
    default:
      return "No se pudo usar la ubicación.";
  }
}
