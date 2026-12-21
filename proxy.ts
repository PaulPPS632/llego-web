import { NextResponse, type NextRequest } from "next/server";

import { DEVICE_COOKIE, isDeviceId } from "@/lib/device";

/** El máximo que respetan los navegadores. */
const MAX_AGE = 60 * 60 * 24 * 400;

/**
 * Da a cada navegador su UUID anónimo la primera vez que llega. Se escribe
 * también en la request para que el render que viene detrás ya lo vea.
 */
export function proxy(request: NextRequest) {
  if (isDeviceId(request.cookies.get(DEVICE_COOKIE)?.value)) return NextResponse.next();

  const id = crypto.randomUUID();
  request.cookies.set(DEVICE_COOKIE, id);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(DEVICE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
  return response;
}

export const config = {
  matcher: [
    // Solo páginas: ni los Route Handlers de api/ ni los estáticos necesitan la cookie.
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|webmanifest)$).*)",
  ],
};
