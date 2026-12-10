"use client";

/**
 * Boletín del Abanderado: asistencias, publicaciones, nota de conducta, racha
 * de semanas y medallas. Todo se calcula con el historial de la libreta.
 */
import { Award, BookOpen, CalendarCheck, Flame, Map as Mapa, Medal, Star } from "lucide-react";
import clsx from "clsx";
import type { DatosLibreta } from "./tipos";

/** Lunes (AAAA-MM-DD) de la semana de una fecha, en hora argentina. */
function lunesDe(iso: string): string {
  const d = new Date(new Date(iso).getTime() - 3 * 3_600_000);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

function racha(fechas: string[]): number {
  const semanas = new Set(fechas.map(lunesDe));
  let n = 0;
  const cursor = new Date(`${lunesDe(new Date().toISOString())}T12:00:00Z`);
  // Si esta semana todavía no vino, la racha se cuenta desde la anterior.
  if (!semanas.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 7);
  while (semanas.has(cursor.toISOString().slice(0, 10))) {
    n++;
    cursor.setUTCDate(cursor.getUTCDate() - 7);
  }
  return n;
}

export function Boletin({ datos }: { datos: DatosLibreta }) {
  const h = datos.historial;
  const aprobadas = datos.contenidos.filter((c) => c.estado === "aprobado").length;
  const faltas = datos.contenidos.filter((c) => c.estado === "vencido" || c.estado === "rechazado").length;
  const conducta = Math.max(1, 10 - faltas * 2);
  const semanas = racha(h.map((c) => c.created_at));
  const mes = new Date().toISOString().slice(0, 7);
  const esteMes = h.filter((c) => c.created_at.slice(0, 7) === mes).length;
  const sucursales = new Set(h.map((c) => c.sucursal)).size;

  const medallas = [
    { icono: BookOpen, nombre: "Primer día de clases", como: "Tu primera visita", ok: h.length >= 1 },
    { icono: Star, nombre: "Cuadro de honor", como: "5 publicaciones aprobadas", ok: aprobadas >= 5 },
    { icono: Flame, nombre: "Asistencia perfecta", como: "4 semanas seguidas", ok: semanas >= 4 },
    { icono: Mapa, nombre: "De excursión", como: "Ir a las dos sucursales", ok: sucursales >= 2 },
    { icono: Award, nombre: "Abanderado del mes", como: "8 visitas en un mes", ok: esteMes >= 8 },
  ];
  const ganadas = medallas.filter((m) => m.ok).length;

  return (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="titulo-afiche text-xl text-verde">Tu boletín</h2>
        <p className="a-mano text-lg text-rojo">
          {ganadas}/{medallas.length} medallas
        </p>
      </div>

      <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
        <Dato titulo="Asistencias" valor={h.length} icono={<CalendarCheck className="size-4" aria-hidden="true" />} />
        <Dato titulo="Publicadas" valor={aprobadas} icono={<Star className="size-4" aria-hidden="true" />} />
        <Dato titulo="Conducta" valor={conducta} icono={<Medal className="size-4" aria-hidden="true" />} resaltar={conducta >= 8} />
        <Dato titulo="Racha" valor={`${semanas} sem`} icono={<Flame className="size-4" aria-hidden="true" />} />
      </dl>

      <ul className="mt-4 grid grid-cols-5 gap-2">
        {medallas.map((m) => (
          <li key={m.nombre} className="flex flex-col items-center text-center" title={`${m.nombre}: ${m.como}`}>
            <span
              className={clsx(
                "flex size-12 items-center justify-center rounded-full ring-2",
                m.ok ? "bg-sol text-tinta ring-sol shadow-[0_3px_0_var(--color-cafe)]" : "bg-tinta/5 text-tinta/30 ring-tinta/10",
              )}
            >
              <m.icono className="size-5" aria-hidden="true" />
            </span>
            <span className={clsx("mt-1 text-[0.65rem] leading-tight", m.ok ? "font-bold text-tinta" : "text-tinta-suave")}>{m.nombre}</span>
            <span className="sr-only">{m.ok ? "Ganada" : `Falta: ${m.como}`}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-tinta-suave">La nota de conducta baja 2 puntos por cada publicación vencida o rechazada.</p>
    </section>
  );
}

function Dato({ titulo, valor, icono, resaltar }: { titulo: string; valor: number | string; icono: React.ReactNode; resaltar?: boolean }) {
  return (
    <div className="rounded-2xl bg-white px-1 py-2 ring-1 ring-tinta/10">
      <dt className="flex items-center justify-center gap-1 text-[0.65rem] font-semibold text-tinta-suave uppercase">
        {icono}
        <span className="sr-only">{titulo}</span>
      </dt>
      <dd className={clsx("titulo-afiche text-xl", resaltar ? "text-verde" : "text-tinta")}>{valor}</dd>
      <p className="text-[0.62rem] text-tinta-suave" aria-hidden="true">
        {titulo}
      </p>
    </div>
  );
}
