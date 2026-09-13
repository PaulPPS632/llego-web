/**
 * Copia el worker de MapLibre a public/maplibre/.
 *
 * Desde la v6 el paquete es ESM y resuelve su worker a partir de
 * `import.meta.url`, que en un bundle apunta al chunk generado y no a
 * node_modules. El archivo no llegaría nunca, así que se sirve desde public/ y
 * se le indica la ruta con `setWorkerUrl` (ver components/map-canvas.tsx).
 *
 * Los dos archivos van juntos: el worker importa `./maplibre-gl-shared.mjs` de
 * forma relativa, así que tienen que quedar en la misma carpeta.
 */
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const FILES = ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"];

const require = createRequire(import.meta.url);
const distDir = dirname(require.resolve("maplibre-gl/dist/maplibre-gl.mjs"));
const targetDir = join(process.cwd(), "public", "maplibre");

await mkdir(targetDir, { recursive: true });
await Promise.all(
  FILES.map((name) => copyFile(join(distDir, name), join(targetDir, name))),
);

console.log(`maplibre: ${FILES.length} archivos copiados a public/maplibre/`);
