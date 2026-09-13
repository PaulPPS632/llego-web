/**
 * Constantes del mapa: estilo, cámara y capas de buses.
 *
 * Es el único sitio del proyecto con colores en crudo. Las propiedades `paint`
 * de MapLibre se evalúan en WebGL y no leen variables CSS, y los tokens de
 * globals.css están en oklch, que WebGL tampoco entiende. Los valores de abajo
 * son los mismos que `--paper` en cada tema; si cambian allí, cambian aquí.
 */
import type { LayerProps } from "@vis.gl/react-maplibre";

export type Theme = "light" | "dark";

/**
 * OpenFreeMap: sin API key y sin límite declarado. La atribución la pinta el
 * propio estilo y es obligatoria, así que no se oculta.
 */
export const STYLE_URLS: Record<Theme, string> = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
};

/** Debe coincidir con `--paper` de app/globals.css (líneas 16 y 45). */
export const MAP_BACKDROP: Record<Theme, string> = {
  light: "#f6f3fc",
  dark: "#17111f",
};

/** Halo alrededor del bus: los colores de línea vienen de la base y no tienen
 *  contraste garantizado contra un teselado cualquiera. */
export const BUS_HALO: Record<Theme, string> = {
  light: "#ffffff",
  dark: "#0b0710",
};

export const BUS_SOURCE_ID = "buses";
export const LOCATION_SOURCE_ID = "mi-ubicacion";

/** Provisional: confirmar la caja real del corredor con datos del AVL. */
export const INITIAL_VIEW = {
  longitude: -77.04,
  latitude: -12.05,
  zoom: 12,
};

export const MIN_ZOOM = 9;
export const MAX_ZOOM = 17;

/** Zoom a partir del cual se rotula el número de ruta. Es lo que distingue dos
 *  rutas de la misma línea, que comparten color a propósito. */
const LABEL_MIN_ZOOM = 13.5;

export function busLayers(theme: Theme): LayerProps[] {
  return [
    {
      id: "buses-halo",
      type: "circle",
      source: BUS_SOURCE_ID,
      paint: {
        "circle-color": ["get", "color"],
        "circle-stroke-color": BUS_HALO[theme],
        "circle-stroke-width": 2,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 4, 14, 7, 17, 11],
        "circle-opacity": 0.95,
      },
    },
    {
      id: "buses-arrow",
      type: "symbol",
      source: BUS_SOURCE_ID,
      filter: ["==", ["get", "hasBearing"], true],
      layout: {
        "icon-image": "bus-arrow",
        "icon-rotate": ["get", "bearing"],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.4, 14, 0.6, 17, 0.9],
      },
      paint: { "icon-color": BUS_HALO[theme] },
    },
    {
      id: "buses-label",
      type: "symbol",
      source: BUS_SOURCE_ID,
      minzoom: LABEL_MIN_ZOOM,
      layout: {
        "text-field": ["get", "routeId"],
        // El estilo `dark` de OpenFreeMap solo trae Noto Sans Regular; pedir
        // otra fuente haría desaparecer la etiqueta al cambiar de tema.
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
        "text-offset": [0, 1.4],
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": ["get", "color"],
        "text-halo-color": BUS_HALO[theme],
        "text-halo-width": 1.5,
      },
    },
  ];
}

export function locationLayers(): LayerProps[] {
  return [
    {
      id: "mi-ubicacion-precision",
      type: "circle",
      source: LOCATION_SOURCE_ID,
      paint: {
        "circle-color": "#7c5cff",
        "circle-opacity": 0.15,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 12, 16, 40],
      },
    },
    {
      id: "mi-ubicacion-punto",
      type: "circle",
      source: LOCATION_SOURCE_ID,
      paint: {
        "circle-color": "#7c5cff",
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2,
        "circle-radius": 6,
      },
    },
  ];
}

/**
 * Flecha de bus como imagen SDF: una sola imagen sirve para todos los colores
 * de línea, porque `icon-color` la tiñe. Sin SDF haría falta un sprite por color.
 */
export function arrowImage(size = 24): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No se pudo dibujar el icono del bus");

  context.fillStyle = "#000000";
  context.beginPath();
  context.moveTo(size / 2, size * 0.15);
  context.lineTo(size * 0.82, size * 0.85);
  context.lineTo(size / 2, size * 0.66);
  context.lineTo(size * 0.18, size * 0.85);
  context.closePath();
  context.fill();

  return context.getImageData(0, 0, size, size);
}
