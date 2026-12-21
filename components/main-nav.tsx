"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { MapIcon, RoutesIcon, StarIcon } from "@/components/icons";

const LINKS = [
  { href: "/mapa", label: "Mapa", Icon: MapIcon },
  { href: "/rutas", label: "Rutas", Icon: RoutesIcon },
  { href: "/favoritos", label: "Favoritos", Icon: StarIcon },
];

function useActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

/** Pestañas en la cabecera, solo a partir de tablet. */
export function MainNav({ className = "" }: { className?: string }) {
  const isActive = useActive();

  return (
    <nav aria-label="Principal" className={`items-center gap-1 ${className}`}>
      {LINKS.map(({ href, label }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-plate px-3 py-1.5 font-semibold transition-colors ${
              active
                ? "bg-brand-soft text-ink"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Pestañas abajo en el teléfono: es donde llega el pulgar con una sola mano,
 * que es como se mira el bus esperando en el paradero.
 */
export function BottomNav() {
  const isActive = useActive();

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      <ul className="grid grid-cols-3">
        {LINKS.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-15 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors ${
                  active ? "text-brand" : "text-ink-muted"
                }`}
              >
                <Icon className="size-6" filled={active} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
