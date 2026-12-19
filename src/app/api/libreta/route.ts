/**
 * POST /api/libreta { accion, ... } — "Mi libreta" del navegador a la landing.
 * La landing agrega el secreto, la IP y el navegador reales, y guarda la sesión
 * en una cookie httpOnly (el token nunca queda al alcance de JavaScript).
 */
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import QRCode from "qrcode";
import { permitir } from "@/lib/tienda/limite";
import { COOKIE_LIBRETA, llamarLibreta, VIDA_COOKIE_S } from "@/lib/libreta/servidor";
import { errorLanding, ipDe, SIN_CACHE } from "../tienda/_comun";

export const dynamic = "force-dynamic";

const ACCIONES = new Set(["pedir_codigo", "entrar", "libreta", "qr", "aceptar", "contenido", "redes", "push_clave", "push_alta", "push_baja", "push_prueba", "salir", "planes", "alta_club", "club_suscribir", "club_cancelar", "club_sincronizar", "club_cumple", "club_dni", "eventos", "inscribir", "carta_gustos", "gustos", "leido", "mails"]);

function deOtroSitio(req: NextRequest): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return true;
  const origin = req.headers.get("origin");
  if (origin === null) return false;
  try {
    const host = new URL(origin).host.toLowerCase();
    const propios = [req.headers.get("x-forwarded-host"), req.headers.get("host"), req.nextUrl.host];
    return !propios.some((h) => h !== null && h.split(",")[0]?.trim().toLowerCase() === host);
  } catch {
    return true;
  }
}

export async function POST(req: NextRequest) {
  if (deOtroSitio(req) || !req.headers.get("content-type")?.includes("application/json")) {
    return errorLanding(403, "solicitud_rechazada", "No pudimos procesar el pedido.");
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const accion = typeof body?.accion === "string" ? body.accion : "";
  if (!body || !ACCIONES.has(accion)) return errorLanding(400, "datos_invalidos", "Pedido inválido.");

  const ip = ipDe(req);
  if (accion === "pedir_codigo" && !permitir(`libreta-codigo:${ip}`, 6, 15 * 60_000)) {
    return errorLanding(429, "demasiados_intentos", "Pediste muchos códigos. Esperá unos minutos.");
  }
  if (accion === "alta_club" && !permitir(`libreta-alta:${ip}`, 5, 60 * 60_000)) {
    return errorLanding(429, "demasiados_intentos", "Hiciste varias altas seguidas. Probá más tarde.");
  }
  if (accion === "entrar" && !permitir(`libreta-entrar:${ip}`, 15, 15 * 60_000)) {
    return errorLanding(429, "demasiados_intentos", "Muchos intentos. Esperá unos minutos.");
  }
  if (!permitir(`libreta:${ip}`, 240, 10 * 60_000)) {
    return errorLanding(429, "demasiados_intentos", "Muchos pedidos seguidos. Esperá un momento.");
  }

  const jar = await cookies();
  const token = jar.get(COOKIE_LIBRETA)?.value ?? null;
  const r = await llamarLibreta(body, { token, ip, ua: req.headers.get("user-agent") });

  if (accion === "entrar" && r.status === 200 && typeof r.json.token === "string") {
    jar.set(COOKIE_LIBRETA, r.json.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: VIDA_COOKIE_S,
    });
    return Response.json({ ok: true }, { headers: SIN_CACHE });
  }
  if (accion === "salir" || (r.status === 401 && r.json.codigo === "sin_sesion")) {
    jar.delete(COOKIE_LIBRETA);
  } else if (accion === "libreta" && token && r.status === 200) {
    // Renueva la cookie en cada visita: mientras la abra alguna vez al año, no tiene que volver a entrar.
    jar.set(COOKIE_LIBRETA, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: VIDA_COOKIE_S,
    });
  }
  if (accion === "qr" && r.status === 200) {
    const qr = r.json.qr as { payload: string; codigo: string; vence_en: number; bloqueo: string | null };
    const svg = await QRCode.toString(qr.payload, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1e1a15", light: "#ffffff" } });
    return Response.json({ ok: true, svg, codigo: qr.codigo, vence_en: qr.vence_en, bloqueo: qr.bloqueo }, { headers: SIN_CACHE });
  }
  if (r.status >= 400) {
    return Response.json({ ok: false, error: r.json.error ?? "Tuvimos un problema.", codigo: r.json.codigo ?? "error" }, { status: r.status, headers: SIN_CACHE });
  }
  return Response.json({ ok: true, ...r.json }, { headers: SIN_CACHE });
}
