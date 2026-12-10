/**
 * "Mi libreta" (Egresados LVE): el servidor de la landing habla con Santa Fe,
 * que es la dueña del padrón (vale para las dos sucursales). Mismo secreto y
 * URL que la tienda de Santa Fe. El navegador nunca ve el secreto: la sesión del
 * abanderado vive en una cookie httpOnly de la landing.
 */
import "server-only";

export const COOKIE_LIBRETA = "lve_libreta";
/** 400 días: el máximo que aceptan los navegadores. Se renueva en cada visita, así no se sale nunca. */
export const VIDA_COOKIE_S = 400 * 24 * 60 * 60;

export type RespuestaCentral = { status: number; json: Record<string, unknown> };

export async function llamarLibreta(
  body: Record<string, unknown>,
  opts: { token?: string | null; ip?: string; ua?: string | null } = {},
): Promise<RespuestaCentral> {
  const base = process.env.SUCURSAL_SANTA_FE_API_URL?.trim().replace(/\/+$/, "");
  const secreto = process.env.SUCURSAL_SANTA_FE_API_SECRET?.trim();
  if (!base || !secreto) {
    console.error("[libreta] falta SUCURSAL_SANTA_FE_API_URL o _API_SECRET");
    return { status: 503, json: { error: "La libreta no está disponible en este momento.", codigo: "no_disponible" } };
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secreto}`,
    "X-Contrato-Version": "1",
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (opts.token) headers["X-Libreta-Token"] = opts.token;
  if (opts.ip) headers["X-Cliente-IP"] = opts.ip;
  if (opts.ua) headers["X-Cliente-UA"] = opts.ua.slice(0, 300);
  try {
    const res = await fetch(`${base}/api/egresados/publico`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!json) return { status: 503, json: { error: "La libreta no está disponible en este momento.", codigo: "no_disponible" } };
    if (res.status === 401 && json.codigo === "no_autorizado") {
      console.error("[libreta] Santa Fe rechazó el secreto");
      return { status: 503, json: { error: "La libreta no está disponible en este momento.", codigo: "no_disponible" } };
    }
    return { status: res.status, json };
  } catch (e) {
    console.error(`[libreta] ${String(body.accion)}: ${e instanceof Error ? e.name : "Error"}`);
    return { status: 503, json: { error: "No pudimos conectarnos. Probá de nuevo en un ratito.", codigo: "no_disponible" } };
  }
}
