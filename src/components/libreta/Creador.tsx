"use client";

/**
 * Para el Abanderado (creador de contenido): qué gana, qué se le pide y un kit
 * para publicar rápido (mención, ubicación, hashtags e ideas de historias).
 */
import { useState } from "react";
import { Camera, Check, Copy, Lightbulb, MapPin, Utensils } from "lucide-react";
import type { DatosLibreta } from "./tipos";

const MENCION = "@laviejaescuelatuc";
const HASHTAGS = "#EgresadosLVE #LaViejaEscuela #Tucumán #Neobodegón";
const UBICACION = "La Vieja Escuela · San Miguel de Tucumán";

const IDEAS = [
  { titulo: "El primer bocado", texto: "Video corto del plato llegando a la mesa y el primer bocado. Sin hablar también funciona." },
  { titulo: "Antes y después", texto: "Foto del plato lleno y del plato vacío. Texto: “No quedó nada”." },
  { titulo: "Tu rincón", texto: "Mostrá tu mesa favorita del salón y contá por qué volvés." },
  { titulo: "Detrás de la barra", texto: "El café saliendo de la máquina, en cámara lenta." },
  { titulo: "Encuesta", texto: "Sticker de encuesta: “¿Milanesa o empanadas?”. Suma interacción y alcance." },
];

function Copiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setOk(true);
          setTimeout(() => setOk(false), 2000);
        } catch {
          /* sin portapapeles */
        }
      }}
      className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-white px-3 text-left text-sm ring-1 ring-tinta/15"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold tracking-wide text-tinta-suave uppercase">{etiqueta}</span>
        <span className="block truncate font-semibold text-tinta">{texto}</span>
      </span>
      {ok ? <Check className="size-4 shrink-0 text-verde" aria-hidden="true" /> : <Copy className="size-4 shrink-0 text-tinta-suave" aria-hidden="true" />}
      <span className="sr-only" aria-live="polite">
        {ok ? "Copiado" : ""}
      </span>
    </button>
  );
}

export function TuTrato({ datos }: { datos: DatosLibreta }) {
  return (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10" aria-labelledby="tu-trato">
      <h2 id="tu-trato" className="titulo-afiche text-xl text-verde">
        Tu trato como Abanderado
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-verde/10 p-4 ring-1 ring-verde/30">
          <p className="flex items-center gap-1.5 text-sm font-bold text-verde">
            <Utensils className="size-4" aria-hidden="true" /> Lo que te damos
          </p>
          <ul className="mt-2 space-y-1.5 text-sm text-tinta">
            <li>1 plato de la carta por semana</li>
            <li>Menú del día de lunes a viernes</li>
            <li>Venir acompañado con permiso del Director</li>
            <li>Vale en Santa Fe y en 24 de Septiembre</li>
          </ul>
        </div>
        <div className="rounded-2xl bg-sol/25 p-4 ring-1 ring-sol">
          <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
            <Camera className="size-4" aria-hidden="true" /> Lo que te pedimos
          </p>
          <ul className="mt-2 space-y-1.5 text-sm text-tinta">
            <li>Una historia por visita, en {datos.horas_contenido} h, con {MENCION}</li>
            <li>Un posteo o reel en tu feed por mes</li>
            <li>Tu cuenta de Instagram pública</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

export function KitCreador() {
  return (
    <details className="group rounded-3xl bg-tinta p-5 text-tiza">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2">
        <Lightbulb className="size-5 text-sol" aria-hidden="true" />
        <span className="titulo-afiche flex-1 text-xl text-sol">Tu kit de creador</span>
        <span className="text-xs text-tiza/70 group-open:hidden">Abrir</span>
      </summary>
      <div className="mt-3 space-y-3 text-tinta">
        <Copiar etiqueta="Mención (obligatoria)" texto={MENCION} />
        <Copiar etiqueta="Hashtags" texto={HASHTAGS} />
        <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-tinta/15">
          <MapPin className="size-4 shrink-0 text-rojo" aria-hidden="true" />
          <span>
            Sumá la ubicación <strong>{UBICACION}</strong>: te ve más gente de Tucumán.
          </span>
        </div>
        <p className="pt-1 text-xs font-semibold tracking-wide text-tiza/80 uppercase">Ideas que funcionan</p>
        <ul className="space-y-2">
          {IDEAS.map((i) => (
            <li key={i.titulo} className="rounded-xl bg-white/95 px-3 py-2 text-sm">
              <strong className="text-verde">{i.titulo}.</strong> {i.texto}
            </li>
          ))}
        </ul>
        <p className="text-xs text-tiza/80">
          Tip: las historias con mención se registran solas si tu Instagram está cargado en “Tus redes”. Si es privado, no las podemos ver.
        </p>
      </div>
    </details>
  );
}
