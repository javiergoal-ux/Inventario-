import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";

/**
 * Dirección de quien hace la petición, leída de la cabecera que indica `CLIENT_IP_HEADER`.
 * Debe ser una cabecera que el proxy del alojamiento sobrescriba siempre; si no, se podría falsificar.
 * Sin esa variable devuelve `null` y no se limita por dirección.
 */
export async function clientIp(): Promise<string | null> {
  const name = process.env.CLIENT_IP_HEADER;
  const value = name ? (await headers()).get(name)?.trim() : undefined;
  return value && isIP(value) ? value : null;
}
