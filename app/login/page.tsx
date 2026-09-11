import type { Metadata } from "next";

import { GoogleSignIn } from "@/app/login/google-sign-in";
import { safeNext } from "@/lib/redirects";
import { pageShell } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Entra con Google para guardar tus rutas.",
};

export default async function LoginPage(props: PageProps<"/login">) {
  const params = await props.searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? params.error : null;

  return (
    <div className={`${pageShell} flex justify-center py-12 sm:py-20`}>
      <div className="w-full max-w-md">
        <h1 className="font-display text-4xl font-bold tracking-tight">
          Entra para guardar tus rutas
        </h1>
        <p className="mt-2 text-ink-muted">
          Consultar el corredor no necesita cuenta. La cuenta sirve para que tus
          rutas guardadas te sigan en cualquier dispositivo.
        </p>

        <div className="mt-8">
          <GoogleSignIn next={next} />
        </div>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-plate border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-ink"
          >
            No se pudo completar el inicio de sesión: {error}
          </p>
        )}

        <p className="mt-8 text-sm text-ink-muted">
          LLEGO guarda tu nombre, tu correo y tu foto de Google para
          identificarte, y las rutas que marques. Nada más.
        </p>
      </div>
    </div>
  );
}
