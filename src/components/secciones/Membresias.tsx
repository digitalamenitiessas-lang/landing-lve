import { ArrowRight, Coffee } from "lucide-react";

/** Club LVE: invita a sumarse gratis (un café por mes) y lleva a los planes. */
export default function Membresias() {
  return (
    <section aria-labelledby="membresias-titulo" className="papel border-y-2 border-tinta/10">
      <div className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 id="membresias-titulo" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="titulo-afiche text-3xl text-verde">Club LVE</span>
            <span className="a-mano text-2xl text-tinta-suave">sumate gratis y tenés un café por mes</span>
          </h2>
          <p className="mt-1 text-sm text-tinta-suave">Con los planes pagos: un café gratis todos los días, descuentos y eventos.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <a href="/club" className="boton boton-rojo">
            <Coffee className="size-5" aria-hidden /> Ver planes
          </a>
          <a href="/libreta" className="boton boton-verde">
            Mi libreta
            <ArrowRight className="size-5" aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
