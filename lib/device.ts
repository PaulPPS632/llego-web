/**
 * La web no tiene cuentas: cada navegador se identifica con un UUID anónimo en
 * esta cookie, y con él guarda sus favoritos en el backend. La crea proxy.ts.
 */
export const DEVICE_COOKIE = "llego_dispositivo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isDeviceId(value: string | undefined): value is string {
  return value !== undefined && UUID.test(value);
}
