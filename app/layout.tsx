import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { cookies } from "next/headers";

import { BottomNav } from "@/components/main-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { THEME_COOKIE, parseTheme, themeAttribute } from "@/lib/theme";

import "./globals.css";

// Barlow nace de la señalización vial, que es justo el vocabulario del
// corredor. La variante condensada queda para los números de ruta.
const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "LLEGO · Buses del corredor",
    template: "%s · LLEGO",
  },
  description:
    "Consulta las rutas del corredor y guarda las que usas todos los días.",
  applicationName: "LLEGO",
};

export const viewport: Viewport = {
  // Las pestañas de abajo se pegan al borde y suman la zona segura del iPhone.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3fc" },
    { media: "(prefers-color-scheme: dark)", color: "#17111f" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // La cookie de tema se lee en el servidor para que el HTML salga con el tema
  // ya resuelto. Las páginas de esta app dependen de la cookie del dispositivo,
  // así que ya se renderizan por request; leer esta no cuesta nada extra.
  const cookieStore = await cookies();
  const preference = parseTheme(cookieStore.get(THEME_COOKIE)?.value);

  return (
    <html
      lang="es"
      data-theme={themeAttribute(preference)}
      className={`${barlow.variable} ${barlowCondensed.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <SiteHeader themePreference={preference} />
        <main className="flex-1 pb-(--tabbar-h)">{children}</main>
        <SiteFooter />
        <BottomNav />
      </body>
    </html>
  );
}
