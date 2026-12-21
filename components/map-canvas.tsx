"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl } from "maplibre-gl";
import type { GeoJSONSource, MapLayerMouseEvent, MapLibreEvent } from "maplibre-gl";
import {
  Layer,
  Map,
  NavigationControl,
  ScaleControl,
  Source,
  type MapRef,
} from "@vis.gl/react-maplibre";

import {
  TWEEN_MS,
  interpolateFrames,
  toFeatureCollection,
  type BusFrame,
} from "@/lib/bus-features";
import {
  BUS_LAYER,
  BUS_SOURCE_ID,
  FIT_MAX_ZOOM,
  FIT_PADDING,
  INITIAL_VIEW,
  LOCATION_SOURCE_ID,
  MAP_BACKDROP,
  MAX_ZOOM,
  MIN_ZOOM,
  SHAPE_SOURCE_ID,
  STOP_LAYER,
  STOP_SOURCE_ID,
  STYLE_URLS,
  MARKER_PIXEL_RATIO,
  busLayers,
  locationLayers,
  markerImage,
  routeShapeLayers,
  routeStopLayers,
  type Theme,
} from "@/lib/map-style";
import { boundsOf, geometryKey, type RouteGeometry } from "@/lib/route-geometry-model";
import { shapeFeatureCollection, stopFeatureCollection } from "@/lib/route-shape-features";
import type { Track } from "@/lib/route-track";
import { resolvedTheme, subscribeResolvedTheme } from "@/lib/theme-client";

// Desde la v6 MapLibre resuelve su worker desde `import.meta.url`, que en un
// bundle apunta al chunk y no a node_modules. scripts/copy-maplibre-worker.mjs
// deja los archivos en public/maplibre/ y aquí se le dice dónde buscarlos.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

const EMPTY = toFeatureCollection([]);

/** Calles y paraderos legibles alrededor de ti: ~2 km de ancho en un móvil. */
const LOCATE_ZOOM = 15;

/** Holgura del toque, en píxeles: un pin a z13 mide 12 px, menos que un dedo. */
const TAP_SLOP = 14;

const INTERACTIVE_LAYERS = [BUS_LAYER, STOP_LAYER];

/** Lo que el usuario tocó en el mapa. El paradero lleva nombre y posición
 *  porque es lo que lo identifica en cada ruta (ver `sameStop`). */
export type MapSelection =
  | { kind: "bus"; key: string }
  | { kind: "stop"; key: string; name: string; lat: number; lon: number };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function MapCanvas({
  frames,
  tracks,
  colors,
  fallbackColor,
  position,
  shapes,
  fitNonce,
  selection,
  onSelect,
  follow,
  onFollowEnd,
}: {
  /** Buses ya pegados a su trazado (ver busFrames). */
  frames: Map<string, BusFrame>;
  tracks: Map<string, Track>;
  colors: Record<string, string>;
  fallbackColor: string;
  /** Posición del usuario, si la compartió. Fuente aparte de la de buses. */
  position: { lat: number; lon: number } | null;
  /** Trazados de las rutas seleccionadas que tienen archivo. */
  shapes: RouteGeometry[];
  /** Cambia cuando el usuario pide reencuadrar a mano. */
  fitNonce: number;
  selection: MapSelection | null;
  onSelect: (selection: MapSelection | null) => void;
  /** Clave del bus que la cámara acompaña. */
  follow: string | null;
  /** El usuario arrastró el mapa: deja de acompañar. */
  onFollowEnd: () => void;
}) {
  const mapRef = useRef<MapRef | null>(null);
  // El tema vive en el DOM (`color-scheme`, que globals.css resuelve para los
  // tres estados), así que se lee como store externo en vez de copiarlo a
  // estado desde un efecto.
  const theme = useSyncExternalStore<Theme>(
    subscribeResolvedTheme,
    resolvedTheme,
    () => "light",
  );
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  // En cuanto el usuario mueve el mapa, no se le vuelve a mover solo.
  const userMoved = useRef(false);

  // El bucle de animación no pasa por React: interpolar a 60 fps con setState
  // sería un render por frame. React crea las capas; las refs mueven los datos.
  const previous = useRef<Map<string, BusFrame>>(new window.Map());
  const target = useRef<Map<string, BusFrame>>(new window.Map());
  const tweenStart = useRef(0);
  const latest = useRef(EMPTY);
  // La cámara sobrevive al remonte por tema (ver `key` más abajo). Va en estado
  // y no en un ref porque `initialViewState` se lee durante el render; como su
  // nombre dice, solo se aplica al montar, así que actualizarla no mueve el mapa.
  const [view, setView] = useState(INITIAL_VIEW);

  // El <Source> compara `data` con deepEqual en cada `styledata`: sin estas
  // memos recorrería todos los vértices del trazado en cada evento.
  const shapeData = useMemo(
    () => shapeFeatureCollection(shapes, colors, fallbackColor),
    [shapes, colors, fallbackColor],
  );
  const stopData = useMemo(
    () => stopFeatureCollection(shapes, colors, fallbackColor),
    [shapes, colors, fallbackColor],
  );

  const fitKey = shapes.map((shape) => geometryKey(shape.routeId, shape.direction)).join(",");

  const fitToShapes = useCallback(() => {
    const map = mapRef.current?.getMap();
    const bounds = boundsOf(shapes);
    if (!map || !bounds) return;
    map.fitBounds(bounds, {
      padding: FIT_PADDING,
      maxZoom: FIT_MAX_ZOOM,
      // globals.css:157 apaga las transiciones CSS, no una animación de cámara.
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 600,
    });
  }, [shapes]);

  // Encuadre automático solo mientras el usuario no haya tocado el mapa.
  useEffect(() => {
    if (!ready || userMoved.current || fitKey === "") return;
    fitToShapes();
  }, [ready, fitKey, fitToShapes]);

  // "Mi ubicación" lleva la cámara hasta el punto. Cada búsqueda crea un objeto
  // nuevo, así que repetir el toque recentra aunque no te hayas movido; el ref
  // evita volar otra vez al remontar por cambio de tema.
  const flownTo = useRef<typeof position>(null);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!ready || !map || !position || flownTo.current === position) return;
    flownTo.current = position;
    // Que el encuadre de rutas, si llega después, no aparte la vista de ti.
    userMoved.current = true;
    map.flyTo({
      center: [position.lon, position.lat],
      zoom: Math.max(map.getZoom(), LOCATE_ZOOM),
      padding: FIT_PADDING,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 800,
    });
  }, [ready, position]);

  // Reencuadre a petición: vuelve a ceder el control automático.
  useEffect(() => {
    if (fitNonce === 0 || !ready) return;
    userMoved.current = false;
    fitToShapes();
  }, [fitNonce, ready, fitToShapes]);

  const paint = useCallback(() => {
    const source = mapRef.current?.getMap().getSource(BUS_SOURCE_ID) as
      | GeoJSONSource
      | undefined;
    if (!source) return;
    source.setData(latest.current);
  }, []);

  // Nuevas posiciones: la anterior pasa a ser el origen del deslizamiento.
  useEffect(() => {
    previous.current = interpolateFrames(
      previous.current,
      target.current,
      (Date.now() - tweenStart.current) / TWEEN_MS,
      tracks,
    ).reduce((map, frame) => map.set(frame.key, frame), new window.Map<string, BusFrame>());
    // Parado y fuera de su trazado, el bus llega sin rumbo: conserva el último
    // en vez de girar al norte.
    target.current = new window.Map(
      [...frames].map(([key, frame]) => [
        key,
        { ...frame, bearing: frame.bearing ?? previous.current.get(key)?.bearing ?? null },
      ]),
    );
    tweenStart.current = Date.now();
  }, [frames, tracks]);

  // Acompañar a un bus: al empezar se vuela hasta él; después, con cada
  // posición nueva la cámara se desliza a la vez que el bus. Una vez por
  // captura y no por frame: mover la cámara a 60 fps dispararía un render por
  // frame (onMoveEnd guarda la vista en estado).
  const followed = follow ? frames.get(follow) : undefined;
  const followingKey = useRef<string | null>(null);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!ready || !map || !followed) {
      followingKey.current = null;
      return;
    }
    userMoved.current = true;
    const first = followingKey.current !== followed.key;
    followingKey.current = followed.key;
    const center: [number, number] = [followed.lon, followed.lat];
    if (first) {
      map.flyTo({
        center,
        zoom: Math.max(map.getZoom(), LOCATE_ZOOM),
        padding: FIT_PADDING,
        duration: reducedMotion() ? 0 : 800,
      });
    } else {
      map.easeTo({ center, padding: FIT_PADDING, duration: reducedMotion() ? 0 : TWEEN_MS, easing: (t) => t });
    }
  }, [ready, followed]);

  useEffect(() => {
    if (!ready) return;

    // globals.css:157 apaga las transiciones CSS, pero no un bucle rAF sobre un
    // canvas: hay que respetarlo a mano.
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let stopped = false;

    const tick = () => {
      if (stopped) return;
      const t = motion.matches ? 1 : (Date.now() - tweenStart.current) / TWEEN_MS;
      latest.current = toFeatureCollection(
        interpolateFrames(previous.current, target.current, Math.min(t, 1), tracks),
      );
      paint();
      // Con el deslizamiento terminado no hace falta seguir repintando.
      frame = window.requestAnimationFrame(t < 1 && !document.hidden ? tick : idle);
    };

    const idle = () => {
      if (stopped) return;
      if (!document.hidden && Date.now() - tweenStart.current < TWEEN_MS) tick();
      else frame = window.requestAnimationFrame(idle);
    };

    tick();
    return () => {
      stopped = true;
      window.cancelAnimationFrame(frame);
    };
  }, [ready, paint, frames, tracks]);

  // El toque mira un cuadrado alrededor del dedo; el bus gana al paradero
  // porque se dibuja encima. Tocar el mapa vacío cierra la tarjeta.
  const onClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const map = event.target;
      const { x, y } = event.point;
      const box: [[number, number], [number, number]] = [
        [x - TAP_SLOP, y - TAP_SLOP],
        [x + TAP_SLOP, y + TAP_SLOP],
      ];
      const bus = map.queryRenderedFeatures(box, { layers: [BUS_LAYER] })[0];
      if (bus) {
        onSelect({ kind: "bus", key: String(bus.properties.key) });
        return;
      }
      const stop = map.queryRenderedFeatures(box, { layers: [STOP_LAYER] })[0];
      if (stop?.geometry.type === "Point") {
        const [lon, lat] = stop.geometry.coordinates;
        onSelect({ kind: "stop", key: String(stop.properties.key), name: String(stop.properties.name), lat, lon });
        return;
      }
      onSelect(null);
    },
    [onSelect],
  );
  const [cursor, setCursor] = useState("");

  // Buses y paraderos se dibujan al vuelo, uno por color de línea, la primera
  // vez que una capa los pide. Va en el ref y no en `onLoad` porque los
  // paraderos pueden pedirse antes de que el mapa termine de cargar; desde la
  // v6 un listener de `styleimagemissing` ya no alcanza a resolverlos. Al
  // cambiar de tema el mapa se remonta y se redibujan con el borde nuevo.
  const attachMap = useCallback(
    (ref: MapRef | null) => {
      mapRef.current = ref;
      const map = ref?.getMap();
      map?.setMissingStyleImageResolver(async (id) => {
        const image = map.hasImage(id) ? null : markerImage(id, theme);
        if (image) map.addImage(id, image, { pixelRatio: MARKER_PIXEL_RATIO });
      });
    },
    [theme],
  );

  const onLoad = useCallback(
    (event: MapLibreEvent) => {
      const map = event.target;
      // En pantallas estrechas MapLibre abre la atribución compacta y la deja
      // tapando el pie del mapa hasta el primer arrastre. Se pliega al cargar:
      // sigue a un toque en el botón (i).
      map
        .getContainer()
        .querySelector<HTMLElement>(".maplibregl-compact-show .maplibregl-ctrl-attrib-button")
        ?.click();
      map.setPaintProperty("background", "background-color", MAP_BACKDROP[theme]);
      setReady(true);
      paint();
    },
    [paint, theme],
  );

  // Reinyecta los datos cuando el estilo se recarga por su cuenta (por ejemplo
  // al recuperar la conexión): `setData` es imperativo y no lo repone React.
  const onStyleData = useCallback(() => paint(), [paint]);

  if (broken) {
    return (
      <p
        role="status"
        className="flex h-full items-center justify-center rounded-plate border border-dashed border-hairline-strong px-4 py-8 text-center text-ink-muted"
      >
        Tu dispositivo no puede mostrar el mapa. La lista de buses del panel
        sigue funcionando.
      </p>
    );
  }

  return (
    <Map
      // Remontar al cambiar de tema, en vez de dejar que `setStyle` cambie el
      // estilo en caliente: eso destruye sources y capas, y react-maplibre no
      // las repone (comprobado: el mapa se queda vacío mientras los datos
      // siguen llegando). El precio es volver a pedir los teselados, que en un
      // cambio de tema es algo que pasa una vez cada mucho.
      key={theme}
      ref={attachMap}
      mapStyle={STYLE_URLS[theme]}
      initialViewState={view}
      interactiveLayerIds={INTERACTIVE_LAYERS}
      onClick={onClick}
      onMouseEnter={() => setCursor("pointer")}
      onMouseLeave={() => setCursor("")}
      cursor={cursor}
      onDragStart={() => {
        if (follow) onFollowEnd();
      }}
      onMoveEnd={(event) => {
        // MapLibre deja `originalEvent` sin definir en movimientos programáticos,
        // así que fitBounds no se auto-bloquea.
        if (event.originalEvent) userMoved.current = true;
        const center = event.target.getCenter();
        setView({
          longitude: center.lng,
          latitude: center.lat,
          zoom: event.target.getZoom(),
        });
      }}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      // Un mapa 2D de buses no necesita inclinación, y la rotación accidental
      // con dos dedos desorienta más de lo que aporta.
      dragRotate={false}
      touchPitch={false}
      pitchWithRotate={false}
      renderWorldCopies={false}
      onLoad={onLoad}
      onStyleData={onStyleData}
      onError={(event) => {
        const message = event.error?.message ?? "";
        if (/webgl/i.test(message)) {
          setBroken(true);
          return;
        }
        // No tragarse el resto. MapLibre descarta una capa con el spec invalido
        // **sin lanzar**: solo emite este evento. Silenciarlo hace que la capa
        // simplemente no aparezca, sin ninguna pista de por que.
        if (process.env.NODE_ENV !== "production") console.warn("[mapa]", message);
      }}
      style={{ width: "100%", height: "100%" }}
    >
      <NavigationControl position="bottom-left" showCompass={false} />
      <ScaleControl position="bottom-left" unit="metric" />
      {/* Antes que los buses a propósito: MapLibre pinta en orden de alta, así
          que estas capas quedan debajo. Se montan siempre, aunque vacías: la
          geometría llega por red, y un Source condicional montaría sus capas
          después de las de buses y las taparía. */}
      <Source id={SHAPE_SOURCE_ID} type="geojson" data={shapeData}>
        {routeShapeLayers(theme).map((layer) => (
          <Layer key={layer.id} {...layer} />
        ))}
      </Source>
      <Source id={STOP_SOURCE_ID} type="geojson" data={stopData}>
        {routeStopLayers(theme, selection?.kind === "stop" ? selection.key : null).map((layer) => (
          <Layer key={layer.id} {...layer} />
        ))}
      </Source>
      <Source id={BUS_SOURCE_ID} type="geojson" data={EMPTY}>
        {busLayers(theme, selection?.kind === "bus" ? selection.key : null).map((layer) => (
          <Layer key={layer.id} {...layer} />
        ))}
      </Source>
      {position ? (
        <Source
          id={LOCATION_SOURCE_ID}
          type="geojson"
          data={{
            type: "Feature",
            geometry: { type: "Point", coordinates: [position.lon, position.lat] },
            properties: {},
          }}
        >
          {locationLayers().map((layer) => (
            <Layer key={layer.id} {...layer} />
          ))}
        </Source>
      ) : null}
    </Map>
  );
}
