"use client";

/**
 * Estrellitas del Club LVE en "Mi libreta": saldo, ofertas armadas con sus gustos
 * ("te faltan 20 para tu cortado"), El Kiosco y el formulario de gustos sobre la carta.
 * Se canjea en la caja mostrando el QR: acá no se canjea nada.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Gift, Heart, Search, Sparkles, Star, X } from "lucide-react";
import clsx from "clsx";
import {
  fecha,
  fechaHora,
  LECHES,
  llamar,
  NOMBRE_MOV,
  pesos,
  SUCURSAL,
  TZ,
  vibrar,
  type Estrellitas as Datos,
  type Gustos,
  type ItemKiosco,
  type Leche,
  type PlatoCarta,
} from "./tipos";
import { DibujoKiosco } from "./DibujosKiosco";

const MULT: Record<string, string> = { "1": "", "1.5": "x1,5", "2": "x2" };
const CLAVE_PREGUNTADO = "lve_gustos_preguntado";

/** El QR está arriba de todo, en el carnet. */
function irAlQr() {
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: quieto ? "auto" : "smooth" });
}

/** Festejo cuando la caja le suma y llega a un premio nuevo. */
function PremioAlcanzado({ premio, onCerrar }: { premio: ItemKiosco; onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogo.current?.showModal();
    vibrar([60, 50, 60, 50, 120]);
  }, []);
  return (
    <dialog
      ref={dialogo}
      onClose={onCerrar}
      aria-labelledby="premio-titulo"
      className="pizarra m-auto w-[min(100%-2rem,24rem)] overflow-hidden rounded-3xl p-6 text-center shadow-2xl backdrop:bg-tinta/70"
    >
      <Constelacion />
      <div className="lve-sello mx-auto flex size-28 items-center justify-center rounded-full border-[6px] border-double border-sol" aria-hidden="true">
        <DibujoKiosco nombre={premio.nombre} className="h-16 w-auto text-sol" />
      </div>
      <p className="a-mano mt-4 text-2xl text-sol">¡Lo lograste!</p>
      <h2 id="premio-titulo" className="titulo-afiche mt-1 text-3xl text-tiza">
        Ya tenés {premio.nombre.toLowerCase()}
      </h2>
      <p className="mt-2 text-sm text-tiza/85">Mostrá tu QR en la caja y es tuyo. Te descontamos {premio.estrellitas} estrellitas.</p>
      <button
        type="button"
        onClick={() => {
          dialogo.current?.close();
          irAlQr();
        }}
        className="boton mt-5 w-full bg-sol text-tinta"
      >
        Ver mi QR
      </button>
      <button type="button" onClick={() => dialogo.current?.close()} className="mt-2 min-h-11 w-full text-sm font-semibold text-tiza/80 underline">
        Después
      </button>
    </dialog>
  );
}

function hoyDoble(r: Datos["reglas"], cumpleMes: string | null | undefined): "finde" | "cumple" | null {
  const ahora = new Date();
  const dia = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(ahora);
  const mes = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "2-digit" }).format(ahora);
  if (r.cumple_doble && cumpleMes && cumpleMes === mes) return "cumple";
  if (r.finde_doble && (dia === "Sat" || dia === "Sun")) return "finde";
  return null;
}

/** Cuánto hay que gastar hoy para juntar `faltan` estrellitas (mismo redondeo que la caja). */
function gastoPara(faltan: number, r: Datos["reglas"], doble: boolean) {
  const factor = (r.multiplicador || 1) * (doble ? 2 : 1);
  return Math.ceil(faltan / factor) * r.pesos_por_estrellita;
}

/** Número que sube de a poco cuando cambia el saldo (la caja suma mientras la libreta está abierta). */
function useContador(valor: number) {
  const [mostrado, setMostrado] = useState(valor);
  const previo = useRef(valor);
  useEffect(() => {
    const desde = previo.current;
    previo.current = valor;
    if (desde === valor) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMostrado(valor);
      return;
    }
    const inicio = performance.now();
    const dur = 900;
    let raf = 0;
    const paso = (t: number) => {
      const k = Math.min(1, (t - inicio) / dur);
      setMostrado(Math.round(desde + (valor - desde) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return mostrado;
}

export function Estrellitas({ est, onCambio }: { est: Datos; onCambio: () => void }) {
  const r = est.reglas;
  const saldo = useContador(est.saldo);
  const [ganadas, setGanadas] = useState<number | null>(null);
  const previo = useRef(est.saldo);
  const [editando, setEditando] = useState(false);
  const [sinPreguntar, setSinPreguntar] = useState(false);
  useEffect(() => {
    try {
      setSinPreguntar(localStorage.getItem(CLAVE_PREGUNTADO) !== "1");
    } catch {}
  }, []);
  const noPreguntarMas = () => {
    setSinPreguntar(false);
    try {
      localStorage.setItem(CLAVE_PREGUNTADO, "1");
    } catch {}
  };

  const [premio, setPremio] = useState<ItemKiosco | null>(null);
  // Si la caja le suma mientras mira la libreta: "+30" que aparece y se va.
  // Y si con eso llegó a un premio nuevo, festejo grande.
  useEffect(() => {
    const antes = previo.current;
    const dif = est.saldo - antes;
    previo.current = est.saldo;
    if (dif > 0) {
      const nuevo = est.kiosco.filter((k) => k.estrellitas > antes && k.estrellitas <= est.saldo).sort((a, b) => b.estrellitas - a.estrellitas)[0];
      if (nuevo) setPremio(nuevo);
      setGanadas(dif);
      vibrar([30, 40, 60]);
      const t = setTimeout(() => setGanadas(null), 3200);
      return () => clearTimeout(t);
    }
  }, [est.saldo, est.kiosco]);

  const kiosco = useMemo(() => [...est.kiosco].sort((a, b) => a.estrellitas - b.estrellitas), [est.kiosco]);
  const alcanzan = kiosco.filter((k) => k.estrellitas <= est.saldo);
  const proximo = kiosco.find((k) => k.estrellitas > est.saldo) ?? null;
  const doble = hoyDoble(r, est.cumple_mes);
  // Lo que ya dice el pizarrón ("te faltan X para la medialuna") no se repite como oferta.
  const sugerencias = (est.sugerencias ?? []).filter((s) => s.motivo || s.producto || s.item_id !== proximo?.id).slice(0, 3);
  const favoritos = (est.favoritos ?? []).filter((f) => !f.elegido).slice(0, 5);
  const gustos = est.gustos ?? null;
  const tieneGustos = !!gustos && (gustos.favoritos.length > 0 || !!gustos.leche || !!gustos.dulce_salado || !!gustos.nota);
  const mult = MULT[String(r.multiplicador)] ?? `x${String(r.multiplicador).replace(".", ",")}`;

  if (!r.activo) return null;

  return (
    <section aria-labelledby="estrellitas-titulo" className="no-imprimir space-y-3">
      {/* Pizarrón con el saldo */}
      <div className="pizarra overflow-hidden rounded-3xl p-5 shadow-sm">
        <Constelacion />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="a-mano text-xl text-sol">Tus estrellitas</p>
            <h2 id="estrellitas-titulo" className="sr-only">
              Tus estrellitas
            </h2>
            <p className="mt-1 flex items-end gap-2" aria-live="polite">
              <Star className="mb-2 size-9 fill-sol text-sol drop-shadow" aria-hidden="true" />
              <span className="titulo-afiche text-6xl leading-none text-tiza tabular-nums">{saldo}</span>
              <span className="mb-1.5 text-sm text-tiza/80">{est.saldo === 1 ? "estrellita" : "estrellitas"}</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {mult && <span className="rounded-full bg-sol px-2.5 py-1 text-xs font-bold text-tinta">Tu plan suma {mult}</span>}
            {doble && (
              <span className="rounded-full bg-rojo px-2.5 py-1 text-xs font-bold text-tiza">
                {doble === "finde" ? "Hoy suma doble" : "Mes de tu cumple: doble"}
              </span>
            )}
          </div>
        </div>

        {ganadas !== null && (
          <p className="lve-sello absolute top-5 right-5 rotate-[-8deg] rounded-xl bg-sol px-3 py-1.5 font-display text-2xl text-tinta shadow-lg" role="status">
            +{ganadas}
          </p>
        )}

        {proximo ? (
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <p className="text-tiza">
                Te faltan <strong className="text-sol">{proximo.estrellitas - est.saldo}</strong> para {proximo.nombre.toLowerCase()}
              </p>
              <p className="text-xs text-tiza/70 tabular-nums">
                {est.saldo}/{proximo.estrellitas}
              </p>
            </div>
            <Barra valor={est.saldo} total={proximo.estrellitas} oscuro />
            <p className="mt-1.5 text-xs text-tiza/75">
              Con una compra de {pesos(gastoPara(proximo.estrellitas - est.saldo, r, !!doble))}{doble ? " hoy" : ""}, llegás.
            </p>
          </div>
        ) : kiosco.length > 0 ? (
          <p className="mt-4 text-sm text-tiza">Te alcanza para todo El Kiosco. Elegí tu premio en la caja.</p>
        ) : null}

        {alcanzan.length > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-tiza/10 py-2 pr-2 pl-3 text-sm text-tiza ring-1 ring-sol/40">
            <Gift className="size-4 shrink-0 text-sol" aria-hidden="true" />
            <p className="flex-1">Ya podés canjear {alcanzan.length === 1 ? alcanzan[0].nombre.toLowerCase() : `${alcanzan.length} premios`}.</p>
            <button type="button" onClick={irAlQr} className="min-h-10 shrink-0 rounded-lg bg-sol px-3 text-xs font-bold text-tinta">
              Ver mi QR
            </button>
          </div>
        )}

        {est.proximo_vence && (
          <p className="mt-3 text-xs text-tiza/75">
            {est.proximo_vence.cantidad} {est.proximo_vence.cantidad === 1 ? "vence" : "vencen"} el {fecha(est.proximo_vence.fecha)}. Usalas antes.
          </p>
        )}
      </div>

      {/* Primera vez: que cuente qué le gusta (sin eso no hay ofertas a su medida) */}
      {!tieneGustos && sinPreguntar && (
        <div className="lve-aparece rounded-3xl bg-sol/25 p-5 ring-1 ring-sol">
          <p className="a-mano text-xl text-rojo">¿Cortado o latte?</p>
          <p className="mt-1 text-sm font-semibold text-tinta">Contanos qué te gusta y te avisamos cuánto te falta para tenerlo gratis.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setEditando(true)} className="boton boton-verde flex-1">
              Contar mis gustos
            </button>
            <button type="button" onClick={noPreguntarMas} className="min-h-11 px-3 text-sm font-semibold text-tinta-suave underline">
              Ahora no
            </button>
          </div>
        </div>
      )}

      {/* Ofertas armadas con sus gustos */}
      {sugerencias.length > 0 && (
        <div className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
          <h3 className="flex items-center gap-2 font-semibold text-tinta">
            <Sparkles className="size-5 text-sol" aria-hidden="true" /> Pensado para vos
          </h3>
          <ul className="mt-3 space-y-2">
            {sugerencias.map((s) => {
              const listo = s.faltan <= 0;
              return (
                <li key={`${s.item_id}-${s.producto ?? ""}`} className={clsx("rounded-2xl p-3 ring-1", listo ? "bg-sol/25 ring-sol" : "bg-white ring-tinta/10")}>
                  <p className="text-sm font-semibold text-tinta">{listo ? `Ya podés canjear ${s.producto ? `tu ${s.producto.toLowerCase()}` : s.item.toLowerCase()}` : s.texto}</p>
                  <p className="mt-0.5 text-xs text-tinta-suave">
                    {[s.motivo, s.producto && s.producto !== s.item ? s.item : null, listo ? "pedilo en la caja con tu QR" : `una compra de ${pesos(gastoPara(s.faltan, r, !!doble))} y llegás`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {!listo && <Barra valor={s.estrellitas - s.faltan} total={s.estrellitas} />}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* El Kiosco */}
      {kiosco.length > 0 && (
        <div className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
          <h3 className="titulo-afiche text-xl text-verde">El Kiosco</h3>
          <p className="mt-0.5 text-xs text-tinta-suave">Canjeás en la caja mostrando tu QR. Valen en Santa Fe y en la 24.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {kiosco.map((k) => (
              <Premio key={k.id} k={k} saldo={est.saldo} />
            ))}
          </ul>
        </div>
      )}

      {/* Gustos */}
      <div className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-semibold text-tinta">
              <Heart className="size-5 text-rojo" aria-hidden="true" /> Tus gustos
            </h3>
            <p className="mt-0.5 text-xs text-tinta-suave">Con esto te avisamos cuánto te falta para lo que te gusta.</p>
          </div>
          <button type="button" onClick={() => setEditando(true)} className="min-h-11 shrink-0 rounded-xl bg-verde px-3 text-sm font-semibold text-tiza">
            {tieneGustos ? "Editar" : "Contanos"}
          </button>
        </div>
        {tieneGustos && gustos ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {gustos.favoritos.map((f) => (
              <span key={f.id} className="rounded-full bg-verde/10 px-2.5 py-1 text-xs font-semibold text-verde">
                {f.nombre}
              </span>
            ))}
            {gustos.leche && <span className="rounded-full bg-celeste-claro px-2.5 py-1 text-xs font-semibold text-tinta">Leche {gustos.leche.toLowerCase()}</span>}
            {gustos.dulce_salado && (
              <span className="rounded-full bg-sol/30 px-2.5 py-1 text-xs font-semibold text-tinta">
                {gustos.dulce_salado === "los dos" ? "Dulce y salado" : gustos.dulce_salado === "dulce" ? "Dulce" : "Salado"}
              </span>
            )}
          </div>
        ) : (
          <p className="mt-3 rounded-xl bg-white px-3 py-2 text-sm text-tinta-suave ring-1 ring-tinta/10">
            Elegí de la carta lo que más te gusta y te armamos ofertas a tu medida.
          </p>
        )}
        {favoritos.length > 0 && (
          <p className="mt-3 text-xs text-tinta-suave">
            Lo que más pedís: {favoritos.map((f) => (f.veces > 1 ? `${f.nombre} (${f.veces})` : f.nombre)).join(", ")}
          </p>
        )}
      </div>

      <Movimientos est={est} />

      <p className="px-2 text-center text-xs text-tinta-suave">
        Sumás 1 estrellita cada {pesos(r.pesos_por_estrellita)}
        {mult ? `, ${mult} por tu plan` : ""}
        {r.finde_doble ? ", doble los fines de semana" : ""}
        {r.cumple_doble ? " y en el mes de tu cumple" : ""}. Vencen a los {r.vence_meses} meses.
      </p>

      {premio && <PremioAlcanzado premio={premio} onCerrar={() => setPremio(null)} />}

      {editando && (
        <EditorGustos
          gustos={gustos}
          onCerrar={() => setEditando(false)}
          onGuardado={() => {
            setEditando(false);
            noPreguntarMas();
            onCambio();
          }}
        />
      )}
    </section>
  );
}

function Barra({ valor, total, oscuro }: { valor: number; total: number; oscuro?: boolean }) {
  const pct = Math.max(0, Math.min(100, total ? (valor / total) * 100 : 0));
  return (
    <div className={clsx("mt-1.5 h-2.5 overflow-hidden rounded-full", oscuro ? "bg-tiza/15" : "bg-tinta/10")} aria-hidden="true">
      <div className="h-full rounded-full bg-sol transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Premio({ k, saldo }: { k: ItemKiosco; saldo: number }) {
  const listo = saldo >= k.estrellitas;
  return (
    <li className={clsx("flex flex-col overflow-hidden rounded-2xl ring-1", listo ? "bg-white ring-sol shadow-sm" : "bg-papel ring-tinta/10")}>
      <div className={clsx("pizarra flex h-20 items-center justify-center", listo ? "text-sol" : "text-tiza/80")}>
        <DibujoKiosco nombre={k.nombre} className="h-16 w-auto" />
        {listo && <span className="absolute top-2 right-2 rounded-full bg-sol px-2 py-0.5 text-[10px] font-bold text-tinta">¡Te alcanza!</span>}
      </div>
      <div className="flex flex-1 flex-col p-3">
      <p className={clsx("text-sm font-semibold", listo ? "text-tinta" : "text-tinta-suave")}>{k.nombre}</p>
      {k.descripcion && <p className="mt-0.5 line-clamp-2 text-[11px] text-tinta-suave">{k.descripcion}</p>}
      <p className="mt-auto flex items-center gap-1 pt-2 text-sm font-bold text-tinta">
        <Star className="size-4 fill-sol text-sol" aria-hidden="true" /> {k.estrellitas}
      </p>
      {listo ? (
        <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-verde">
          <Check className="size-3.5" aria-hidden="true" /> Te alcanza
        </p>
      ) : (
        <>
          <Barra valor={saldo} total={k.estrellitas} />
          <p className="mt-1 text-[11px] text-tinta-suave">Faltan {k.estrellitas - saldo}</p>
        </>
      )}
      </div>
    </li>
  );
}

function Movimientos({ est }: { est: Datos }) {
  const movs = est.movimientos.filter((m) => !m.anulado).slice(0, 8);
  if (movs.length === 0) return null;
  return (
    <details className="group rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-tinta">
        Tus movimientos
        <ChevronDown className="size-5 text-tinta-suave transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="mt-2 divide-y divide-tinta/10">
        {movs.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <div className="min-w-0">
              <p className="truncate font-semibold text-tinta">{m.detalle || NOMBRE_MOV[m.tipo]}</p>
              <p className="text-xs text-tinta-suave">
                {NOMBRE_MOV[m.tipo]} · {m.sucursal ? `${SUCURSAL[m.sucursal]} · ` : ""}
                {fechaHora(m.created_at)}
              </p>
            </div>
            <span className={clsx("shrink-0 font-bold tabular-nums", m.cantidad > 0 ? "text-verde" : "text-rojo-oscuro")}>
              {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Formulario de gustos sobre la carta                                  */
/* ------------------------------------------------------------------ */

const DULCE: { v: Gustos["dulce_salado"]; t: string }[] = [
  { v: "dulce", t: "Dulce" },
  { v: "salado", t: "Salado" },
  { v: "los dos", t: "Los dos" },
];
const MAX_FAVORITOS = 12;
const CLASICOS = [/^cafe|espresso|cortado|lagrima|americano|lungo/, /latte|flat white|capuch|capuccino|mocca|submarino/, /medialuna|croissant/, /tostad|tostado/, /budin|torta|alfajor|cookie|brownie|scon/, /jugo|limonada|licuado/, /desayuno|merienda/];

function normal(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function EditorGustos({ gustos, onCerrar, onGuardado }: { gustos: Gustos | null; onCerrar: () => void; onGuardado: () => void }) {
  const [carta, setCarta] = useState<PlatoCarta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [elegidos, setElegidos] = useState<{ id: string; nombre: string }[]>(gustos?.favoritos ?? []);
  const [leche, setLeche] = useState<Leche | null>(gustos?.leche ?? null);
  const [dulce, setDulce] = useState<Gustos["dulce_salado"]>(gustos?.dulce_salado ?? null);
  const [nota, setNota] = useState(gustos?.nota ?? "");
  const [guardando, setGuardando] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogo.current?.showModal();
    llamar<{ carta: PlatoCarta[] }>({ accion: "carta_gustos" })
      .then((r) => setCarta(r.carta))
      .catch((e: Error) => setError(e.message));
  }, []);

  const visibles = useMemo(() => {
    const t = normal(q.trim());
    const lista = carta ?? [];
    if (t) return lista.filter((p) => normal(p.nombre).includes(t)).slice(0, 60);
    // Sin búsqueda: primero lo de todos los días en un café (cafés, medialunas, tostados…).
    const puntaje = (n: string) => {
      const i = CLASICOS.findIndex((re) => re.test(normal(n)));
      return i < 0 ? CLASICOS.length : i;
    };
    return [...lista].sort((a, b) => puntaje(a.nombre) - puntaje(b.nombre) || a.nombre.localeCompare(b.nombre, "es")).slice(0, 40);
  }, [carta, q]);
  const elegido = (id: string) => elegidos.some((e) => e.id === id);

  function alternar(p: PlatoCarta) {
    setElegidos((xs) => (xs.some((x) => x.id === p.id) ? xs.filter((x) => x.id !== p.id) : xs.length >= MAX_FAVORITOS ? xs : [...xs, { id: p.id, nombre: p.nombre }]));
  }

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await llamar({ accion: "gustos", favoritos: elegidos.map((e) => e.id), leche, dulce_salado: dulce, nota: nota.trim() || null });
      vibrar(30);
      onGuardado();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos guardar tus gustos.");
      setGuardando(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      onClose={onCerrar}
      aria-labelledby="gustos-titulo"
      className="m-auto max-h-[92dvh] w-[min(100%-1.5rem,28rem)] overflow-hidden rounded-3xl bg-papel-claro p-0 text-tinta shadow-2xl backdrop:bg-tinta/60"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-tinta/10 p-5 pb-3">
          <div>
            <p className="a-mano text-lg text-rojo">Contanos</p>
            <h2 id="gustos-titulo" className="titulo-afiche text-2xl text-verde">
              Tus gustos
            </h2>
          </div>
          <button type="button" onClick={() => dialogo.current?.close()} className="flex size-11 items-center justify-center rounded-full text-tinta-suave" aria-label="Cerrar">
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <fieldset className="min-w-0">
            <legend className="text-sm font-semibold">¿Qué te gusta de la carta?</legend>
            <p className="text-xs text-tinta-suave">
              Elegí hasta {MAX_FAVORITOS}. {elegidos.length > 0 && `Llevás ${elegidos.length}.`}
            </p>
            {elegidos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {elegidos.map((e) => (
                  <button key={e.id} type="button" onClick={() => setElegidos((xs) => xs.filter((x) => x.id !== e.id))} className="flex min-h-9 items-center gap-1 rounded-full bg-verde px-3 text-xs font-semibold text-tiza">
                    {e.nombre} <X className="size-3.5" aria-label="Quitar" />
                  </button>
                ))}
              </div>
            )}
            <label className="relative mt-3 block">
              <span className="sr-only">Buscar en la carta</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cortado, medialuna, tostado…"
                className="h-12 w-full rounded-xl border-2 border-tinta/30 bg-white pr-3 pl-9 text-base"
              />
            </label>
            <div className="mt-2 max-h-64 overflow-y-auto rounded-2xl bg-white ring-1 ring-tinta/10">
              {!carta && !error && <p className="p-4 text-center text-sm text-tinta-suave">Trayendo la carta…</p>}
              {carta && visibles.length === 0 && <p className="p-4 text-center text-sm text-tinta-suave">No encontramos «{q.trim()}» en la carta.</p>}
              {carta && !q.trim() && visibles.length > 0 && <p className="px-3 pt-2 text-[11px] font-semibold tracking-wide text-tinta-suave uppercase">Lo más pedido en LVE · buscá el resto arriba</p>}
              <ul className="divide-y divide-tinta/5">
                {visibles.map((p) => {
                  const si = elegido(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => alternar(p)}
                        aria-pressed={si}
                        disabled={!si && elegidos.length >= MAX_FAVORITOS}
                        className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm disabled:opacity-40"
                      >
                        <span className={clsx(si && "font-semibold text-verde")}>{p.nombre}</span>
                        <span className={clsx("flex size-6 shrink-0 items-center justify-center rounded-full ring-1", si ? "bg-verde text-tiza ring-verde" : "ring-tinta/25")}>
                          {si && <Check className="size-4" aria-hidden="true" />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="text-sm font-semibold">¿Con qué leche?</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LECHES.map((l) => (
                <Opcion key={l} activo={leche === l} onClick={() => setLeche(leche === l ? null : l)}>
                  {l}
                </Opcion>
              ))}
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="text-sm font-semibold">¿Dulce o salado?</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DULCE.map((d) => (
                <Opcion key={d.t} activo={dulce === d.v} onClick={() => setDulce(dulce === d.v ? null : d.v)}>
                  {d.t}
                </Opcion>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="text-sm font-semibold">Algo más que quieras contarnos</span>
            <textarea
              value={nota}
              onChange={(e) => setNota(e.target.value.slice(0, 240))}
              rows={2}
              placeholder="Ej.: sin azúcar, celíaco, el café bien cargado"
              className="mt-1 w-full rounded-xl border-2 border-tinta/30 bg-white p-3 text-base"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-rojo/10 px-3 py-2 text-sm font-semibold text-rojo-oscuro">
              {error}
            </p>
          )}
        </div>

        <footer className="border-t border-tinta/10 p-4">
          <button type="button" onClick={() => void guardar()} disabled={guardando} aria-busy={guardando || undefined} className="boton boton-verde w-full">
            {guardando ? "Guardando…" : "Guardar mis gustos"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

function Opcion({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={clsx("min-h-11 rounded-full px-4 text-sm font-semibold ring-1", activo ? "bg-verde text-tiza ring-verde" : "bg-white text-tinta ring-tinta/15")}
    >
      {children}
    </button>
  );
}

/** Estrellitas dibujadas con tiza en el fondo del pizarrón. */
function Constelacion() {
  return (
    <svg className="pointer-events-none absolute inset-0 -z-10 size-full opacity-25" aria-hidden="true">
      {[
        [62, 16, 5],
        [94, 40, 6],
        [80, 28, 3],
        [96, 92, 5],
        [4, 96, 3],
      ].map(([x, y, s], i) => (
        <text key={i} x={`${x}%`} y={`${y}%`} fontSize={s * 3} fill="#f0b429" textAnchor="middle">
          ★
        </text>
      ))}
    </svg>
  );
}
