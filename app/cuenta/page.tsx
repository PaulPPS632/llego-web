import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { signOut } from "@/app/auth/actions";
import { Avatar } from "@/components/avatar";
import { getSessionUser } from "@/lib/auth";
import { listFavoriteRouteIds } from "@/lib/routes";
import { pageShell, secondaryButton } from "@/lib/ui";
import { plural } from "@/lib/route-model";

export const metadata: Metadata = {
  title: "Cuenta",
  description: "Tu cuenta de LLEGO.",
};

export default async function AccountPage() {
  const user = await getSessionUser();
  // proxy.ts ya redirige sin sesión; esto cubre el caso de que la sesión caiga
  // entre el proxy y el render.
  if (!user) redirect("/login?next=/cuenta");

  const favoriteIds = await listFavoriteRouteIds();

  return (
    <div className={`${pageShell} py-8 sm:py-10`}>
      <h1 className="font-display text-4xl font-bold tracking-tight">Cuenta</h1>

      <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-hairline pt-6">
        <Avatar user={user} size={56} />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">
            {user.fullName ?? "Sin nombre en Google"}
          </p>
          <p className="truncate text-ink-muted">{user.email}</p>
        </div>
      </div>

      <dl className="mt-6 flex flex-col gap-3 border-t border-hairline pt-6">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-muted">Rutas guardadas</dt>
          <dd className="font-semibold">
            {plural(favoriteIds.size, "ruta", "rutas")}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-muted">Inicio de sesión</dt>
          <dd className="font-semibold">Google</dd>
        </div>
      </dl>

      <form action={signOut} className="mt-8 border-t border-hairline pt-6">
        <button type="submit" className={secondaryButton}>
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}
