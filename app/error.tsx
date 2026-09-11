"use client";

import { primaryButton, pageShell } from "@/lib/ui";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className={`${pageShell} py-16`}>
      <h1 className="font-display text-4xl font-bold tracking-tight">
        Algo se quedó a medias
      </h1>
      <p className="mt-3 max-w-[60ch] text-ink-muted">
        No se pudo cargar esta página. Si acabas de instalar el proyecto,
        revisa que las variables de Supabase estén en <code>.env.local</code>.
      </p>
      <p className="mt-3 max-w-[60ch] font-mono text-sm text-ink-faint">
        {error.message}
      </p>
      <button type="button" onClick={reset} className={`${primaryButton} mt-7`}>
        Volver a intentar
      </button>
    </div>
  );
}
