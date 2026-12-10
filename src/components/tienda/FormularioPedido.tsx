"use client";

import clsx from "clsx";
import {
  ArrowRight,
  Bike,
  Check,
  CircleAlert,
  Clock,
  LoaderCircle,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Tag,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  INSTAGRAM_URL,
  SUCURSALES,
  esSucursalId,
  getSucursal,
  type SucursalId,
} from "@/config/sucursales";
import { formatPesos } from "@/lib/formato";
import { guardarVenta, leerPedido } from "@/lib/mis-pedidos";
import {
  EVENTO_ELEGIR_SUCURSAL,
  rutaTicket,
  type CatalogoPublico,
  type CrearVentaLandingBody,
  type DetalleElegirSucursal,
  type RespuestaCatalogo,
  type RespuestaCotizacion,
  type RespuestaCrearVenta,
} from "@/lib/tienda/api-landing";
import { CatalogoSchema, ClienteSchema, type Opcion, type Producto } from "@/lib/tienda/contrato";

import {
  MENSAJE_SIN_CONEXION,
  CLAVE_REPETIR,
  borrarDatosRecordados,
  campoDelServidor,
  cantidadMaxima,
  elegirProducto,
  etiquetaValor,
  guardarDatosRecordados,
  leerDatosRecordados,
  etiquetaPromo,
  mejorPromo,
  descuentoTransferencia,
  precioConTransferencia,
  mensajeDeError,
  promosDe,
  normalizarOpciones,
  resumenPromo,
  nuevaClave,
  senalConTimeout,
  valoresVisibles,
  type CampoDato,
  type CampoForm,
  type ErroresCampo,
  type LineaEstimada,
  type PedidoParaRepetir,
} from "./pedido";
import OtrosProductos, { campoOpcionExtra } from "./OtrosProductos";

const CODIGO_REGEX = /^[A-Z0-9-]{3,30}$/;

/** Solo se llama dentro del envío (no durante el render). */
const ahora = () => Date.now();

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */

const CatalogoPublicoSchema = CatalogoSchema.omit({ version: true, pago: true, whatsapp: true });

type EstadoCatalogo =
  | { estado: "cargando" }
  | { estado: "listo"; catalogo: CatalogoPublico }
  | { estado: "error"; mensaje: string };

/** Tope para el GET del catálogo: pasado este tiempo se trata como sin conexión. */
const TIMEOUT_CATALOGO_MS = 15_000;
/** Tope para el POST de la venta: margen sobre el arranque en frío + los 8 s hacia la sucursal. */
const TIMEOUT_VENTA_MS = 20_000;

async function pedirCatalogo(id: SucursalId, fresco = false): Promise<EstadoCatalogo> {
  const corte = senalConTimeout(TIMEOUT_CATALOGO_MS);
  try {
    // Después de un 409 (cambió precio o stock) hay que saltear la caché del CDN y del navegador.
    const url = fresco ? `/api/tienda/${id}/catalogo?fresco=${Date.now()}` : `/api/tienda/${id}/catalogo`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: corte.signal,
      cache: fresco ? "no-store" : "default",
    });
    const json = (await res.json().catch(() => null)) as RespuestaCatalogo | null;
    if (corte.signal.aborted) return { estado: "error", mensaje: MENSAJE_SIN_CONEXION };
    if (json?.ok) {
      const leido = CatalogoPublicoSchema.safeParse(json.catalogo);
      if (leido.success) return { estado: "listo", catalogo: leido.data };
      return { estado: "error", mensaje: mensajeDeError("sucursal_no_disponible") };
    }
    return {
      estado: "error",
      mensaje: mensajeDeError(json?.codigo ?? "sucursal_no_disponible", json?.error),
    };
  } catch {
    return { estado: "error", mensaje: MENSAJE_SIN_CONEXION };
  } finally {
    corte.limpiar();
  }
}

/* ------------------------------------------------------------------ */
/* Validación (misma regla que ClienteSchema del contrato)             */
/* ------------------------------------------------------------------ */

type Datos = Record<CampoDato, string>;
const DATOS_VACIOS: Datos = { nombre: "", telefono: "", email: "", nota: "", direccion: "", referencias: "" };

function primerMensaje(
  resultado: { success: true } | { success: false; error: { issues: { code: string; message: string }[] } },
  muyLargo: string,
): string | undefined {
  if (resultado.success) return undefined;
  const issue = resultado.error.issues[0];
  if (!issue) return undefined;
  return issue.code === "too_big" ? muyLargo : issue.message;
}

function validarCampo(campo: CampoDato, valor: string): string | undefined {
  const limpio = valor.trim();
  switch (campo) {
    case "nombre":
      return primerMensaje(ClienteSchema.shape.nombre.safeParse(valor), "Es muy largo: hasta 80 letras");
    case "telefono":
      if (!limpio) return "Dejanos tu WhatsApp o teléfono para avisarte";
      return primerMensaje(ClienteSchema.shape.telefono.safeParse(valor), "Revisá el teléfono");
    case "email":
      if (!limpio) return undefined;
      return primerMensaje(ClienteSchema.shape.email.safeParse(limpio), "Revisá el email");
    case "nota":
      return limpio.length > 300 ? "La nota puede tener hasta 300 caracteres" : undefined;
    case "direccion":
      if (limpio.length < 5) return "Escribí la dirección: calle, número y barrio";
      return limpio.length > 200 ? "Es muy larga: hasta 200 caracteres" : undefined;
    case "referencias":
      return limpio.length > 200 ? "Hasta 200 caracteres" : undefined;
  }
}

/** Opciones elegidas en texto: "En grano · Sin azúcar". */
function detalleDe(producto: Producto, elegidas: Record<string, string>): string {
  return producto.opciones
    .map((o) => (elegidas[o.id] ? etiquetaValor(o, elegidas[o.id]!) : null))
    .filter((x): x is string => Boolean(x))
    .join(" · ");
}

/* ------------------------------------------------------------------ */
/* Estética de hoja de cuaderno                                        */
/* ------------------------------------------------------------------ */

const HOJA: CSSProperties = {
  backgroundColor: "var(--color-papel-claro)",
  backgroundImage: [
    "linear-gradient(to right, transparent var(--margen), rgb(214 64 44 / 0.5) var(--margen), rgb(214 64 44 / 0.5) calc(var(--margen) + 2px), transparent calc(var(--margen) + 2px))",
    "repeating-linear-gradient(to bottom, transparent 0, transparent calc(2rem - 1px), rgb(125 179 227 / 0.38) calc(2rem - 1px), rgb(125 179 227 / 0.38) 2rem)",
  ].join(", "),
  backgroundPosition: "0 0, 0 4.5rem",
  backgroundRepeat: "no-repeat, repeat-y",
};

// El borde es lo único que separa el campo de la hoja: tinta/60 da ≥ 4:1 contra el
// relleno y el papel, también sobre los renglones (WCAG 1.4.11 pide 3:1).
const INPUT =
  "block w-full min-h-12 rounded-lg border-2 border-tinta/60 bg-white/80 px-4 py-2.5 text-lg text-tinta placeholder:text-tinta-suave/70 transition-colors hover:border-tinta/70 focus:border-verde focus:bg-white aria-[invalid=true]:border-rojo-oscuro disabled:cursor-not-allowed disabled:opacity-60";

const FOCO_TARJETA =
  "has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta";

function ids(...partes: (string | false | null | undefined)[]): string | undefined {
  const lista = partes.filter(Boolean).join(" ");
  return lista || undefined;
}

function MensajeError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-2 flex items-start gap-1.5 text-base font-semibold text-rojo-oscuro">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Formulario                                                          */
/* ------------------------------------------------------------------ */

/** Número de paso en un círculo, al lado del título de cada parte del formulario. */
function NumeroPaso({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="mr-2.5 inline-grid size-9 -translate-y-1 place-items-center rounded-full border-2 border-current align-middle font-sans text-lg font-bold"
    >
      {n}
    </span>
  );
}

export default function FormularioPedido() {
  const router = useRouter();
  const uid = useId();
  const f = (nombre: string) => `pedido${uid}${nombre}`;

  const [sucursalId, setSucursalId] = useState<SucursalId | null>(null);
  const [catalogos, setCatalogos] = useState<Partial<Record<SucursalId, EstadoCatalogo>>>({});
  const [opciones, setOpciones] = useState<Record<string, string>>({});
  const [cantidad, setCantidad] = useState(1);
  /** Cantidades de los otros productos (Box, etc.), por id. */
  const [extras, setExtras] = useState<Record<string, number>>({});
  const [opcionesExtra, setOpcionesExtra] = useState<Record<string, Record<string, string>>>({});
  const [codigo, setCodigo] = useState("");
  const [entregaTipo, setEntregaTipo] = useState<"retiro" | "envio">("retiro");
  const [datos, setDatos] = useState<Datos>(DATOS_VACIOS);
  const [recordar, setRecordar] = useState(true);
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  /** Franja de retiro elegida (si la sucursal las ofrece). */
  const [franjaDia, setFranjaDia] = useState("");
  const [franja, setFranja] = useState("");
  /** Cotización del envío por distancia, atada a la dirección con la que se pidió. */
  const [cotizacion, setCotizacion] = useState<
    | { estado: "cargando"; direccion: string }
    | { estado: "ok"; direccion: string; costo: number; km: number }
    | { estado: "error"; direccion: string; mensaje: string }
    | null
  >(null);
  /** Producto que vino en el link (?producto=slug), para enfocarlo cuando cargue el catálogo. */
  const productoDelLink = useRef<string | null>(null);
  /** Pedido para repetir que todavía no se aplicó (espera el catálogo). */
  const repetirPendiente = useRef<PedidoParaRepetir | null>(null);

  /** Clave de idempotencia del pedido en curso. */
  const clave = useRef<string | null>(null);
  /**
   * Cuerpo (sucursal, items, cliente, nota) que se mandó con `clave`. Un reintento
   * con el mismo cuerpo conserva la clave; si el cuerpo cambió, se estrena una, así
   * la sucursal nunca devuelve una venta vieja para un pedido distinto.
   */
  const cuerpoDeClave = useRef<string | null>(null);
  /** Momento en que se mostró el formulario (antispam en el servidor). */
  const t0 = useRef<number | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const formulario = useRef<HTMLFormElement>(null);
  /** Botón y aclaraciones del final: mientras no se ven, el celular muestra la barra con el total. */
  const zonaEnvio = useRef<HTMLDivElement>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [envioVisible, setEnvioVisible] = useState(false);
  /** Copia de `enviando` para los listeners (sus closures no ven el estado actual). */
  const enviandoRef = useRef(false);
  const catalogoEnCurso = useRef(new Set<SucursalId>());
  const catalogoListo = useRef(new Set<SucursalId>());
  /** id del campo a enfocar después de mostrar errores. */
  const focoPendiente = useRef<string | null>(null);

  useEffect(() => {
    enviandoRef.current = enviando;
  }, [enviando]);

  useEffect(() => {
    const id = focoPendiente.current;
    if (!id) return;
    focoPendiente.current = null;
    const destino = document.getElementById(id);
    destino?.focus();
    // Si el campo no existe o no se puede enfocar (p. ej. el catálogo se está
    // recargando), el foco va al aviso general para no dejarlo en el documento.
    if (!destino || document.activeElement !== destino) {
      document.getElementById(f("error-general"))?.focus();
    }
  });

  // Barra fija del celular: solo con el formulario en pantalla y el botón todavía fuera de vista.
  useEffect(() => {
    const form = formulario.current;
    const zona = zonaEnvio.current;
    if (!form || !zona || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (e.target === form) setFormVisible(e.isIntersecting);
        if (e.target === zona) setEnvioVisible(e.isIntersecting);
      }
    });
    obs.observe(form);
    obs.observe(zona);
    return () => obs.disconnect();
  }, []);

  const cargarCatalogo = useCallback((id: SucursalId, forzar = false) => {
    if (catalogoEnCurso.current.has(id)) return;
    if (!forzar && catalogoListo.current.has(id)) return;
    catalogoEnCurso.current.add(id);
    setCatalogos((prev) => ({ ...prev, [id]: { estado: "cargando" } }));
    void pedirCatalogo(id, forzar).then((estado) => {
      catalogoEnCurso.current.delete(id);
      if (estado.estado === "listo") catalogoListo.current.add(id);
      else catalogoListo.current.delete(id);
      setCatalogos((prev) => ({ ...prev, [id]: estado }));
    });
  }, []);

  const elegirSucursal = useCallback(
    (id: SucursalId) => {
      setSucursalId(id);
      setErrores((prev) => (prev.sucursal ? { ...prev, sucursal: undefined } : prev));
      cargarCatalogo(id);
    },
    [cargarCatalogo],
  );

  // Al montar: clave, t0, datos recordados y ?sucursal= de la URL.
  useEffect(() => {
    clave.current = nuevaClave();
    t0.current = Date.now();

    const recordados = leerDatosRecordados();
    const params = new URLSearchParams(window.location.search);
    const desdeUrl = params.get("sucursal");
    productoDelLink.current = params.get("producto");
    try {
      const crudo = window.sessionStorage.getItem(CLAVE_REPETIR);
      if (crudo) {
        window.sessionStorage.removeItem(CLAVE_REPETIR);
        const r = JSON.parse(crudo) as PedidoParaRepetir;
        if (r && esSucursalId(r.sucursal) && Array.isArray(r.items)) {
          repetirPendiente.current = r;
          // eslint-disable-next-line react-hooks/set-state-in-effect -- sincronización única con el almacenamiento del navegador
          elegirSucursal(r.sucursal);
        }
      }
    } catch {
      /* sin sessionStorage: no se repite */
    }
    // localStorage y la URL solo existen en el navegador: se leen después de hidratar
    // (leerlos en el render inicial rompería la hidratación).
    if (recordados) setDatos((d) => ({ ...d, ...recordados }));
    if (!repetirPendiente.current && desdeUrl && esSucursalId(desdeUrl)) elegirSucursal(desdeUrl);
  }, [elegirSucursal]);

  // Otras secciones pueden preseleccionar la sucursal ("Pedí acá tu café").
  // Si el evento es cancelable, preventDefault() avisa que el formulario se encarga
  // del scroll y del foco (el botón solo scrollea si nadie lo canceló).
  useEffect(() => {
    const alElegir = (evento: Event) => {
      const id = (evento as CustomEvent<Partial<DetalleElegirSucursal> | undefined>).detail?.id;
      if (typeof id !== "string" || !esSucursalId(id)) return;
      if (evento.cancelable) evento.preventDefault();
      // Con un pedido en vuelo no se cambia nada: la sucursal queda como se mandó.
      if (!enviandoRef.current) {
        elegirSucursal(id);
        document.getElementById(`pedido${uid}suc-${id}`)?.focus({ preventScroll: true });
      }
      const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      formulario.current?.scrollIntoView({ behavior: reducir ? "instant" : "smooth", block: "start" });
    };
    window.addEventListener(EVENTO_ELEGIR_SUCURSAL, alElegir);
    return () => window.removeEventListener(EVENTO_ELEGIR_SUCURSAL, alElegir);
  }, [elegirSucursal, uid]);

  /* ---------------- derivados ---------------- */

  const sucursal = sucursalId ? getSucursal(sucursalId) : null;
  const estadoCatalogo: EstadoCatalogo | null = sucursalId
    ? (catalogos[sucursalId] ?? { estado: "cargando" })
    : null;
  const catalogo = estadoCatalogo?.estado === "listo" ? estadoCatalogo.catalogo : null;
  const producto: Producto | null = catalogo ? elegirProducto(catalogo.productos) : null;
  const cafeDisponible = Boolean(producto?.disponible);
  /** Box y demás: disponibles, con precio y distintos del café. */
  const otros: Producto[] = catalogo
    ? catalogo.productos.filter((p) => p.id !== producto?.id && p.disponible && p.precio > 0)
    : [];
  const vendiendo = Boolean(catalogo?.venta_habilitada && (cafeDisponible || otros.length > 0));
  const bloqueado = Boolean(catalogo && !vendiendo);
  /** Por qué no se puede comprar: venta pausada, café agotado o todavía sin producto. */
  const motivoBloqueo: "horario" | "pausada" | "agotado" | "sin-producto" | null =
    !catalogo || vendiendo
      ? null
      : !catalogo.venta_habilitada
        ? catalogo.fuera_de_horario
          ? "horario"
          : "pausada"
        : producto
          ? "agotado"
          : "sin-producto";
  const tituloBloqueo =
    motivoBloqueo === "horario"
      ? "Ahora no estamos tomando pedidos"
      : motivoBloqueo === "pausada"
      ? "La venta web está pausada en esta sucursal"
      : motivoBloqueo === "agotado"
        ? "Agotado en esta sucursal"
        : "Todavía no estamos vendiendo café en esta sucursal";
  const maximo = cantidadMaxima(producto);
  // Con otros productos a la venta el café puede quedar en 0 (pedido solo de Box).
  const minimoCafe = otros.length > 0 ? 0 : 1;
  const cantidadFinal = cafeDisponible ? Math.min(Math.max(cantidad, minimoCafe), maximo) : 0;
  const extrasFinales = otros
    .map((p) => ({
      producto: p,
      cantidad: Math.min(Math.max(extras[p.id] ?? 0, 0), cantidadMaxima(p)),
      opciones: normalizarOpciones(p, opcionesExtra[p.id] ?? {}),
    }))
    .filter((x) => x.cantidad > 0);
  const opcionesFinales = normalizarOpciones(producto, opciones);
  // Envío: solo si la sucursal elegida lo ofrece (la 24 puede no tenerlo).
  const envio = catalogo?.envio?.habilitado ? catalogo.envio : null;
  const conEnvio = Boolean(envio) && entregaTipo === "envio";
  const porDistancia = envio?.modo === "distancia";
  const direccionActual = datos.direccion.trim();
  const cotizacionVigente = cotizacion && cotizacion.direccion === direccionActual ? cotizacion : null;
  const costoEnvio =
    conEnvio && envio
      ? porDistancia
        ? cotizacionVigente?.estado === "ok"
          ? cotizacionVigente.costo
          : 0
        : envio.costo
      : 0;
  /** Días y franjas para elegir cuándo retira (solo retiro y si la sucursal las ofrece). */
  const franjas = catalogo?.retiro.franjas ?? [];
  const diasRetiro = catalogo?.dias_retiro ?? [];
  const pideFranja = !conEnvio && franjas.length > 0 && diasRetiro.length > 0;
  const lineas: (LineaEstimada & { nombre: string; detalle: string })[] = [
    ...(producto && cantidadFinal > 0
      ? [
          {
            producto_id: producto.id,
            cantidad: cantidadFinal,
            precio_unitario: producto.precio,
            nombre: producto.nombre,
            detalle: detalleDe(producto, normalizarOpciones(producto, opciones)),
          },
        ]
      : []),
    ...extrasFinales.map((x) => ({
      producto_id: x.producto.id,
      cantidad: x.cantidad,
      precio_unitario: x.producto.precio,
      nombre: x.producto.nombre,
      detalle: detalleDe(x.producto, x.opciones),
    })),
  ];
  const subtotal = lineas.reduce((acc, l) => acc + l.cantidad * l.precio_unitario, 0);
  const promos = catalogo?.promos ?? [];
  const promoEstimada = mejorPromo(promos, lineas, costoEnvio);
  const codigoLimpio = codigo.trim().toUpperCase();
  const totalLista = Math.max(subtotal + costoEnvio - (promoEstimada?.monto ?? 0), 0);
  const pctTransferencia = catalogo?.descuento_transferencia ?? 0;
  const descTransferencia = descuentoTransferencia(subtotal, promoEstimada?.monto ?? 0, pctTransferencia);
  /** Lo que paga por transferencia (el medio por defecto). */
  const total = Math.max(totalLista - descTransferencia, 0);


  // Cuando llega el catálogo: aplicar "Pedir lo mismo" o el producto del link.
  useEffect(() => {
    if (!catalogo || !sucursalId) return;
    const r = repetirPendiente.current;
    if (r && r.sucursal === sucursalId) {
      repetirPendiente.current = null;
      const nuevosExtras: Record<string, number> = {};
      const nuevasOpciones: Record<string, Record<string, string>> = {};
      for (const it of r.items) {
        const p = catalogo.productos.find((x) => x.id === it.producto_id && x.disponible);
        if (!p) continue;
        if (p.id === producto?.id) {
          setCantidad(it.cantidad);
          setOpciones(it.opciones ?? {});
        } else {
          nuevosExtras[p.id] = it.cantidad;
          nuevasOpciones[p.id] = it.opciones ?? {};
        }
      }
      if (!r.items.some((it) => it.producto_id === producto?.id)) setCantidad(0);
      setExtras(nuevosExtras);
      setOpcionesExtra(nuevasOpciones);
      formulario.current?.scrollIntoView({ block: "start" });
      return;
    }
    const slug = productoDelLink.current;
    if (slug) {
      productoDelLink.current = null;
      const p = catalogo.productos.find((x) => x.slug === slug && x.disponible);
      if (p && p.id !== producto?.id) {
        setExtras((prev) => ({ ...prev, [p.id]: Math.max(prev[p.id] ?? 0, 1) }));
        if (!cafeDisponible || producto?.slug !== slug) setCantidad((c) => (c === 1 ? 0 : c));
        window.setTimeout(() => document.getElementById(f(`prod-${p.id}`))?.scrollIntoView({ block: "center" }), 50);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando cambia el catálogo
  }, [catalogo, sucursalId]);

  async function cotizar() {
    if (!sucursalId || !porDistancia || direccionActual.length < 5) return;
    if (cotizacion?.direccion === direccionActual && cotizacion.estado !== "error") return;
    const dir = direccionActual;
    setCotizacion({ estado: "cargando", direccion: dir });
    try {
      const res = await fetch(`/api/tienda/${sucursalId}/envio`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ direccion: dir }),
      });
      const json = (await res.json().catch(() => null)) as RespuestaCotizacion | null;
      if (json?.ok && json.cotizacion.ok) {
        setCotizacion({ estado: "ok", direccion: dir, costo: json.cotizacion.costo, km: json.cotizacion.distancia_km });
      } else {
        const mensaje = json?.ok
          ? (json.cotizacion as { error: string }).error
          : (json?.error ?? "No pudimos calcular el envío. Probá de nuevo.");
        setCotizacion({ estado: "error", direccion: dir, mensaje });
      }
    } catch {
      setCotizacion({ estado: "error", direccion: dir, mensaje: MENSAJE_SIN_CONEXION });
    }
  }

  const estadoParaLectores = !sucursal
    ? ""
    : estadoCatalogo?.estado === "cargando"
      ? `Cargando el precio de ${sucursal.nombre}…`
      : estadoCatalogo?.estado === "error"
        ? estadoCatalogo.mensaje
        : motivoBloqueo
          ? `${tituloBloqueo}.`
          : producto
            ? `Precio de la sucursal ${sucursal.nombre}: ${formatPesos(producto.precio)} cada bolsa${
                (catalogo?.descuento_transferencia ?? 0) > 0
                  ? ` (${formatPesos(precioConTransferencia(producto.precio, catalogo?.descuento_transferencia ?? 0))} por transferencia)`
                  : ""
              }.`
            : "";

  /* ---------------- handlers ---------------- */

  const cambiarDato =
    (campo: CampoDato) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const valor = e.target.value;
      setDatos((d) => ({ ...d, [campo]: valor }));
      if (errores[campo]) setErrores((prev) => ({ ...prev, [campo]: validarCampo(campo, valor) }));
    };

  const salirDeDato = (campo: CampoDato) => () => {
    const valor = datos[campo];
    if (valor.trim()) setErrores((prev) => ({ ...prev, [campo]: validarCampo(campo, valor) }));
  };

  const elegirOpcion = (opcion: Opcion, valorId: string) => {
    setOpciones((prev) => ({ ...prev, [opcion.id]: valorId }));
    const campo: CampoForm = `opcion:${opcion.id}`;
    setErrores((prev) => (prev[campo] ? { ...prev, [campo]: undefined } : prev));
  };

  const cambiarCantidad = (delta: number) => {
    setCantidad(Math.min(Math.max(cantidadFinal + delta, minimoCafe), maximo));
    setErrores((prev) => (prev.cantidad ? { ...prev, cantidad: undefined } : prev));
  };

  const cambiarExtra = (p: Producto, valor: number) => {
    setExtras((prev) => ({ ...prev, [p.id]: Math.min(Math.max(valor, 0), cantidadMaxima(p)) }));
    setErrores((prev) => (prev.cantidad ? { ...prev, cantidad: undefined } : prev));
  };

  const elegirOpcionExtra = (p: Producto, opcion: Opcion, valorId: string) => {
    setOpcionesExtra((prev) => ({ ...prev, [p.id]: { ...prev[p.id], [opcion.id]: valorId } }));
    const campo = campoOpcionExtra(p.id, opcion.id);
    setErrores((prev) => (prev[campo] ? { ...prev, [campo]: undefined } : prev));
  };

  const cambiarRecordar = (e: ChangeEvent<HTMLInputElement>) => {
    setRecordar(e.target.checked);
    if (!e.target.checked) borrarDatosRecordados();
  };

  const idDeCampo = (campo: CampoForm): string => {
    if (campo === "sucursal") return f(`suc-${SUCURSALES[0]!.id}`);
    // Nunca un botón deshabilitado: "+" en el máximo no toma el foco.
    if (campo === "codigo") return f("codigo");
    if (campo === "franja") return f("franja-dia");
    if (campo === "cantidad") {
      if (!cafeDisponible) return f("otros-titulo");
      if (cantidadFinal < maximo) return f("mas");
      return cantidadFinal > minimoCafe ? f("menos") : f("cant-titulo");
    }
    if (campo.startsWith("opcion:")) return f(`op-${campo.slice(7)}-0`);
    return f(campo);
  };

  /** Se enfoca después del próximo commit, cuando el fieldset ya no está deshabilitado. */
  const enfocar = (campo: CampoForm) => {
    focoPendiente.current = idDeCampo(campo);
  };

  function validarTodo(): ErroresCampo {
    const salida: ErroresCampo = {};
    if (!sucursalId) salida.sucursal = "Elegí la sucursal";
    if (producto && cantidadFinal > 0) {
      for (const opcion of producto.opciones) {
        if (opcion.requerida && !opcionesFinales[opcion.id]) {
          salida[`opcion:${opcion.id}`] = `Elegí una opción de ${opcion.nombre.toLowerCase()}`;
        }
      }
    }
    for (const x of extrasFinales) {
      for (const opcion of x.producto.opciones) {
        if (opcion.requerida && !x.opciones[opcion.id]) {
          salida[campoOpcionExtra(x.producto.id, opcion.id)] = `Elegí una opción de ${opcion.nombre.toLowerCase()}`;
        }
      }
    }
    if (catalogo && vendiendo && lineas.length === 0) salida.cantidad = "Elegí al menos un producto";
    if (codigoLimpio && !CODIGO_REGEX.test(codigoLimpio)) {
      salida.codigo = "Revisá el código: letras, números o guiones";
    }
    const campos: CampoDato[] = ["nombre", "telefono", "email", "nota"];
    if (conEnvio) campos.push("direccion", "referencias");
    for (const campo of campos) {
      const error = validarCampo(campo, datos[campo]);
      if (error) salida[campo] = error;
    }
    if (conEnvio && porDistancia && !salida.direccion && cotizacionVigente?.estado === "error") {
      salida.direccion = cotizacionVigente.mensaje;
    }
    if (pideFranja && (!franjaDia || !franja)) salida.franja = "Elegí el día y la franja en que pasás";
    return salida;
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;

    const encontrados = validarTodo();
    const orden: CampoForm[] = [
      "sucursal",
      ...(producto?.opciones.map((o) => `opcion:${o.id}` as const) ?? []),
      "cantidad",
      ...extrasFinales.flatMap((x) => x.producto.opciones.map((o) => campoOpcionExtra(x.producto.id, o.id))),
      "codigo",
      "franja",
      "direccion",
      "referencias",
      "nombre",
      "telefono",
      "email",
      "nota",
    ];
    const primero = orden.find((c) => encontrados[c]);
    setErrores(encontrados);
    if (primero) {
      setErrorGeneral("Hay algo para corregir: lo marcamos en rojo.");
      enfocar(primero);
      return;
    }
    if (!sucursalId || !vendiendo || lineas.length === 0) return;

    const cliente = {
      nombre: datos.nombre.trim(),
      telefono: datos.telefono.trim(),
      email: datos.email.trim() || null,
    };
    if (recordar) {
      const previos = leerDatosRecordados();
      guardarDatosRecordados({
        nombre: cliente.nombre,
        telefono: cliente.telefono,
        email: cliente.email ?? "",
        // Así el próximo envío no hay que escribir la dirección de nuevo.
        direccion: conEnvio ? datos.direccion.trim() : previos?.direccion,
        referencias: conEnvio ? datos.referencias.trim() : previos?.referencias,
      });
    }

    const items = [
      ...(producto && cantidadFinal > 0
        ? [{ producto_id: producto.id, cantidad: cantidadFinal, opciones: opcionesFinales }]
        : []),
      ...extrasFinales.map((x) => ({ producto_id: x.producto.id, cantidad: x.cantidad, opciones: x.opciones })),
    ];
    const codigoPromo = codigoLimpio || undefined;
    const nota = datos.nota.trim() || null;
    // Solo se manda `entrega` si la sucursal hace envíos: así la de la 24 recibe lo mismo de siempre.
    const entrega = envio
      ? conEnvio
        ? { tipo: "envio" as const, direccion: datos.direccion.trim(), referencias: datos.referencias.trim() || null }
        : { tipo: "retiro" as const, direccion: null, referencias: null }
      : undefined;
    // La clave queda atada al cuerpo: mismo pedido → misma clave (el reintento no
    // duplica); pedido distinto → clave nueva (la sucursal no devuelve la venta vieja).
    const retiroFranja = pideFranja ? { dia: franjaDia, franja } : undefined;
    const huella = JSON.stringify({ sucursalId, items, cliente, nota, entrega, codigoPromo, retiroFranja });
    if (!clave.current || (cuerpoDeClave.current !== null && cuerpoDeClave.current !== huella)) {
      clave.current = nuevaClave();
    }
    cuerpoDeClave.current = huella;
    const cuerpo: CrearVentaLandingBody = {
      idempotency_key: clave.current,
      items,
      cliente,
      nota,
      ...(entrega ? { entrega } : {}),
      ...(codigoPromo ? { codigo_promo: codigoPromo } : {}),
      ...(retiroFranja ? { retiro_franja: retiroFranja } : {}),
      hp: honeypot.current?.value ?? "",
      // Siempre está seteado al montar; si no, Date.now() hace que el servidor lo trate como envío instantáneo.
      t0: t0.current ?? ahora(),
    };

    setEnviando(true);
    setErrorGeneral(null);

    let respuesta: RespuestaCrearVenta;
    const corte = senalConTimeout(TIMEOUT_VENTA_MS);
    try {
      const res = await fetch(`/api/tienda/${sucursalId}/ventas`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(cuerpo),
        signal: corte.signal,
      });
      const json = (await res.json().catch(() => null)) as RespuestaCrearVenta | null;
      // Si se venció mientras leíamos la respuesta, cuenta como sin conexión.
      if (corte.signal.aborted) throw new Error("timeout");
      respuesta = json ?? {
        ok: false,
        error: "",
        codigo: res.status === 429 ? "demasiados_intentos" : "sucursal_no_disponible",
      };
    } catch {
      // Error de red o timeout: un reintento sin cambios usa la misma clave y no duplica el pedido.
      setErrorGeneral(MENSAJE_SIN_CONEXION);
      focoPendiente.current = f("error-general");
      setEnviando(false);
      return;
    } finally {
      corte.limpiar();
    }

    if (respuesta.ok) {
      // Nunca navegamos a una URL que no sea la del ticket.
      const destino =
        typeof respuesta.url === "string" && respuesta.url.startsWith("/pedido/")
          ? respuesta.url
          : rutaTicket(sucursalId, respuesta.venta.codigo, respuesta.token);
      // Así el chip "Tu pedido" aparece aunque el cliente no llegue a abrir el ticket.
      guardarVenta(sucursalId, respuesta.venta, respuesta.token);
      // Si el token quedó guardado en el dispositivo, vamos al ticket sin el #t=
      // en la barra: Next vuelve arriba de la página (con fragmento conserva el
      // scroll de la landing) y el token no queda a la vista. El link completo
      // para compartir está en "Copiar link del ticket".
      const guardado =
        leerPedido(sucursalId, respuesta.venta.codigo)?.token === respuesta.token;
      if (guardado) {
        router.push(rutaTicket(sucursalId, respuesta.venta.codigo));
      } else {
        // Sin almacenamiento el token viaja en el #t=, y con fragmento Next no vuelve arriba.
        window.scrollTo({ top: 0, behavior: "instant" });
        router.push(destino);
      }
      return; // el botón queda en "Armando tu ticket…" hasta que cambia la página
    }

    // Si el autocompletado llenó la trampa, el reintento sale limpio (los bots no corren este código).
    if (respuesta.codigo === "solicitud_rechazada" && honeypot.current) honeypot.current.value = "";
    const mensaje = mensajeDeError(respuesta.codigo, respuesta.error);
    const campo = campoDelServidor(
      respuesta.campo,
      items.map((i) => i.producto_id),
      producto?.id ?? null,
    );
    if (campo) {
      setErrores({ [campo]: mensaje });
      setErrorGeneral("Hay algo para corregir: lo marcamos en rojo.");
      enfocar(campo);
    } else {
      setErrorGeneral(mensaje);
      focoPendiente.current = f("error-general");
    }
    if (
      respuesta.codigo === "producto_no_disponible" ||
      respuesta.codigo === "venta_deshabilitada" ||
      respuesta.codigo === "opcion_invalida"
    ) {
      cargarCatalogo(sucursalId, true);
    }
    setEnviando(false);
  }

  /* ---------------- render ---------------- */

  const err = (campo: CampoForm) => errores[campo];
  const idErr = (campo: CampoForm) => f(`err-${campo.replace(":", "-")}`);

  // Pasos numerados: cambian según la sucursal (envío y franjas son opcionales).
  let ultimoPaso = 2;
  const pasoEntrega = envio ? ++ultimoPaso : 0;
  const pasoFranja = pideFranja ? ++ultimoPaso : 0;
  const pasoDatos = ++ultimoPaso;
  const pasoResumen = ++ultimoPaso;
  const otraSucursal = SUCURSALES.find((s) => s.id !== sucursalId) ?? null;

  return (
    <form
      ref={formulario}
      noValidate
      onSubmit={enviar}
      aria-labelledby={f("titulo")}
      style={HOJA}
      className="relative rounded-sm shadow-[0_1px_0_var(--color-papel-oscuro),0_24px_40px_-24px_rgb(30_26_21/0.45)] [--margen:2.4rem] sm:[--margen:3.75rem]"
    >
      {/* Cinta y agujeritos de carpeta */}
      <span
        aria-hidden="true"
        className="absolute -top-3 left-1/2 h-7 w-28 -translate-x-1/2 -rotate-2 bg-celeste-claro/85 shadow-sm"
      />
      {["top-[9%]", "top-1/2", "top-[91%]"].map((pos) => (
        <span
          key={pos}
          aria-hidden="true"
          className={clsx(
            "absolute left-2.5 size-4 -translate-y-1/2 rounded-full bg-papel shadow-[inset_0_2px_3px_rgb(0_0_0/0.35)] sm:left-4 sm:size-5",
            pos,
          )}
        />
      ))}

      <div className="py-9 pr-4 pl-[calc(var(--margen)+0.9rem)] sm:py-11 sm:pr-9">
        <p className="a-mano text-xl text-tinta-suave">Cuaderno de comunicaciones</p>
        <h3 id={f("titulo")} className="titulo-afiche mt-1 text-4xl text-rojo-oscuro sm:text-5xl">
          Hacé tu pedido
        </h3>

        {/* ---------------- Sucursal ---------------- */}
        {/* Con el pedido en vuelo no se puede cambiar nada (el reintento manda lo mismo que se ve). */}
        <fieldset
          disabled={enviando}
          className="mt-8"
          aria-describedby={ids(err("sucursal") && idErr("sucursal"))}
        >
          <legend className="titulo-afiche text-3xl text-verde">
            <NumeroPaso n={1} />
            ¿De qué sucursal?
          </legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {SUCURSALES.map((s) => (
              <label
                key={s.id}
                className={clsx(
                  "group relative flex min-h-24 cursor-pointer flex-col rounded-xl border-2 bg-papel-claro/95 p-4 pr-14 transition-[border-color,box-shadow,background-color]",
                  "border-tinta/30 hover:border-tinta/60",
                  "has-checked:border-verde has-checked:bg-white has-checked:shadow-[0_4px_0_var(--color-verde)]",
                  err("sucursal") && "border-rojo-oscuro/70",
                  FOCO_TARJETA,
                )}
              >
                <input
                  id={f(`suc-${s.id}`)}
                  type="radio"
                  name="sucursal"
                  value={s.id}
                  checked={sucursalId === s.id}
                  onChange={() => elegirSucursal(s.id)}
                  className="sr-only"
                />
                <span className="a-mano text-lg text-rojo-oscuro">{s.apodo}</span>
                <span className="titulo-afiche mt-0.5 text-[1.7rem] text-verde">{s.nombre}</span>
                <span className="mt-1.5 flex items-center gap-1.5 text-base text-tinta-suave">
                  <MapPin aria-hidden="true" className="size-4 shrink-0" />
                  {s.direccion}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-3.5 right-3.5 grid size-8 place-items-center rounded-full border-2 border-tinta/35 bg-white text-white transition-colors group-has-checked:border-rojo group-has-checked:bg-rojo"
                >
                  <Check className="size-5 opacity-0 group-has-checked:opacity-100" strokeWidth={3} />
                </span>
              </label>
            ))}
          </div>
          {err("sucursal") && <MensajeError id={idErr("sucursal")}>{err("sucursal")}</MensajeError>}
        </fieldset>

        <p className="sr-only" aria-live="polite">
          {estadoParaLectores}
        </p>

        {/* ---------------- Producto según el catálogo ---------------- */}
        <div className="mt-8">
          {!sucursal && (
            <p className="a-mano rounded-lg border-2 border-dashed border-tinta/25 px-4 py-3 text-2xl text-tinta-suave">
              Elegí la sucursal para ver el precio y las opciones.
            </p>
          )}

          {estadoCatalogo?.estado === "cargando" && (
            <div aria-hidden="true" className="space-y-3">
              <div className="h-6 w-2/3 rounded bg-papel-oscuro motion-safe:animate-pulse" />
              <div className="flex flex-wrap gap-2">
                <div className="h-11 w-28 rounded-full bg-papel-oscuro motion-safe:animate-pulse" />
                <div className="h-11 w-44 rounded-full bg-papel-oscuro motion-safe:animate-pulse" />
                <div className="h-11 w-36 rounded-full bg-papel-oscuro motion-safe:animate-pulse" />
              </div>
              <div className="h-12 w-48 rounded-full bg-papel-oscuro motion-safe:animate-pulse" />
            </div>
          )}

          {estadoCatalogo?.estado === "error" && sucursalId && (
            <div className="rounded-xl border-2 border-rojo-oscuro/60 bg-white/80 p-4">
              <p className="flex items-start gap-2 text-lg font-semibold text-rojo-oscuro">
                <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
                {estadoCatalogo.mensaje}
              </p>
              <button
                type="button"
                onClick={() => cargarCatalogo(sucursalId, true)}
                className="boton boton-tinta mt-3"
              >
                <RotateCcw aria-hidden="true" className="size-4.5" />
                Reintentar
              </button>
            </div>
          )}

          {catalogo?.mensaje && motivoBloqueo !== "horario" && (
            <div
              role="note"
              className="relative mb-6 max-w-sm rotate-1 bg-[#fbe38e] px-5 pt-6 pb-4 shadow-[0_10px_18px_-10px_rgb(0_0_0/0.45)]"
            >
              <span
                aria-hidden="true"
                className="absolute -top-2.5 left-1/2 h-5 w-20 -translate-x-1/2 rotate-3 bg-white/60"
              />
              <p className="a-mano text-2xl text-tinta">{catalogo.mensaje}</p>
            </div>
          )}

          {motivoBloqueo && (
            <div className="rounded-xl border-2 border-tinta/30 bg-white/80 p-5">
              <p className="flex items-center gap-2 titulo-afiche text-2xl text-rojo-oscuro sm:text-3xl">
                <Clock aria-hidden="true" className="size-6 shrink-0" />
                {tituloBloqueo}
              </p>
              <p className="mt-2 text-lg text-tinta">
                {motivoBloqueo === "horario"
                  ? catalogo?.mensaje ?? "Volvé más tarde."
                  : motivoBloqueo === "agotado" && producto
                    ? `Se nos terminó el ${producto.nombre.toLowerCase()} por ahora.`
                    : `En ${sucursal?.nombre ?? "esta sucursal"} no estamos vendiendo por la web en este momento.`}
              </p>
              <p className="mt-1 text-base text-tinta-suave">
                {motivoBloqueo === "horario"
                  ? "Volvé en ese horario y hacé tu pedido en un minuto."
                  : "Volvé a pasar en unos días o seguinos en Instagram para enterarte."}
              </p>
              {otraSucursal && (
                <button
                  type="button"
                  onClick={() => elegirSucursal(otraSucursal.id)}
                  className="boton boton-verde mt-4 w-full sm:w-auto"
                >
                  Ver en {otraSucursal.nombre}
                  <ArrowRight aria-hidden="true" className="size-5" />
                </button>
              )}
            </div>
          )}

          {vendiendo && (
            <p className="titulo-afiche mb-4 text-3xl text-verde">
              <NumeroPaso n={2} />
              ¿Qué llevás?
            </p>
          )}

          {producto && vendiendo && !cafeDisponible && (
            <p className="mb-6 rounded-xl border-2 border-dashed border-tinta/30 bg-white/70 p-4 text-base text-tinta-suave">
              <span className="font-bold text-tinta">{producto.nombre}</span>: agotado por ahora en esta
              sucursal. Abajo tenés lo que sí está disponible.
            </p>
          )}

          {producto && vendiendo && cafeDisponible && (
            <fieldset disabled={enviando} className="min-w-0 space-y-7">
              <div>
                {promosDe(promos, producto.id).map((promo) => (
                  <span
                    key={promo.id}
                    title={promo.nombre}
                    className="mb-2 mr-1.5 inline-block -rotate-2 rounded bg-rojo px-2 py-0.5 text-base font-bold text-white"
                  >
                    {etiquetaPromo(promo, formatPesos)} · {promo.nombre}
                  </span>
                ))}
                <p className="text-xl font-bold text-tinta">
                  {producto.nombre}
                  {producto.presentacion && (
                    <span className="font-semibold text-tinta-suave"> · {producto.presentacion}</span>
                  )}
                </p>
                {producto.descripcion && (
                  <p className="mt-1 text-base leading-relaxed text-tinta-suave">
                    {producto.descripcion}
                  </p>
                )}
              </div>

              {producto.opciones.map((opcion) => {
                const campo: CampoForm = `opcion:${opcion.id}`;
                const valores = valoresVisibles(opcion);
                const lista = opcion.requerida ? valores : [...valores, { id: "", etiqueta: "Sin preferencia" }];
                return (
                  <fieldset key={opcion.id} aria-describedby={ids(err(campo) && idErr(campo))}>
                    <legend className="text-xl font-bold text-tinta">
                      {opcion.nombre}
                      {!opcion.requerida && (
                        <span className="ml-2 text-base font-medium text-tinta-suave">(opcional)</span>
                      )}
                    </legend>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {lista.map((v, i) => (
                        <label
                          key={v.id || "sin-preferencia"}
                          className={clsx(
                            "group inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 bg-white/85 px-4 py-2 text-base font-semibold text-tinta transition-colors",
                            "border-tinta/35 hover:border-tinta/70",
                            "has-checked:border-verde has-checked:bg-verde has-checked:text-papel-claro",
                            err(campo) && "border-rojo-oscuro/70",
                            FOCO_TARJETA,
                          )}
                        >
                          <input
                            id={f(`op-${opcion.id}-${i}`)}
                            type="radio"
                            name={`opcion-${opcion.id}`}
                            value={v.id}
                            checked={(opcionesFinales[opcion.id] ?? "") === v.id}
                            onChange={() => elegirOpcion(opcion, v.id)}
                            required={opcion.requerida}
                            className="sr-only"
                          />
                          <Check
                            aria-hidden="true"
                            className="hidden size-4 group-has-checked:block"
                            strokeWidth={3}
                          />
                          {v.etiqueta}
                        </label>
                      ))}
                    </div>
                    {err(campo) && <MensajeError id={idErr(campo)}>{err(campo)}</MensajeError>}
                  </fieldset>
                );
              })}

              <div role="group" aria-labelledby={f("cant-titulo")} aria-describedby={ids(f("cant-ayuda"), err("cantidad") && idErr("cantidad"))}>
                <p id={f("cant-titulo")} tabIndex={-1} className="text-xl font-bold text-tinta">
                  ¿Cuántas bolsas?
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    id={f("menos")}
                    type="button"
                    onClick={() => cantidadFinal > minimoCafe && cambiarCantidad(-1)}
                    aria-disabled={cantidadFinal <= minimoCafe || undefined}
                    aria-label="Una bolsa menos"
                    className="grid size-12 place-items-center rounded-full border-2 border-tinta bg-white text-tinta transition-colors hover:bg-tinta hover:text-papel-claro aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-white aria-disabled:hover:text-tinta"
                  >
                    <Minus aria-hidden="true" className="size-5" strokeWidth={2.6} />
                  </button>
                  <output
                    aria-live="polite"
                    className="flex min-w-28 items-baseline justify-center gap-2 text-center"
                  >
                    <span className="titulo-afiche text-5xl text-tinta">{cantidadFinal}</span>
                    <span className="text-base font-semibold text-tinta-suave">
                      {cantidadFinal === 1 ? "bolsa" : "bolsas"}
                    </span>
                  </output>
                  <button
                    id={f("mas")}
                    type="button"
                    onClick={() => cantidadFinal < maximo && cambiarCantidad(1)}
                    aria-disabled={cantidadFinal >= maximo || undefined}
                    aria-label="Una bolsa más"
                    className="grid size-12 place-items-center rounded-full border-2 border-tinta bg-white text-tinta transition-colors hover:bg-tinta hover:text-papel-claro aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-white aria-disabled:hover:text-tinta"
                  >
                    <Plus aria-hidden="true" className="size-5" strokeWidth={2.6} />
                  </button>
                </div>
                <p id={f("cant-ayuda")} className="mt-2 text-base text-tinta-suave">
                  Hasta {maximo} por pedido.
                  {minimoCafe === 0 && " Si solo querés otros productos, dejalo en 0."}
                </p>
                {err("cantidad") && <MensajeError id={idErr("cantidad")}>{err("cantidad")}</MensajeError>}
              </div>
            </fieldset>
          )}

          {vendiendo && otros.length > 0 && (
            <fieldset disabled={enviando} className="mt-10 min-w-0">
              <OtrosProductos
                productos={otros}
                cantidades={extras}
                opciones={opcionesExtra}
                errores={errores}
                f={f}
                onCantidad={cambiarExtra}
                onOpcion={elegirOpcionExtra}
                promos={promos}
                sucursal={sucursalId}
                descuentoTransferencia={pctTransferencia}
              />
              {!cafeDisponible && err("cantidad") && (
                <MensajeError id={idErr("cantidad")}>{err("cantidad")}</MensajeError>
              )}
            </fieldset>
          )}

          {vendiendo && promos.length > 0 && (
            <div className="mt-8 rounded-xl border-2 border-verde/50 bg-white/80 p-4">
              <p className="flex items-center gap-2 text-lg font-bold text-verde">
                <Tag aria-hidden="true" className="size-5" />
                Promos de esta sucursal
              </p>
              <ul className="mt-2 space-y-1.5 text-base text-tinta">
                {promos.map((promo) => (
                  <li key={promo.id}>
                    <span className="font-semibold">{promo.nombre}</span>
                    {" · "}
                    {resumenPromo(promo, formatPesos)}
                    {promo.producto_id && (
                      <span className="text-tinta-suave">
                        {" "}
                        en {catalogo?.productos.find((p) => p.id === promo.producto_id)?.nombre ?? "un producto"}
                      </span>
                    )}
                    {promo.descripcion && <span className="block text-sm text-tinta-suave">{promo.descripcion}</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-tinta-suave">Se aplica sola la que más te conviene; no se suman.</p>
            </div>
          )}
        </div>

        {/* Sin poder comprar (pausada, fuera de horario o agotado) no se muestra el resto del formulario. */}
        {!bloqueado && (
          <>
        {/* ---------------- Entrega (solo si la sucursal hace envíos) ---------------- */}
        {envio && (
          <fieldset disabled={bloqueado || enviando} className="mt-10 space-y-4">
            <legend className="titulo-afiche text-3xl text-verde">
              <NumeroPaso n={pasoEntrega} />
              ¿Cómo lo recibís?
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["retiro", "envio"] as const).map((tipo) => (
                <label
                  key={tipo}
                  className={clsx(
                    "flex min-h-20 cursor-pointer flex-col rounded-xl border-2 bg-papel-claro/95 p-4 transition-[border-color,box-shadow,background-color]",
                    "border-tinta/30 hover:border-tinta/60",
                    "has-checked:border-verde has-checked:bg-white has-checked:shadow-[0_4px_0_var(--color-verde)]",
                    FOCO_TARJETA,
                  )}
                >
                  <input
                    type="radio"
                    name="entrega"
                    value={tipo}
                    checked={entregaTipo === tipo}
                    onChange={() => setEntregaTipo(tipo)}
                    className="sr-only"
                  />
                  <span className="flex items-center gap-2 text-lg font-bold text-tinta">
                    {tipo === "retiro" ? (
                      <MapPin aria-hidden="true" className="size-5 shrink-0" />
                    ) : (
                      <Bike aria-hidden="true" className="size-5 shrink-0" />
                    )}
                    {tipo === "retiro" ? "Lo retiro en el local" : "Que me lo manden"}
                  </span>
                  <span className="mt-1 text-base text-tinta-suave">
                    {tipo === "retiro"
                      ? `En ${sucursal?.direccion ?? "la sucursal"}, sin cargo`
                      : `${
                          porDistancia
                            ? "Según la distancia, te lo calculamos con tu dirección"
                            : envio.costo > 0
                              ? `${formatPesos(envio.costo)} de envío`
                              : "Envío sin cargo"
                        }${envio.zona ? ` · ${envio.zona}` : ""}`}
                  </span>
                </label>
              ))}
            </div>
            {envio.indicaciones && <p className="text-base text-tinta-suave">{envio.indicaciones}</p>}

            {conEnvio && (
              <>
                <div>
                  <label htmlFor={f("direccion")} className="block text-lg font-bold text-tinta">
                    Dirección de entrega
                  </label>
                  <p id={f("direccion-ayuda")} className="mt-0.5 text-base text-tinta-suave">
                    Calle, número, piso o depto y barrio
                  </p>
                  <input
                    id={f("direccion")}
                    name="direccion"
                    type="text"
                    autoComplete="shipping address-line1"
                    maxLength={200}
                    value={datos.direccion}
                    onChange={cambiarDato("direccion")}
                    onBlur={() => {
                      salirDeDato("direccion")();
                      void cotizar();
                    }}
                    aria-invalid={Boolean(err("direccion"))}
                    aria-describedby={ids(f("direccion-ayuda"), err("direccion") && idErr("direccion"))}
                    className={clsx(INPUT, "mt-2")}
                  />
                  {err("direccion") && <MensajeError id={idErr("direccion")}>{err("direccion")}</MensajeError>}
                  {porDistancia && direccionActual.length >= 5 && (
                    <p aria-live="polite" className="mt-2 text-base">
                      {cotizacionVigente?.estado === "cargando" ? (
                        <span className="flex items-center gap-1.5 text-tinta-suave">
                          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                          Calculando el envío…
                        </span>
                      ) : cotizacionVigente?.estado === "ok" ? (
                        <span className="font-semibold text-verde">
                          Envío: {cotizacionVigente.costo > 0 ? formatPesos(cotizacionVigente.costo) : "sin cargo"} (unos{" "}
                          {cotizacionVigente.km.toLocaleString("es-AR")} km)
                        </span>
                      ) : cotizacionVigente?.estado === "error" && !err("direccion") ? (
                        <span className="font-semibold text-rojo-oscuro">{cotizacionVigente.mensaje}</span>
                      ) : !cotizacionVigente ? (
                        <button type="button" onClick={() => void cotizar()} className="font-semibold text-verde underline">
                          Calcular el envío
                        </button>
                      ) : null}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor={f("referencias")} className="block text-lg font-bold text-tinta">
                    Referencias <span className="text-base font-medium text-tinta-suave">(opcional)</span>
                  </label>
                  <input
                    id={f("referencias")}
                    name="referencias"
                    type="text"
                    maxLength={200}
                    placeholder="Ej.: portón verde, timbre 3"
                    value={datos.referencias}
                    onChange={cambiarDato("referencias")}
                    onBlur={salirDeDato("referencias")}
                    aria-invalid={Boolean(err("referencias"))}
                    aria-describedby={ids(err("referencias") && idErr("referencias"))}
                    className={clsx(INPUT, "mt-2")}
                  />
                  {err("referencias") && <MensajeError id={idErr("referencias")}>{err("referencias")}</MensajeError>}
                </div>
              </>
            )}
          </fieldset>
        )}

        {/* ---------------- Cuándo retira (si la sucursal ofrece franjas) ---------------- */}
        {pideFranja && (
          <fieldset
            disabled={bloqueado || enviando}
            className="mt-10 space-y-4"
            aria-describedby={ids(err("franja") && idErr("franja"))}
          >
            <legend className="titulo-afiche text-3xl text-verde">
              <NumeroPaso n={pasoFranja} />
              ¿Cuándo pasás?
            </legend>
            <div>
              <label htmlFor={f("franja-dia")} className="block text-lg font-bold text-tinta">
                Día
              </label>
              <select
                id={f("franja-dia")}
                value={franjaDia}
                onChange={(e) => {
                  setFranjaDia(e.target.value);
                  setErrores((prev) => (prev.franja ? { ...prev, franja: undefined } : prev));
                }}
                aria-invalid={Boolean(err("franja") && !franjaDia)}
                className={clsx(INPUT, "mt-2")}
              >
                <option value="">Elegí el día</option>
                {diasRetiro.map((d) => (
                  <option key={d.dia} value={d.dia}>
                    {d.etiqueta}
                  </option>
                ))}
              </select>
            </div>
            <div role="radiogroup" aria-label="Franja horaria" className="grid gap-3 sm:grid-cols-2">
              {franjas.map((fr) => (
                <label
                  key={fr}
                  className={clsx(
                    "flex min-h-14 cursor-pointer items-center rounded-xl border-2 bg-papel-claro/95 px-4 text-lg font-semibold text-tinta",
                    "border-tinta/30 hover:border-tinta/60 has-checked:border-verde has-checked:bg-white has-checked:shadow-[0_4px_0_var(--color-verde)]",
                    FOCO_TARJETA,
                  )}
                >
                  <input
                    type="radio"
                    name="franja"
                    value={fr}
                    checked={franja === fr}
                    onChange={() => {
                      setFranja(fr);
                      setErrores((prev) => (prev.franja ? { ...prev, franja: undefined } : prev));
                    }}
                    className="sr-only"
                  />
                  {fr}
                </label>
              ))}
            </div>
            {err("franja") && <MensajeError id={idErr("franja")}>{err("franja")}</MensajeError>}
          </fieldset>
        )}

        {/* ---------------- Datos ---------------- */}
        <fieldset disabled={bloqueado || enviando} className="mt-10 space-y-6">
          <legend className="titulo-afiche text-3xl text-verde">
            <NumeroPaso n={pasoDatos} />
            Tus datos
          </legend>

          <div>
            <label htmlFor={f("nombre")} className="block text-lg font-bold text-tinta">
              Nombre
            </label>
            <input
              id={f("nombre")}
              name="name"
              type="text"
              autoComplete="name"
              maxLength={80}
              value={datos.nombre}
              onChange={cambiarDato("nombre")}
              onBlur={salirDeDato("nombre")}
              aria-invalid={Boolean(err("nombre"))}
              aria-describedby={ids(err("nombre") && idErr("nombre"))}
              className={clsx(INPUT, "mt-2")}
            />
            {err("nombre") && <MensajeError id={idErr("nombre")}>{err("nombre")}</MensajeError>}
          </div>

          <div>
            <label htmlFor={f("telefono")} className="block text-lg font-bold text-tinta">
              WhatsApp o teléfono
            </label>
            <p id={f("telefono-ayuda")} className="mt-0.5 text-base text-tinta-suave">
              Con característica, ej. 381 555 1234
            </p>
            <input
              id={f("telefono")}
              name="tel"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              value={datos.telefono}
              onChange={cambiarDato("telefono")}
              onBlur={salirDeDato("telefono")}
              aria-invalid={Boolean(err("telefono"))}
              aria-describedby={ids(f("telefono-ayuda"), err("telefono") && idErr("telefono"))}
              className={clsx(INPUT, "mt-2")}
            />
            {err("telefono") && <MensajeError id={idErr("telefono")}>{err("telefono")}</MensajeError>}
          </div>

          <div>
            <label htmlFor={f("email")} className="block text-lg font-bold text-tinta">
              Email <span className="text-base font-medium text-tinta-suave">(recomendado: te avisamos ahí cada paso)</span>
            </label>
            <input
              id={f("email")}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={120}
              value={datos.email}
              onChange={cambiarDato("email")}
              onBlur={salirDeDato("email")}
              aria-invalid={Boolean(err("email"))}
              aria-describedby={ids(err("email") && idErr("email"))}
              className={clsx(INPUT, "mt-2")}
            />
            {err("email") && <MensajeError id={idErr("email")}>{err("email")}</MensajeError>}
          </div>

          <div>
            <label htmlFor={f("nota")} className="block text-lg font-bold text-tinta">
              Nota para la sucursal <span className="text-base font-medium text-tinta-suave">(opcional)</span>
            </label>
            <textarea
              id={f("nota")}
              name="nota"
              rows={3}
              maxLength={300}
              value={datos.nota}
              onChange={cambiarDato("nota")}
              onBlur={salirDeDato("nota")}
              aria-invalid={Boolean(err("nota"))}
              aria-describedby={ids(f("nota-cuenta"), err("nota") && idErr("nota"))}
              className={clsx(INPUT, "mt-2 resize-y")}
            />
            <p id={f("nota-cuenta")} className="mt-1 text-right text-sm text-tinta-suave">
              {datos.nota.length}/300
            </p>
            {err("nota") && <MensajeError id={idErr("nota")}>{err("nota")}</MensajeError>}
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-medium text-tinta">
            <input
              type="checkbox"
              checked={recordar}
              onChange={cambiarRecordar}
              className="size-5 shrink-0 accent-verde"
            />
            Recordar mis datos en este dispositivo
          </label>
        </fieldset>
          </>
        )}

        {/* Honeypot: invisible para personas, tentador para bots. Nombre y etiqueta sin
            significado para que ningún autocompletado lo llene, y display:none (`hidden`):
            los navegadores no completan campos que no se pueden enfocar. */}
        <div aria-hidden="true" className="hidden">
          <label htmlFor={f("lve-hp-campo")}>No completar este campo</label>
          <input
            ref={honeypot}
            id={f("lve-hp-campo")}
            name="lve_hp_campo"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore=""
            data-bwignore=""
            data-form-type="other"
            defaultValue=""
          />
        </div>

        {/* ---------------- Código de descuento ---------------- */}
        {vendiendo && catalogo?.acepta_codigos && (
          <div className="mt-8">
            <label htmlFor={f("codigo")} className="block text-lg font-bold text-tinta">
              Código de descuento <span className="text-base font-medium text-tinta-suave">(opcional)</span>
            </label>
            <input
              id={f("codigo")}
              name="codigo"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={30}
              disabled={enviando}
              value={codigo}
              onChange={(e) => {
                setCodigo(e.target.value.toUpperCase());
                if (errores.codigo) setErrores((prev) => ({ ...prev, codigo: undefined }));
              }}
              aria-invalid={Boolean(err("codigo"))}
              aria-describedby={ids(f("codigo-ayuda"), err("codigo") && idErr("codigo"))}
              className={clsx(INPUT, "mt-2 max-w-xs uppercase tracking-wider")}
            />
            <p id={f("codigo-ayuda")} className="mt-1 text-sm text-tinta-suave">
              Lo validamos al generar el ticket.
            </p>
            {err("codigo") && <MensajeError id={idErr("codigo")}>{err("codigo")}</MensajeError>}
          </div>
        )}

        {/* ---------------- Resumen ---------------- */}
        {!bloqueado && (
          <>
        <section
          aria-labelledby={f("resumen")}
          className="mt-10 rounded-xl border-2 border-dashed border-tinta/40 bg-papel/80 p-5"
        >
          <h4 id={f("resumen")} className="titulo-afiche text-3xl text-verde">
            <NumeroPaso n={pasoResumen} />
            Revisá tu pedido
          </h4>
          {vendiendo && sucursal && lineas.length > 0 ? (
            <>
              <ul className="mt-3 space-y-2">
                {lineas.map((l) => (
                  <li key={l.producto_id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold text-tinta">
                        {l.cantidad} × {l.nombre}
                      </p>
                      {l.detalle && <p className="text-base text-tinta-suave">{l.detalle}</p>}
                    </div>
                    <p className="shrink-0 text-lg font-semibold text-tinta tabular-nums">
                      {formatPesos(l.cantidad * l.precio_unitario)}
                    </p>
                  </li>
                ))}
              </ul>
              {conEnvio && (
                <p className="mt-1 text-base text-tinta">
                  Envío:{" "}
                  {porDistancia && cotizacionVigente?.estado !== "ok"
                    ? "se calcula con tu dirección"
                    : costoEnvio > 0
                      ? formatPesos(costoEnvio)
                      : "sin cargo"}
                </p>
              )}
              {promoEstimada && (
                <p className="mt-1 flex justify-between gap-3 text-base font-semibold text-verde">
                  <span>Promo: {promoEstimada.promo.nombre}</span>
                  <span className="tabular-nums">−{formatPesos(promoEstimada.monto)}</span>
                </p>
              )}
              {codigoLimpio && (
                <p className="mt-1 text-base text-tinta-suave">
                  Código {codigoLimpio}: el descuento se confirma en el ticket.
                </p>
              )}
              {descTransferencia > 0 && (
                <p className="mt-1 flex justify-between gap-3 text-base font-semibold text-verde">
                  <span>Pagando por transferencia ({pctTransferencia}% off)</span>
                  <span className="tabular-nums">−{formatPesos(descTransferencia)}</span>
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-t-2 border-tinta/15 pt-3">
                <span className="text-lg font-bold text-tinta">
                  {descTransferencia > 0 ? "Total con transferencia" : "Total"}
                </span>
                <output aria-live="polite" className="titulo-afiche text-5xl text-rojo-oscuro">
                  {formatPesos(total)}
                </output>
              </div>
              {descTransferencia > 0 && (
                <p className="mt-2 rounded-lg bg-verde/10 px-3 py-2 text-base font-semibold text-verde">
                  Ahorrás {formatPesos(descTransferencia)} pagando por transferencia.
                  {catalogo?.pago_online?.mercadopago ? (
                    <span className="font-normal text-tinta-suave">
                      {" "}
                      Con Mercado Pago son {formatPesos(totalLista)}.
                    </span>
                  ) : null}
                </p>
              )}
              <p className="mt-2 text-base text-tinta-suave">
                Precios de la sucursal {sucursal.nombre}
              </p>
              <p className="mt-1 text-base text-tinta-suave">
                {/* La dirección va siempre tal como figura en los afiches (config/sucursales). */}
                {conEnvio ? (
                  <>Te lo mandamos{datos.direccion.trim() ? ` a ${datos.direccion.trim()}` : ""}</>
                ) : (
                  <>
                    Retirás en {sucursal.direccion}
                    {catalogo?.retiro.horario && ` · ${catalogo.retiro.horario}`}
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="a-mano mt-2 text-2xl text-tinta-suave">
              {!sucursal
                ? "Elegí la sucursal para ver el precio"
                : vendiendo
                  ? "Elegí al menos un producto."
                  : "Todavía no hay precio para mostrar."}
            </p>
          )}
        </section>

        {/* ---------------- Envío ---------------- */}
        {/* Sin aria-live: cada error mueve el foco (al campo, que lee su mensaje, o a este
            aviso), así el lector lo anuncia una sola vez. */}
        {errorGeneral && (
          <p
            id={f("error-general")}
            tabIndex={-1}
            className="mt-6 flex items-start gap-2 rounded-lg border-2 border-rojo-oscuro/60 bg-white/85 p-4 text-lg font-semibold text-rojo-oscuro"
          >
            <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
            {errorGeneral}
          </p>
        )}

        <div ref={zonaEnvio} className="mt-6">
          <button
            type="submit"
            disabled={enviando || Boolean(sucursal && !vendiendo)}
            aria-describedby={f("aclaracion")}
            className="boton boton-rojo w-full text-xl sm:w-auto sm:min-w-72"
          >
            {enviando ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
                Armando tu ticket…
              </>
            ) : (
              "Generar mi ticket"
            )}
          </button>
          <p id={f("aclaracion")} className="mt-3 text-base text-tinta-suave">
            {catalogo?.pago_online?.mercadopago
              ? pctTransferencia > 0
                ? `Todavía no pagás nada: en el ticket te damos el alias para transferir con ${pctTransferencia}% off (o pagás con Mercado Pago, sin descuento).`
                : "Todavía no pagás nada: en el ticket pagás con Mercado Pago o por transferencia."
              : "Todavía no pagás nada: en el ticket te damos el alias y el monto exacto."}
            {catalogo && vendiendo && (
              <>
                {" "}
                Te lo reservamos {catalogo.vencimiento_horas}{" "}
                {catalogo.vencimiento_horas === 1 ? "hora" : "horas"} para que lo pagues.
              </>
            )}
          </p>
          {/* Ley 25.326: para qué se piden los datos, quién los guarda y cómo pedir que se borren */}
          <p id={f("privacidad")} className="mt-3 text-sm text-tinta-suave">
            Usamos tu nombre, tu teléfono y tu email (si lo dejás) solo para gestionar este pedido. Los
            guarda La Vieja Escuela en el sistema de la sucursal que elegiste y no se los pasamos a
            nadie. Para consultarlos, corregirlos o pedir que los borremos, escribinos por{" "}
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-verde underline underline-offset-2"
            >
              Instagram
            </a>
            .
          </p>
        </div>
          </>
        )}
      </div>

      {vendiendo && lineas.length > 0 && formVisible && !envioVisible && !enviando && (
        <div data-barra-total className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-tinta/20 bg-papel-claro/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_20px_-12px_rgb(0_0_0/0.4)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-tinta-suave">
                {lineas.reduce((acc, l) => acc + l.cantidad, 0)}{" "}
                {lineas.reduce((acc, l) => acc + l.cantidad, 0) === 1 ? "producto" : "productos"}
                {promoEstimada ? " · con promo" : ""}
                {descTransferencia > 0 ? ` · ${pctTransferencia}% off por transferencia` : ""}
              </p>
              <p className="titulo-afiche text-3xl leading-none text-rojo-oscuro tabular-nums">{formatPesos(total)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                zonaEnvio.current?.scrollIntoView({ behavior: reducir ? "instant" : "smooth", block: "center" });
                // El foco acompaña al scroll (teclado y lector de pantalla).
                zonaEnvio.current?.querySelector<HTMLElement>("button[type=submit], input, select, textarea")?.focus({ preventScroll: true });
              }}
              className="boton boton-rojo shrink-0 px-5 text-lg"
            >
              Continuar
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
