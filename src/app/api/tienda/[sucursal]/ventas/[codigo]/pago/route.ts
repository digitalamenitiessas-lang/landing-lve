/**
 * POST /api/tienda/{sucursal}/ventas/{codigo}/pago  (header X-Venta-Token) → RespuestaLinkPago
 * Pide a la sucursal el link de Mercado Pago de esa venta. La vuelta es el ticket
 * (sin el token: queda guardado en el dispositivo).
 */
import type { NextRequest } from "next/server";
import { HEADER_TOKEN_VENTA, rutaTicket, type RespuestaLinkPago } from "@/lib/tienda/api-landing";
import { pedirLinkPago } from "@/lib/tienda/cliente";
import { permitir } from "@/lib/tienda/limite";
import { errorDeSucursal, errorLanding, ipDe, origenDe, SIN_CACHE, validarSucursal } from "../../../../_comun";

export const dynamic = "force-dynamic";

const CODIGO_REGEX = /^[A-Za-z0-9-]{3,40}$/;
const TOKEN_REGEX = /^[A-Za-z0-9_-]{32,128}$/;
const LIMITE_POR_IP = 10;
const VENTANA_MS = 10 * 60_000;
/** Dominio público de la landing (la vuelta de Mercado Pago tiene que ser https). */
const SITIO = (process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://")
  ? process.env.NEXT_PUBLIC_SITE_URL
  : "https://laviejaescuelabar.com.ar"
).replace(/\/+$/, "");
/** Solo se manda al cliente a un checkout de Mercado Pago. */
const HOSTS_MP = /(^|\.)(mercadopago\.com(\.ar)?|mercadolibre\.com(\.ar)?)$/;

export async function POST(req: NextRequest, ctx: RouteContext<"/api/tienda/[sucursal]/ventas/[codigo]/pago">) {
  const { sucursal: param, codigo } = await ctx.params;
  const sucursal = validarSucursal(param);
  if (sucursal instanceof Response) return sucursal;

  const ip = ipDe(req);
  if (!permitir(`pago:${ip}`, LIMITE_POR_IP, VENTANA_MS)) {
    return errorLanding(429, "demasiados_intentos", "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo.");
  }

  const token = req.headers.get(HEADER_TOKEN_VENTA)?.trim() ?? "";
  if (!CODIGO_REGEX.test(codigo) || !TOKEN_REGEX.test(token)) {
    return errorLanding(404, "no_encontrada", "No encontramos ese pedido.");
  }

  const volver = `${SITIO}${rutaTicket(sucursal, codigo)}?mp=1`;
  const r = await pedirLinkPago(sucursal, codigo, token, volver, {
    origen: origenDe(req),
    ipCliente: ip === "desconocida" ? undefined : ip,
  });
  if (!r.ok) return errorDeSucursal(r);

  let host = "";
  try {
    const u = new URL(r.data.url);
    host = u.protocol === "https:" ? u.hostname : "";
  } catch {
    /* host vacío */
  }
  if (!HOSTS_MP.test(host)) {
    console.error(`[tienda] sucursal=${sucursal} POST pago: link fuera de Mercado Pago (${host || "inválido"})`);
    return errorLanding(503, "sucursal_no_disponible", "No pudimos abrir Mercado Pago. Pagá por transferencia o probá en un rato.");
  }

  const body: RespuestaLinkPago = { ok: true, url: r.data.url };
  return Response.json(body, { headers: SIN_CACHE });
}
