"use client";

/**
 * Escuela de Baristas y eventos: próximos cursos, catas y eventos con cupo.
 * En la libreta se anota con un toque; en /club se ven con el precio Gratis.
 */
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, GraduationCap, MapPin, Users } from "lucide-react";
import clsx from "clsx";
import { llamar, pesos, SUCURSAL, TZ, type EventoClub } from "./tipos";

const TIPO = { curso: "Curso", cata: "Cata", evento: "Evento" } as const;

function cuando(iso: string) {
  return new Date(iso).toLocaleString("es-AR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

export function Escuela({ conSesion, titulo = "Escuela de Baristas" }: { conSesion: boolean; titulo?: string }) {
  const [eventos, setEventos] = useState<EventoClub[] | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback(() => {
    llamar<{ eventos: EventoClub[] }>({ accion: "eventos" })
      .then((r) => setEventos(r.eventos))
      .catch(() => setEventos([]));
  }, []);
  useEffect(() => cargar(), [cargar]);

  async function anotar(ev: EventoClub) {
    setOcupado(ev.id);
    setError(null);
    try {
      await llamar({ accion: "inscribir", id: ev.id, quiere: !ev.inscripto });
      cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(null);
    }
  }

  if (!eventos || eventos.length === 0) return null;
  return (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10" aria-labelledby="escuela">
      <h2 id="escuela" className="titulo-afiche flex items-center gap-2 text-xl text-verde">
        <GraduationCap className="size-5" aria-hidden="true" /> {titulo}
      </h2>
      <p className="mt-1 text-sm text-tinta-suave">Aprendé a tirar café, a hacer latte art y a preparar café de especialidad en casa.</p>
      <ul className="mt-3 space-y-3">
        {eventos.map((ev) => {
          const lleno = ev.inscriptos >= ev.cupo && !ev.inscripto;
          return (
            <li key={ev.id} className={clsx("rounded-2xl p-4 ring-1", ev.inscripto ? "bg-verde/10 ring-verde/40" : "bg-white ring-tinta/10")}>
              <p className="text-xs font-semibold tracking-wide text-rojo uppercase">{TIPO[ev.tipo]}</p>
              <h3 className="text-base font-bold text-tinta">{ev.titulo}</h3>
              {ev.descripcion && <p className="mt-1 text-sm text-tinta-suave">{ev.descripcion}</p>}
              <ul className="mt-2 space-y-1 text-xs text-tinta-suave">
                <li className="flex items-center gap-1.5 first-letter:uppercase">
                  <CalendarDays className="size-3.5" aria-hidden="true" /> {cuando(ev.fecha)} · {ev.duracion_min} min
                </li>
                <li className="flex items-center gap-1.5">
                  <MapPin className="size-3.5" aria-hidden="true" /> {SUCURSAL[ev.sucursal]}
                </li>
                <li className="flex items-center gap-1.5">
                  <Users className="size-3.5" aria-hidden="true" /> {Math.max(0, ev.cupo - ev.inscriptos)} lugares libres
                </li>
              </ul>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-tinta">{ev.precio ? `${pesos(ev.precio)} (se abona en el local)` : "Sin cargo para vos"}</p>
                {conSesion ? (
                  <button
                    type="button"
                    disabled={lleno || ocupado === ev.id}
                    onClick={() => void anotar(ev)}
                    className={clsx("boton px-4 py-2 text-sm", ev.inscripto ? "boton-tinta" : "boton-rojo")}
                  >
                    {lleno ? "Completo" : ev.inscripto ? "Liberar mi lugar" : "Anotarme"}
                  </button>
                ) : (
                  <a href="#sumate" className="boton boton-rojo px-4 py-2 text-sm">
                    Sumate para anotarte
                  </a>
                )}
              </div>
              {ev.inscripto && <p className="mt-2 text-xs font-semibold text-verde">Estás anotado. Te recordamos el día anterior.</p>}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-rojo-oscuro">
          {error}
        </p>
      )}
    </section>
  );
}
