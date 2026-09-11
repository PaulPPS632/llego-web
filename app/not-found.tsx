import Link from "next/link";

import { pageShell, primaryButton } from "@/lib/ui";

export default function NotFound() {
  return (
    <div className={`${pageShell} py-16`}>
      <p className="route-number text-6xl leading-none text-ink-faint">404</p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
        Esta parada no existe
      </h1>
      <p className="mt-3 max-w-[60ch] text-ink-muted">
        La dirección que abriste no corresponde a ninguna página de LLEGO.
      </p>
      <Link href="/rutas" className={`${primaryButton} mt-7`}>
        Ir a las rutas
      </Link>
    </div>
  );
}
