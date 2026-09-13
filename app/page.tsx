import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { lineHref } from "@/lib/route-filter";
import { groupByLine, plural } from "@/lib/route-model";
import { listRoutes } from "@/lib/routes";
import { pageShell, primaryButton, secondaryButton } from "@/lib/ui";

const FACTS = [
  { label: "Rutas en servicio", value: "31" },
  { label: "Sentidos por ruta", value: "2" },
  { label: "Refresco de posiciones", value: "20 s" },
];

export default async function HomePage() {
  const [user, routes] = await Promise.all([getSessionUser(), listRoutes()]);
  const groups = groupByLine(routes);

  return (
    // El héroe se centra en el alto libre para que la portada no quede con un
    // hueco muerto debajo en pantallas altas.
    <div
      className={`${pageShell} flex min-h-[calc(100svh-12rem)] items-center py-12 sm:py-16`}
    >
      <div className="grid w-full items-center gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <div>
          <h1 className="font-display text-[clamp(3rem,11vw,5.5rem)] leading-[0.92] font-bold tracking-tight">
            ¿Ya viene
            <br />
            tu bus?
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg text-ink-muted">
            LLEGO sigue en vivo a los buses del corredor y te muestra dónde
            están, ruta por ruta y sentido por sentido. No hay nada que
            instalar.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/rutas" className={primaryButton}>
              Ver las rutas
            </Link>
            {user ? (
              <Link href="/favoritos" className={secondaryButton}>
                Tus rutas guardadas
              </Link>
            ) : (
              <Link href="/login" className={secondaryButton}>
                Entrar con Google
              </Link>
            )}
          </div>

          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-x-6 border-t border-hairline pt-5">
            {FACTS.map(({ label, value }) => (
              <div key={label}>
                <dd className="route-number text-3xl leading-none text-ink">
                  {value}
                </dd>
                <dt className="mt-1.5 text-sm text-ink-muted">{label}</dt>
              </div>
            ))}
          </dl>
        </div>

        {/* El tablero de líneas: el primer corte que hace cualquiera al buscar
            su bus es la línea, no la ruta suelta. */}
        <aside aria-labelledby="lineas" className="lg:pt-3">
          <h2
            id="lineas"
            className="font-display text-xl font-semibold tracking-wide"
          >
            Empieza por tu línea
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Entras al listado con esa línea ya filtrada.
          </p>
          <ul className="mt-3">
            {groups.map(({ line, routes: lineRoutes }) => (
              <li key={line.id}>
                <Link
                  href={lineHref(line.id)}
                  className="flex items-stretch gap-3 border-b border-hairline py-3 transition-colors hover:bg-surface-muted"
                >
                  <span
                    aria-hidden
                    className="w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: line.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">{line.name}</span>
                      <span className="shrink-0 text-sm text-ink-muted">
                        {plural(lineRoutes.length, "ruta", "rutas")}
                      </span>
                    </span>
                    <span className="route-number mt-1 line-clamp-2 block text-sm font-semibold text-ink-faint">
                      {lineRoutes.map((route) => route.id).join("  ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
