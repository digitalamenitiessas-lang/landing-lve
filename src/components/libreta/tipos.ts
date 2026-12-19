/** Lo que devuelve Santa Fe para "Mi libreta" (espejo de lib/egresados/tipos.ts de la Sala de Profes). */

export type TipoCanje = "carta" | "menu" | "cafe" | "producto" | "otro" | "bienvenida" | "cuarto" | "box" | "cumple" | "regalo";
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
  comunidad?: Comunidad;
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
  /** Solo egresados del Club. */
  club?: BeneficiosClub | null;
  /** Estrellitas (puntos del Club) y El Kiosco. */
  estrellitas?: Estrellitas | null;
};

/* --- Estrellitas y El Kiosco --- */
export type TipoMovEstrellitas = "compra" | "bienvenida" | "extra" | "canje" | "ajuste";
export const NOMBRE_MOV: Record<TipoMovEstrellitas, string> = {
  compra: "Compra",
  bienvenida: "Bienvenida",
  extra: "Regalo",
  canje: "Canje en El Kiosco",
  ajuste: "Ajuste",
};
export type ItemKiosco = {
  id: string;
  nombre: string;
  descripcion: string;
  productos: { id: string; nombre: string }[];
  estrellitas: number;
};
export type MovEstrellitas = {
  id: string;
  tipo: TipoMovEstrellitas;
  cantidad: number;
  detalle: string | null;
  sucursal: Sucursal | null;
  anulado: boolean;
  created_at: string;
};
export const LECHES = ["Entera", "Descremada", "Deslactosada", "Almendras"] as const;
export type Leche = (typeof LECHES)[number];
export type Gustos = {
  favoritos: { id: string; nombre: string }[];
  leche: Leche | null;
  dulce_salado: "dulce" | "salado" | "los dos" | null;
  nota: string | null;
  actualizado_at: string | null;
};
export type SugerenciaKiosco = {
  item_id: string;
  item: string;
  producto: string | null;
  estrellitas: number;
  faltan: number;
  texto: string;
  motivo: string | null;
};
export type Estrellitas = {
  saldo: number;
  proximo_vence: { fecha: string; cantidad: number } | null;
  movimientos: MovEstrellitas[];
  kiosco: ItemKiosco[];
  reglas: { activo: boolean; pesos_por_estrellita: number; bienvenida: number; finde_doble: boolean; cumple_doble: boolean; vence_meses: number; multiplicador: number; plan: PlanId };
  cumple_mes?: string | null;
  favoritos?: { nombre: string; veces: number; elegido: boolean }[];
  gustos?: Gustos | null;
  sugerencias?: SugerenciaKiosco[];
};
export type PlatoCarta = { id: string; nombre: string; categoria: string };

export const NOMBRE_CANJE: Record<TipoCanje, string> = {
  carta: "Plato a la carta",
  menu: "Menú del día",
  cafe: "Café",
  producto: "Producto",
  otro: "Otro",
  bienvenida: "Café de bienvenida",
  cuarto: "1/4 de café",
  box: "Box dulce",
  cumple: "Regalo de cumpleaños",
  regalo: "Regalo del plan",
};

/* --- Club LVE (egresados con plan) --- */
export type PlanId = "gratis" | "premium" | "gold";
export type PlanClub = {
  id: PlanId;
  nombre: string;
  lema: string;
  precio: number;
  cafes_mes: number;
  cafes_dia?: number;
  cafe_detalle?: string;
  /** Lugares de socios fundadores que quedan (null o ausente = sin tope). */
  quedan?: number | null;
  cuarto_mes: number;
  cuarto_detalle: string;
  box_mes: number;
  descuento_cuarto: number;
  descuento_salon: number;
  descuento_llevar?: boolean;
  descuento_efectivo?: boolean;
  descuento_cuarto_efectivo?: boolean;
  extras: string[];
  cumple?: string;
  regalo?: string;
  regalo_mes?: number;
};
export type EventoClub = {
  id: string;
  tipo: "curso" | "cata" | "evento";
  titulo: string;
  descripcion: string;
  fecha: string;
  duracion_min: number;
  sucursal: Sucursal;
  cupo: number;
  inscriptos: number;
  precio: number;
  inscripto: boolean;
};
export type Cupo = { incluidos: number; usados: number; quedan: number };
export type BeneficiosClub = {
  plan: PlanClub;
  plan_hasta: string | null;
  mes: string;
  bienvenida: boolean;
  cafes: Cupo;
  ciclo?: { desde: string; renueva: string; renueva_texto: string };
  cafes_por?: "dia" | "mes";
  cafes_del_mes?: number;
  cuarto: Cupo;
  box: Cupo;
  descuentos: string[];
  extras: string[];
  suscripcion: { id: string; plan: PlanId; monto: number; estado: "pendiente" | "activa" | "pausada" | "cancelada"; proximo_cobro: string | null; ultimo_cobro: string | null; cobro_fallido?: boolean } | null;
  cobro_disponible: boolean;
  dni_cargado?: boolean;
  cumple?: { regalo: string; fecha: string | null; disponible: boolean; usado: boolean };
  regalo?: { texto: string; desde_cobro: number; cobros: number; disponible: boolean; entregado: boolean } | null;
};

export function pesos(n: number) {
  return `$${Math.round(n).toLocaleString("es-AR")}`;
}

/** Lista de beneficios de un plan, en el orden en que se venden. */
export function beneficiosDePlan(p: PlanClub): string[] {
  const b: string[] = [];
  const cuales = p.cafe_detalle ? ` (${p.cafe_detalle.toLowerCase()})` : "";
  if (p.cafes_dia) b.push(`${p.cafes_dia === 1 ? "Un café gratis todos los días" : `${p.cafes_dia} cafés gratis todos los días`} en el salón${cuales}`);
  else if (p.cafes_mes) b.push(`${p.cafes_mes === 1 ? "Un café gratis todos los meses" : `${p.cafes_mes} cafés gratis por mes`} en el salón${cuales}`);
  else if (p.id === "gratis") b.push("Café de bienvenida gratis");
  if (p.cuarto_mes) b.push(`${p.cuarto_mes === 1 ? "1/4" : `${p.cuarto_mes} cuartos`} de café para llevar${p.cuarto_detalle ? ` (${p.cuarto_detalle.toLowerCase()})` : ""}`);
  if (p.box_mes) b.push(`${p.box_mes === 1 ? "Box dulce" : `${p.box_mes} box dulces`} todos los meses`);
  if (p.descuento_salon) b.push(`${p.descuento_salon}% de descuento en el salón${p.descuento_llevar ? " y para llevar" : ""}${p.descuento_efectivo ? ", pagando en efectivo" : ""}`);
  if (p.descuento_cuarto) b.push(`${p.descuento_cuarto}% en cuartos de café para llevar${p.descuento_cuarto_efectivo ? ", pagando en efectivo" : ""}`);
  if (p.regalo && p.regalo_mes) b.push(p.regalo_mes === 1 ? `${p.regalo} de regalo el primer mes` : `${p.regalo} de regalo desde el ${p.regalo_mes}° mes`);
  if (p.cumple) b.push(`${p.cumple} 🎂`);
  return [...b, ...p.extras.filter((x) => !b.includes(x))];
}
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

/** Plan pago elegido en /club: la libreta lo lee al entrar y abre el pago. */
export const CLAVE_PLAN = "lve_club_plan";

/* ------------------------------------------------------------------ */
/* Comunidad: mensajes del Club, racha y Traé un amigo                 */
/* ------------------------------------------------------------------ */

export type ItemBandeja = { id: string; titulo: string; cuerpo: string; url: string | null; leido: boolean; fecha: string; del_equipo: boolean };
export type Racha = { semanas: number; esta_semana: boolean; meta: number; faltan: number; premio: number };
export type Amigos = { enlace: string; invitados: number; vinieron: number; premio: number };
export type Comunidad = {
  bandeja: { items: ItemBandeja[]; sin_leer: number } | null;
  fidelidad: { racha: Racha | null; amigos: Amigos | null; premio_avisos: number; avisos_premiados: boolean } | null;
  mails: boolean;
};
