"use client";

import { useState } from "react";
import { BadgeCheck, CheckCircle2, ExternalLink } from "lucide-react";
import clsx from "clsx";
import { fechaHora, llamar, vibrar, type DatosLibreta, type TarjetaRed } from "./tipos";

const compacto = new Intl.NumberFormat("es-AR", { notation: "compact", maximumFractionDigits: 1 });
const entero = new Intl.NumberFormat("es-AR");
const cifra = (n: number | null) => (n === null ? "—" : n >= 10_000 ? compacto.format(n) : entero.format(n));

function Tarjeta({ t }: { t: TarjetaRed }) {
  const esIg = t.red === "instagram";
  return (
    <a href={t.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl bg-[#0f1115] p-3 text-white">
      <span className={clsx("block shrink-0 rounded-full p-[2.5px]", esIg ? "bg-[conic-gradient(from_200deg,#f9ce34,#ee2a7b,#6228d7,#f9ce34)]" : "bg-[conic-gradient(#25f4ee,#fe2c55,#25f4ee)]")}>
        <span className="block rounded-full bg-[#0f1115] p-[2px]">
          {t.foto_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={t.foto_url} alt="" className="size-14 rounded-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <span className="flex size-14 items-center justify-center rounded-full bg-white/10 text-lg font-bold">{esIg ? "IG" : "TT"}</span>
          )}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{t.nombre || `@${t.usuario}`}</span>
        <span className="block truncate text-xs text-white/60">
          {esIg ? "Instagram" : "TikTok"} · @{t.usuario}
        </span>
        {esIg && t.profesional ? (
          <span className="mt-1 grid grid-cols-3 gap-1 text-center">
            {(
              [
                ["publicaciones", t.publicaciones],
                ["seguidores", t.seguidores],
                ["seguidos", t.seguidos],
              ] as const
            ).map(([k, v]) => (
              <span key={k}>
                <span className="block text-base font-bold leading-tight">{cifra(v)}</span>
                <span className="block text-[10px] text-white/70">{k}</span>
              </span>
            ))}
          </span>
        ) : esIg ? (
          <span className="mt-1 block text-xs text-white/75">{t.error || "Lo leemos en unos minutos."}</span>
        ) : null}
      </span>
      <ExternalLink className="size-4 shrink-0 text-white/60" aria-hidden="true" />
    </a>
  );
}

/** "Tus redes": tarjetas como en Instagram y el usuario de cada red. */
export function Redes({ datos, onCambio }: { datos: DatosLibreta; onCambio: () => void }) {
  const tarjetas = datos.redes ?? [];
  const [ig, setIg] = useState(datos.perfil.instagram ?? "");
  const [tt, setTt] = useState(datos.tiktok ?? "");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const cambio = ig.trim().replace(/^@/, "") !== (datos.perfil.instagram ?? "") || tt.trim().replace(/^@/, "") !== (datos.tiktok ?? "");
  const igNoProfesional = tarjetas.some((t) => t.red === "instagram" && t.profesional === false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      await llamar({ accion: "redes", instagram: ig, tiktok: tt });
      vibrar(30);
      setListo(true);
      setTimeout(() => setListo(false), 2500);
      onCambio();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <h2 className="titulo-afiche text-xl text-verde">Tus redes</h2>
      <p className="mt-1 text-xs text-tinta-suave">
        Con tu usuario revisamos tus publicaciones solas: si mencionás a @laviejaescuelatuc, quedan verificadas al toque.
      </p>
      {tarjetas.length > 0 && (
        <div className="mt-3 space-y-2">
          {[...tarjetas]
            .sort((a, b) => (a.red === "instagram" ? 0 : 1) - (b.red === "instagram" ? 0 : 1))
            .map((t) => (
              <Tarjeta key={t.red} t={t} />
            ))}
        </div>
      )}
      {igNoProfesional && (
        <p className="mt-2 rounded-xl bg-sol/30 px-3 py-2 text-xs text-tinta">
          Para verificar tus publicaciones, pasá tu Instagram a <strong>cuenta profesional</strong> (gratis): Configuración → Tipo de cuenta y herramientas → Cambiar a cuenta profesional → Creador de contenido.
        </p>
      )}
      <form onSubmit={guardar} className="mt-3 grid grid-cols-2 gap-2">
        <label className="text-xs font-semibold text-tinta">
          Instagram
          <input
            value={ig}
            onChange={(e) => setIg(e.target.value)}
            placeholder="@usuario"
            autoCapitalize="none"
            spellCheck={false}
            className="mt-1 h-11 w-full rounded-xl border-2 border-tinta/60 bg-white px-3 text-sm font-normal"
          />
        </label>
        <label className="text-xs font-semibold text-tinta">
          TikTok
          <input
            value={tt}
            onChange={(e) => setTt(e.target.value)}
            placeholder="@usuario"
            autoCapitalize="none"
            spellCheck={false}
            className="mt-1 h-11 w-full rounded-xl border-2 border-tinta/60 bg-white px-3 text-sm font-normal"
          />
        </label>
        <button type="submit" disabled={guardando || !cambio} aria-busy={guardando || undefined} className="boton boton-verde col-span-2 disabled:opacity-50">
          {guardando ? "Guardando…" : listo ? "¡Listo!" : "Guardar mis redes"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-rojo-oscuro">
          {error}
        </p>
      )}
    </section>
  );
}

/** Estado de la publicación del mes. */
export function PublicacionDelMes({ datos }: { datos: DatosLibreta }) {
  const m = datos.publicacion_mes;
  if (!m) return null;
  return (
    <p className={clsx("mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-xs", m.hecha ? "bg-verde/10 text-verde" : "bg-sol/30 text-tinta")}>
      {m.hecha ? <CheckCircle2 className="mt-px size-4 shrink-0" aria-hidden="true" /> : <BadgeCheck className="mt-px size-4 shrink-0" aria-hidden="true" />}
      <span>
        {m.hecha ? (
          <>
            <strong>Publicación del mes: lista.</strong> La subiste {m.fecha ? fechaHora(m.fecha) : ""}.
          </>
        ) : (
          <>
            <strong>Publicación del mes:</strong> falta un posteo o reel en tu feed mencionando a @laviejaescuelatuc antes de fin de mes.
          </>
        )}
      </span>
    </p>
  );
}
