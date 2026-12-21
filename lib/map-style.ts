/**
 * Constantes del mapa: estilo, cámara y capas de buses.
 *
 * Es el único sitio del proyecto con colores en crudo. Las propiedades `paint`
 * de MapLibre se evalúan en WebGL y no leen variables CSS, y los tokens de
 * globals.css están en oklch, que WebGL tampoco entiende. Los valores de abajo
 * son los mismos que `--paper` en cada tema; si cambian allí, cambian aquí.
 */
import type { LayerProps } from "@vis.gl/react-maplibre";
import type { ExpressionSpecification } from "maplibre-gl";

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
export const SHAPE_SOURCE_ID = "trazados";
export const STOP_SOURCE_ID = "paraderos";

/** Mismo problema que el halo del bus —un color de la base sin contraste
 *  garantizado contra un teselado cualquiera— así que mismo valor. */
export const SHAPE_CASING = BUS_HALO;

/** Gris neutro: cincuenta nombres de paradero en el color de la ruta gritarían
 *  tanto como los buses, que son el dato importante. */
export const STOP_LABEL: Record<Theme, string> = { light: "#3b3348", dark: "#c9c0d8" };

/** Encuadre del recorrido. `maxZoom` evita que una ruta corta salte a z17. */
/** Más arriba: ahí flotan los chips de rutas y el selector de sentido. */
export const FIT_PADDING = { top: 76, right: 28, bottom: 28, left: 28 };
export const FIT_MAX_ZOOM = 15;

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

/** El número de ruta sobre el trazado: antes que el del bus, porque a ese zoom
 *  ya se distinguen las ramas de un corredor. */
const SHAPE_LABEL_MIN_ZOOM = 12.5;

/** Por debajo de z13, 50 paraderos x 6 rutas son ~600 circulos que borran los
 *  buses. A z13 ya se mira un tramo, no la ciudad entera. */
const STOP_MIN_ZOOM = 13;

/** Dos puntos por encima del rotulo de ruta: primero sabes que ruta es, luego
 *  donde para. */
const STOP_LABEL_MIN_ZOOM = 15.5;

/** Capas que responden al toque: abren la tarjeta del bus o del paradero. */
export const BUS_LAYER = "buses";
export const STOP_LAYER = "paraderos-pin";

/** Lo elegido se dibuja más grande y encima del resto, así se sabe de qué
 *  habla la tarjeta sin otra capa de resaltado. */
const SELECTED_SCALE = 1.45;

function selectable(selectedKey: string | null) {
  const selected: ExpressionSpecification = ["==", ["get", "key"], selectedKey ?? ""];
  const scale: ExpressionSpecification = ["case", selected, SELECTED_SCALE, 1];
  return {
    /** `icon-size` por zoom, ampliado en lo elegido. El zoom tiene que ir
     *  fuera: MapLibre no admite `zoom` dentro de otra expresión. */
    size: (...stops: number[]) =>
      [
        "interpolate",
        ["linear"],
        ["zoom"],
        ...stops.map((value, index): number | ExpressionSpecification =>
          index % 2 === 0 ? value : ["*", scale, value],
        ),
      ] as ExpressionSpecification,
    sortKey: ["case", selected, 1, 0] as ExpressionSpecification,
  };
}

export function busLayers(theme: Theme, selectedKey: string | null): LayerProps[] {
  const selection = selectable(selectedKey);
  return [
    {
      id: BUS_LAYER,
      type: "symbol",
      source: BUS_SOURCE_ID,
      layout: {
        "icon-image": ["concat", BUS_IMAGE, ["get", "color"]],
        "icon-rotate": ["get", "bearing"],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-size": selection.size(10, 0.42, 13, 0.7, 16, 1.1, 17, 1.3),
        "symbol-sort-key": selection.sortKey,
      },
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
        // Debajo del bus aunque vaya de norte a sur, que es cuando más mide.
        "text-offset": [0, 2.4],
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

/** Prefijos de las imágenes que se dibujan al vuelo, una por color de línea. */
export const BUS_IMAGE = "bus-";
export const STOP_IMAGE = "paradero-";

/** Las imágenes se dibujan al doble y MapLibre las muestra a la mitad: nítidas
 *  en pantallas densas, que en un teléfono son todas. */
export const MARKER_PIXEL_RATIO = 2;

/**
 * Dibuja la imagen que MapLibre pide por `styleimagemissing`: `bus-#D92D20` o
 * `paradero-#D92D20`. A todo color y no SDF, porque llevan dos tonos
 * (carrocería y lunas, pin y centro) que un SDF no da. Solo se dibujan los
 * colores que aparecen: cuatro líneas, ocho imágenes.
 */
export function markerImage(id: string, theme: Theme): ImageData | null {
  const kind = id.startsWith(BUS_IMAGE) ? "bus" : id.startsWith(STOP_IMAGE) ? "stop" : null;
  if (!kind) return null;
  const color = id.slice((kind === "bus" ? BUS_IMAGE : STOP_IMAGE).length);
  const outline = BUS_HALO[theme];

  // Medidas lógicas: el bus mira al norte (rumbo 0) y el pin apoya la punta
  // en el borde inferior, que es donde se ancla.
  const [width, height] = kind === "bus" ? [24, 42] : [22, 28];
  const canvas = document.createElement("canvas");
  canvas.width = width * MARKER_PIXEL_RATIO;
  canvas.height = height * MARKER_PIXEL_RATIO;
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.scale(MARKER_PIXEL_RATIO, MARKER_PIXEL_RATIO);
  c.lineJoin = "round";

  if (kind === "bus") {
    // Visto desde arriba, como en las apps de taxi, para que el giro diga
    // hacia dónde va. Lo que lo hace leerse como bus y no como un rectángulo:
    // los espejos que asoman delante y el parabrisas oscuro, que es lo único
    // oscuro: sin luneta trasera, el frente no se confunde con la cola.
    c.translate(4, 3);
    const w = 16;
    const l = 36;
    c.fillStyle = outline;
    c.beginPath();
    c.roundRect(-2.5, 5, w + 5, 2.5, 1);
    c.fill();

    c.beginPath();
    c.roundRect(0, 0, w, l, [5, 5, 3, 3]);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = outline;
    c.stroke();

    const glass = "rgba(16, 18, 30, 0.82)";
    c.fillStyle = glass;
    c.beginPath();
    c.roundRect(2, 2.5, w - 4, 6, [3.5, 3.5, 1, 1]);
    c.fill();

    // Techo un tono más claro y el equipo de aire encima.
    c.fillStyle = "rgba(255, 255, 255, 0.2)";
    c.beginPath();
    c.roundRect(2.5, 11, w - 5, l - 16.5, 1.5);
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, 0.9)";
    c.strokeStyle = glass;
    c.lineWidth = 0.75;
    c.beginPath();
    c.roundRect(4.5, 16, w - 9, 9, 1.5);
    c.fill();
    c.stroke();
  } else {
    // Pin de ubicación: cabeza redonda y punta sobre el paradero.
    c.translate(2, 1.5);
    c.beginPath();
    c.moveTo(9, 25);
    c.bezierCurveTo(5.5, 20.5, 0, 15, 0, 9);
    c.arc(9, 9, 9, Math.PI, 2 * Math.PI);
    c.bezierCurveTo(18, 15, 12.5, 20.5, 9, 25);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = outline;
    c.stroke();

    c.beginPath();
    c.arc(9, 9, 3.5, 0, 2 * Math.PI);
    c.fillStyle = outline;
    c.fill();
  }

  return c.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Trazado del recorrido. Dos capas: un cerco por debajo y el color encima.
 *
 * Sin el cerco, seis trazados sobre un teselado lleno de calles se confunden con
 * las propias calles, y dos lineas del mismo color que se rozan se leen como una
 * sola mancha.
 */
export function routeShapeLayers(theme: Theme): LayerProps[] {
  return [
    {
      id: "trazado-cerco",
      type: "line",
      source: SHAPE_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": SHAPE_CASING[theme],
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, 3, 14, 6.5, 17, 10],
        "line-opacity": 0.55,
      },
    },
    {
      id: "trazado-linea",
      type: "line",
      source: SHAPE_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["get", "order"] },
      paint: {
        "line-color": ["get", "color"],
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.5, 14, 3.5, 17, 6],
        // Por debajo de 1 a proposito: el trazado es contexto, el bus es el dato.
        "line-opacity": 0.85,
      },
    },
    {
      // Rutas de la misma línea comparten color y, donde comparten avenida,
      // se dibujan como una sola. El número a lo largo del trazado dice qué
      // rama es cuál cuando se separan.
      id: "trazado-numero",
      type: "symbol",
      source: SHAPE_SOURCE_ID,
      minzoom: SHAPE_LABEL_MIN_ZOOM,
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 300,
        "text-field": ["get", "routeId"],
        "text-font": ["Noto Sans Regular"],
        "text-size": 12,
        "text-padding": 6,
      },
      paint: {
        "text-color": ["get", "color"],
        "text-halo-color": SHAPE_CASING[theme],
        "text-halo-width": 2,
      },
    },
  ];
}

/**
 * Paraderos como pin de ubicación, para que no compitan con los buses: el bus
 * es un vehículo que gira, el paradero un pin clavado. Uno por parada física
 * aunque la compartan varias rutas (ver stopFeatureCollection), y el rótulo
 * dice cuáles paran ahí.
 */
export function routeStopLayers(theme: Theme, selectedKey: string | null): LayerProps[] {
  const selection = selectable(selectedKey);
  return [
    {
      id: STOP_LAYER,
      type: "symbol",
      source: STOP_SOURCE_ID,
      minzoom: STOP_MIN_ZOOM,
      layout: {
        "icon-image": ["concat", STOP_IMAGE, ["get", "color"]],
        "icon-anchor": "bottom",
        "icon-allow-overlap": true,
        // Que los pines no escondan los nombres de calles del mapa base.
        "icon-ignore-placement": true,
        "icon-size": selection.size(13, 0.55, 15, 0.8, 17, 1),
        "symbol-sort-key": selection.sortKey,
      },
    },
    {
      id: "paraderos-etiqueta",
      type: "symbol",
      source: STOP_SOURCE_ID,
      minzoom: STOP_LABEL_MIN_ZOOM,
      layout: {
        // Nombre y, debajo, las rutas que paran ahí en el color del pin.
        "text-field": [
          "format",
          ["get", "name"],
          {},
          ["case", ["==", ["get", "routes"], ""], "", ["concat", "\n", ["get", "routes"]]],
          { "font-scale": 0.9, "text-color": ["get", "color"] },
        ],
        // Obligatorio: el estilo `dark` de OpenFreeMap solo trae esta fuente.
        "text-font": ["Noto Sans Regular"],
        "text-size": 10,
        // Al costado de la cabeza del pin, como en Google Maps; si choca con
        // otro rótulo, al otro lado.
        "text-variable-anchor-offset": ["left", [1.1, -1.6], "right", [-1.1, -1.6]],
        "text-justify": "auto",
        "text-allow-overlap": false,
        "text-optional": true,
      },
      paint: {
        "text-color": STOP_LABEL[theme],
        "text-halo-color": SHAPE_CASING[theme],
        "text-halo-width": 1.2,
      },
    },
  ];
}
