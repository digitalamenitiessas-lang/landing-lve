/**
 * POST /api/tienda/{sucursal}/envio  (body: { direccion }) → RespuestaCotizacion
 * Cuánto sale el envío a esa dirección (sucursales con envío por distancia).
 * Es solo para mostrarlo: al crear la venta la sucursal lo vuelve a calcular.
 * No se loguea la dirección.
 */
import type { NextRequest } from "next/server";
import type { RespuestaCotizacion } from "@/lib/tienda/api-landing";
import { cotizarEnvio } from "@/lib/tienda/cliente";
import { permitir } from "@/lib/tienda/limite";
import { errorDeSucursal, errorLanding, ipDe, origenDe, SIN_CACHE, validarSucursal } from "../../_comun";

export const dynamic = "force-dynamic";

const LIMITE_POR_IP = 20;
const VENTANA_MS = 10 * 60_000;

export async function POST(req: NextRequest, ctx: RouteContext<"/api/tienda/[sucursal]/envio">) {
  const sucursal = validarSucursal((await ctx.params).sucursal);
  if (sucursal instanceof Response) return sucursal;

  if (!permitir(`envio:${ipDe(req)}`, LIMITE_POR_IP, VENTANA_MS)) {
    return errorLanding(429, "demasiados_intentos", "Probaste muchas direcciones seguidas. Esperá unos minutos.");
  }

  const body = (await req.json().catch(() => null)) as { direccion?: unknown } | null;
  const direccion = typeof body?.direccion === "string" ? body.direccion.trim().replace(/\s+/g, " ") : "";
  if (direccion.length < 5 || direccion.length > 200) {
    return errorLanding(400, "datos_invalidos", "Escribí la dirección de entrega: calle, número y barrio.", "direccion");
  }

  const r = await cotizarEnvio(sucursal, direccion, { origen: origenDe(req) });
  if (!r.ok) return errorDeSucursal(r);
  const respuesta: RespuestaCotizacion = { ok: true, cotizacion: r.data };
  return Response.json(respuesta, { headers: SIN_CACHE });
}
