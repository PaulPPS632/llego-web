import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/logo";
import { MainNav } from "@/components/main-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSessionUser } from "@/lib/auth";
import type { ThemePreference } from "@/lib/theme";

export async function SiteHeader({
  themePreference,
}: {
  themePreference: ThemePreference;
}) {
  const user = await getSessionUser();

  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-paper/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <Link
          href="/"
          className="order-1 rounded-plate"
          aria-label="LLEGO, inicio"
        >
          <Logo className="text-[1.375rem] leading-none" />
        </Link>

        <MainNav className="order-3 basis-full sm:order-2 sm:mr-auto sm:basis-auto" />

        <div className="order-2 ml-auto flex items-center gap-2 sm:order-3 sm:ml-0">
          <ThemeToggle preference={themePreference} />
          {user ? (
            <Link
              href="/cuenta"
              className="flex items-center gap-2 rounded-plate py-1 pr-1 pl-2 transition-colors hover:bg-surface-muted"
            >
              <span className="hidden max-w-[10rem] truncate font-semibold sm:inline">
                {user.fullName ?? user.email}
              </span>
              <Avatar user={user} />
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-8 items-center rounded-plate bg-brand px-3 font-semibold text-on-brand transition-colors hover:bg-brand-strong"
            >
              Entrar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
