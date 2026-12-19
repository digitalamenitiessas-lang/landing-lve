"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Check, ChevronDown, Copy, Flame, Gift, Mail, MessageCircle, Share2, Users } from "lucide-react";
import { llamar, vibrar, type Amigos, type Comunidad, type ItemBandeja, type Racha } from "./tipos";

/**
 * Lo que une al socio con LVE más allá de la caja:
 *  - Mensajes: lo que le mandó el equipo y los avisos automáticos (aunque no tenga push).
 *  - Racha: semanas seguidas viniendo, con premio cada N.
 *  - Traé un amigo: su enlace para compartir; los dos ganan cuando el amigo viene.
 */

const cuando = (iso: string) => {
  const d = new Date(iso);
  const dias = Math.floor((Date.now() - d.getTime()) / 86400_000);
  if (dias < 1) return d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
  if (dias < 7) return d.toLocaleDateString("es-AR", { weekday: "long" });
  return d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
};

/** Campanita con lo que no leyó: lleva a Mensajes. */
export function CampanaMensajes({ sinLeer }: { sinLeer: number }) {
  if (!sinLeer) return null;
  return (
    <a
      href="#mensajes"
      className="no-imprimir lve-aparece flex items-center gap-3 rounded-2xl bg-sol/30 px-4 py-3 text-sm font-semibold text-tinta ring-1 ring-sol"
    >
      <span className="relative">
        <Bell className="size-5" aria-hidden="true" />
        <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-rojo text-[10px] font-bold text-white">{sinLeer}</span>
      </span>
      {sinLeer === 1 ? "Tenés un mensaje nuevo" : `Tenés ${sinLeer} mensajes nuevos`}
    </a>
  );
}

export function Mensajes({ c, onCambio }: { c: Comunidad; onCambio: () => void }) {
  const items = c.bandeja?.items ?? [];
  const [abierto, setAbierto] = useState<string | null>(null);
  const [mails, setMails] = useState(c.mails);
  const [todos, setTodos] = useState(false);
  const leidos = useRef(new Set<string>());
  const raiz = useRef<HTMLElement>(null);

  useEffect(() => setMails(c.mails), [c.mails]);

  // Llegó desde un aviso o un mail (?m=…): se abre ese mensaje y queda leído.
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("m");
    if (!m) return;
    setAbierto(m);
    void marcar(m);
    setTimeout(() => raiz.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    const u = new URL(window.location.href);
    u.searchParams.delete("m");
    window.history.replaceState({}, "", u.toString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function marcar(id: string) {
    if (leidos.current.has(id)) return;
    leidos.current.add(id);
    await llamar({ accion: "leido", id }).catch(() => null);
    onCambio();
  }

  async function cambiarMails(quiere: boolean) {
    setMails(quiere);
    try {
      await llamar({ accion: "mails", quiere });
      onCambio();
    } catch {
      setMails(!quiere);
    }
  }

  if (!c.bandeja) return null;
  const visibles = todos ? items : items.slice(0, 5);

  return (
    <section ref={raiz} id="mensajes" className="scroll-mt-4 rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10" aria-labelledby="mensajes-titulo">
      <div className="flex items-center justify-between gap-2">
        <h2 id="mensajes-titulo" className="titulo-afiche text-xl text-verde">
          Mensajes
        </h2>
        {c.bandeja.sin_leer > 1 && (
          <button
            type="button"
            onClick={async () => {
              await llamar({ accion: "leido", id: "todos" }).catch(() => null);
              onCambio();
            }}
            className="min-h-10 text-xs font-semibold text-verde underline"
          >
            Marcar todo leído
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="mt-2 text-sm text-tinta-suave">Acá te dejamos las novedades del Club, tus premios y los avisos de tus estrellitas.</p>
      ) : (
        <ul className="mt-3 divide-y divide-tinta/10">
          {visibles.map((m) => (
            <Mensaje
              key={m.id}
              m={m}
              abierto={abierto === m.id}
              onToggle={() => {
                setAbierto(abierto === m.id ? null : m.id);
                if (!m.leido) void marcar(m.id);
              }}
            />
          ))}
        </ul>
      )}
      {items.length > 5 && (
        <button type="button" onClick={() => setTodos(!todos)} className="mt-2 min-h-10 text-sm font-semibold text-verde underline">
          {todos ? "Ver menos" : `Ver los ${items.length}`}
        </button>
      )}

      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl bg-white/70 p-3 text-sm ring-1 ring-tinta/10">
        <input type="checkbox" checked={mails} onChange={(e) => void cambiarMails(e.target.checked)} className="mt-0.5 size-5 accent-[var(--color-verde)]" />
        <span>
          <span className="flex items-center gap-1.5 font-semibold text-tinta">
            <Mail className="size-4" aria-hidden="true" /> Recibir novedades por mail
          </span>
          <span className="block text-xs text-tinta-suave">Si no tenés los avisos del teléfono, te las mandamos por mail. Nada de spam: como mucho un par por semana.</span>
        </span>
      </label>
    </section>
  );
}

function Mensaje({ m, abierto, onToggle }: { m: ItemBandeja; abierto: boolean; onToggle: () => void }) {
  const interno = !m.url || m.url.includes("/libreta");
  return (
    <li className="py-1">
      <button type="button" onClick={onToggle} aria-expanded={abierto} className="flex w-full items-start gap-3 py-2 text-left">
        <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${m.leido ? "bg-transparent" : "bg-rojo"}`} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className={`block text-sm ${m.leido ? "text-tinta" : "font-bold text-tinta"}`}>{m.titulo}</span>
          {!abierto && <span className="block truncate text-xs text-tinta-suave">{m.cuerpo}</span>}
          {!m.leido && <span className="sr-only"> (sin leer)</span>}
        </span>
        <span className="shrink-0 text-[11px] text-tinta-suave first-letter:uppercase">{cuando(m.fecha)}</span>
        <ChevronDown className={`mt-0.5 size-4 shrink-0 text-tinta-suave transition-transform ${abierto ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {abierto && (
        <div className="lve-aparece mb-2 ml-5 space-y-2 rounded-2xl bg-white/80 p-3 text-sm text-tinta ring-1 ring-tinta/10">
          <p className="whitespace-pre-line leading-relaxed">{m.cuerpo}</p>
          {m.del_equipo && <p className="text-[11px] text-tinta-suave">Del equipo de La Vieja Escuela</p>}
          {m.url && !interno && (
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="boton boton-verde inline-flex">
              Abrir
            </a>
          )}
        </div>
      )}
    </li>
  );
}

/** Semanas seguidas viniendo: puntitos hasta la meta y cuánto falta para el premio. */
export function Constancia({ r }: { r: Racha }) {
  const enCiclo = r.semanas % r.meta === 0 && r.semanas > 0 && r.esta_semana ? r.meta : r.semanas % r.meta;
  return (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10" aria-labelledby="racha-titulo">
      <div className="flex items-start gap-3">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${r.semanas ? "bg-rojo text-white" : "bg-tinta/10 text-tinta-suave"}`}>
          <Flame className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="racha-titulo" className="titulo-afiche text-xl text-verde">
            {r.semanas ? `Racha de ${r.semanas} ${r.semanas === 1 ? "semana" : "semanas"}` : "Arrancá tu racha"}
          </h2>
          <p className="text-sm text-tinta-suave">
            {r.premio > 0 ? (
              enCiclo === r.meta ? (
                <>¡Completaste la racha! Te regalamos {r.premio} estrellitas.</>
              ) : (
                <>
                  Vení {r.faltan === 1 ? "una semana más" : `${r.faltan} semanas más`} seguidas y ganás <strong className="text-tinta">{r.premio} estrellitas</strong>.
                </>
              )
            ) : (
              "Cada semana que venís suma a tu racha."
            )}
          </p>
        </div>
      </div>
      <ol className="mt-3 flex gap-1.5" aria-label={`${enCiclo} de ${r.meta} semanas`}>
        {Array.from({ length: r.meta }, (_, i) => (
          <li key={i} className={`h-2.5 flex-1 rounded-full ${i < enCiclo ? "bg-rojo" : "bg-tinta/10"}`} />
        ))}
      </ol>
      {r.semanas > 0 && !r.esta_semana && <p className="mt-2 text-xs font-semibold text-rojo">Esta semana todavía no viniste: pasá antes del domingo para no cortarla.</p>}
    </section>
  );
}

/** Traé un amigo: compartir el enlace (WhatsApp, lo que tenga el teléfono o copiar). */
export function TraeUnAmigo({ a, nombre }: { a: Amigos; nombre: string }) {
  const [copiado, setCopiado] = useState(false);
  const texto = `Sumate al Club de La Vieja Escuela: es gratis, te dan un café de bienvenida y sumás estrellitas para canjear.${a.premio ? ` Si te anotás con mi enlace, cuando vayas por primera vez ganamos ${a.premio} estrellitas cada uno.` : ""} ${a.enlace}`;
  const puedeCompartir = typeof navigator !== "undefined" && "share" in navigator;

  async function compartir() {
    vibrar(15);
    try {
      await navigator.share({ title: "Club LVE", text: texto });
    } catch {
      /* canceló */
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(a.enlace);
      setCopiado(true);
      vibrar(15);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* sin portapapeles */
    }
  }

  return (
    <section className="pizarra relative overflow-hidden rounded-3xl p-5 text-tiza" aria-labelledby="amigo-titulo">
      <Gift className="absolute -right-3 -bottom-3 size-24 rotate-12 text-tiza/10" aria-hidden="true" />
      <p className="a-mano text-lg text-sol">Traé un amigo</p>
      <h2 id="amigo-titulo" className="titulo-afiche text-2xl">
        {a.premio ? `${a.premio} estrellitas para cada uno` : "Invitá a tus amigos"}
      </h2>
      <p className="mt-1 text-sm text-tiza/85">
        {nombre}, mandale tu enlace a quien quieras. {a.premio ? "Cuando se anote y venga por primera vez, ganan los dos." : ""}
      </p>
      <div className="relative mt-4 grid grid-cols-2 gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" className="boton boton-verde justify-center" onClick={() => vibrar(15)}>
          <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
        </a>
        {puedeCompartir ? (
          <button type="button" onClick={() => void compartir()} className="boton justify-center bg-tiza text-tinta">
            <Share2 className="size-4" aria-hidden="true" /> Compartir
          </button>
        ) : (
          <button type="button" onClick={() => void copiar()} className="boton justify-center bg-tiza text-tinta">
            {copiado ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />} {copiado ? "Copiado" : "Copiar enlace"}
          </button>
        )}
      </div>
      {puedeCompartir && (
        <button type="button" onClick={() => void copiar()} className="relative mt-2 min-h-10 text-xs font-semibold text-sol underline">
          {copiado ? "¡Enlace copiado!" : "Copiar el enlace"}
        </button>
      )}
      {(a.invitados > 0 || a.vinieron > 0) && (
        <p className="relative mt-2 flex items-center gap-1.5 text-xs text-tiza/85">
          <Users className="size-3.5" aria-hidden="true" />
          {a.invitados} {a.invitados === 1 ? "amigo se anotó" : "amigos se anotaron"} con tu enlace{a.vinieron ? ` · ${a.vinieron} ya vinieron` : ""}.
        </p>
      )}
    </section>
  );
}
