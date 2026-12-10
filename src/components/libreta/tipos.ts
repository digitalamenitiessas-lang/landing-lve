/** Lo que devuelve Santa Fe para "Mi libreta" (espejo de lib/egresados/tipos.ts de la Sala de Profes). */

export type TipoCanje = "carta" | "menu" | "cafe" | "producto" | "otro";
export type Sucursal = "santa-fe" | "24-de-septiembre";
export type Disp = { disponible: boolean; motivo: string | null };
export type Canje = { id: string; tipo: TipoCanje; detalle: string | null; sucursal: Sucursal; acompanante: boolean; created_at: string };
export type Contenido = {
  id: string;
  estado: "pendiente" | "enviado" | "aprobado" | "rechazado" | "vencido" | "perdonado";
  vence_at: string;
  link: string | null;
  nota: string | null;
  canje: { tipo: TipoCanje; sucursal: Sucursal; fecha: string } | null;
};
export type TarjetaRed = {
  red: "instagram" | "tiktok";
  usuario: string;
  url: string;
  nombre: string | null;
  foto_url: string | null;
  seguidores: number | null;
  seguidos: number | null;
  publicaciones: number | null;
  profesional: boolean | null;
  error: string | null;
  actualizado_at: string | null;
};
export type VerificacionCorta = { estado: "ok" | "revisar" | "sin_verificar"; motivo: string };
export type DatosLibreta = {
  perfil: {
    numero?: number;
    desde?: string;
    nombre: string;
    tipo: "abanderado" | "egresado";
    estado: "invitado" | "activo" | "suspendido" | "baja";
    motivo_estado: string | null;
    instagram: string | null;
    foto_url: string | null;
    vence_el: string | null;
  };
  reglamento_pendiente: { version: number; titulo: string; texto: string; hash: string } | null;
  sin_reglamento: boolean;
  aceptacion: { version: number; titulo: string; texto: string; hash: string; aceptado_at: string; nombre_firmado: string } | null;
  hoy: { carta: Disp; menu: Disp };
  permiso_hoy: { acompanante: string | null } | null;
  contenidos: Contenido[];
  historial: Canje[];
  horas_contenido: number;
  vencidas_para_suspender: number;
  /** Redes (vienen si Santa Fe ya tiene la migración de redes). */
  redes?: TarjetaRed[];
  tiktok?: string | null;
  verificaciones?: Record<string, VerificacionCorta>;
  publicacion_mes?: { hecha: boolean; fecha: string | null; permalink: string | null };
};

export const NOMBRE_CANJE: Record<TipoCanje, string> = {
  carta: "Plato a la carta",
  menu: "Menú del día",
  cafe: "Café",
  producto: "Producto",
  otro: "Otro",
};
export const SUCURSAL: Record<Sucursal, string> = { "santa-fe": "Santa Fe", "24-de-septiembre": "24 de Septiembre" };
export const TZ = "America/Argentina/Buenos_Aires";

export function fechaHora(iso: string) {
  return new Date(iso).toLocaleString("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
export function fecha(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
export function faltan(iso: string) {
  const h = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 3_600_000));
  return h < 1 ? "menos de 1 hora" : h === 1 ? "1 hora" : `${h} horas`;
}

export async function llamar<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/libreta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; codigo?: string };
  if (!res.ok) {
    const e = new Error(json.error ?? "Tuvimos un problema. Probá de nuevo.") as Error & { codigo?: string };
    e.codigo = json.codigo;
    throw e;
  }
  return json;
}

/** Vibración corta, si el teléfono la tiene. */
export function vibrar(patron: number | number[]) {
  try {
    navigator.vibrate?.(patron);
  } catch {
    /* sin vibración */
  }
}
