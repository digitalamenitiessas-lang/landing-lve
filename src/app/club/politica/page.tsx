import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

/**
 * Política de contratación y baja de las suscripciones del Club LVE.
 * Ley 24.240 (arts. 10 ter y 34), Res. SCI 316/2018 (botón de baja) y Res. 424/2020
 * (botón de arrepentimiento), Ley 25.326 (datos personales).
 */
export const metadata: Metadata = {
  title: "Contratación y baja de suscripciones · Club LVE",
  description: "Cómo se contrata, se cobra, se cambia y se da de baja un plan del Club LVE. Botón de baja y de arrepentimiento.",
};

const TITULAR = "[COMPLETAR: razón social y CUIT]";
const CONTACTO = "[COMPLETAR: email de contacto]";
const VIGENCIA = "10 de diciembre de 2026";

function S({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold text-tinta">{t}</h2>
      {children}
    </section>
  );
}

export default function Politica() {
  return (
    <div className="papel min-h-dvh">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 pt-5 pb-4">
        <Link href="/club" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-tinta-suave hover:text-tinta">
          <ArrowLeft className="size-4" aria-hidden="true" /> Club LVE
        </Link>
      </header>
      <main id="contenido" className="mx-auto max-w-2xl space-y-6 px-4 pb-16 text-sm leading-relaxed text-tinta">
        <div>
          <h1 className="titulo-afiche text-3xl text-verde">Contratación y baja de suscripciones</h1>
          <p className="mt-1 text-tinta-suave">Vigente desde el {VIGENCIA}.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/libreta?baja=1#tu-plan" className="rounded-2xl bg-rojo px-4 py-4 text-center text-base font-bold text-white">
            Botón de baja
            <span className="mt-1 block text-xs font-normal text-white/90">Dejá de pagar tu plan en un minuto.</span>
          </Link>
          <Link href="/libreta?baja=1#tu-plan" className="rounded-2xl bg-tinta px-4 py-4 text-center text-base font-bold text-tiza">
            Botón de arrepentimiento
            <span className="mt-1 block text-xs font-normal text-tiza/85">Dentro de los 10 días: te devolvemos todo.</span>
          </Link>
        </div>

        <S t="1. Quién presta el servicio">
          <p>
            El Club LVE es el programa de beneficios de La Vieja Escuela (Santa Fe 746 y 24 de Septiembre y Chacabuco, San Miguel de Tucumán), de {TITULAR}.
            Consultas y reclamos: {CONTACTO}, o en la caja de cualquiera de los locales.
          </p>
        </S>

        <S t="2. Planes">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Recreo (Gratis):</strong> sin costo y sin vencimiento.
            </li>
            <li>
              <strong>Cuadro de Honor (Premium)</strong> y <strong>Medalla de Oro (Gold):</strong> suscripciones mensuales pagas. El precio final, con
              impuestos incluidos, y los beneficios de cada plan se muestran en <Link href="/club#planes" className="font-semibold underline">la página del Club</Link> antes de contratar.
            </li>
          </ul>
        </S>

        <S t="3. Cómo se contrata">
          <ol className="list-decimal space-y-1 pl-5">
            <li>Te sumás gratis al Club con tu nombre, email, celular y DNI, y aceptás estos términos. La cuenta queda asociada a tu DNI: una cuenta por persona.</li>
            <li>Desde tu libreta elegís el plan pago. Te llevamos a Mercado Pago, donde cargás la tarjeta y autorizás el débito mensual.</li>
            <li>Cuando Mercado Pago confirma el primer cobro, el plan se activa y te llega un aviso. Ese día es tu fecha de contratación.</li>
          </ol>
          <p>No guardamos los datos de tu tarjeta: los maneja Mercado Pago.</p>
        </S>

        <S t="4. Cobro y renovación">
          <ul className="list-disc space-y-1 pl-5">
            <li>Se cobra por adelantado, una vez por mes, el mismo día en que contrataste. La suscripción se renueva sola hasta que la des de baja.</li>
            <li>Si un cobro es rechazado, Mercado Pago lo reintenta. Mantenés el plan 5 días más; si no se logra cobrar, pasás al plan Gratis sin cargo alguno.</li>
            <li>El café diario se renueva cada mañana. Los cupos mensuales (café del mes, 1/4 de café) se renuevan cada mes el mismo día en que te sumaste al Club (si ese día no existe en el mes, el último día del mes) y no se acumulan ni se cambian por dinero.</li>
            <li>El regalo por permanencia (por ejemplo, la prensa francesa del plan Gold) se entrega desde el cobro indicado en el plan y una sola vez por persona.</li>
          </ul>
        </S>

        <S t="5. Cambios de precio o de beneficios">
          <p>
            Te avisamos por email y en la libreta con al menos 30 días de anticipación. Si no estás de acuerdo, podés dar de baja sin costo antes de que
            el cambio se aplique. Una mejora de beneficios puede aplicarse en el momento.
          </p>
        </S>

        <S t="6. Cambio de plan">
          <p>
            Podés pasar de Premium a Gold o al revés desde la libreta. El plan nuevo empieza con su propio cobro mensual y el anterior se da de baja sin
            cargo. Los beneficios ya usados en el mes no se devuelven.
          </p>
        </S>

        <S t="7. Baja (botón de baja)">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Podés dar de baja tu plan en cualquier momento, sin dar explicaciones y sin costo, desde <strong>Mi libreta → Tu plan → Dar de baja</strong>, con el
              botón de baja de esta página o pidiéndolo en la caja.
            </li>
            <li>La baja es inmediata: no se te vuelve a cobrar. Te mandamos por email un <strong>número de gestión</strong> como constancia.</li>
            <li>Seguís con los beneficios hasta el final del mes que ya pagaste. Ese mes no se reintegra. Después pasás al plan Gratis.</li>
            <li>También podés cancelar el débito desde tu cuenta de Mercado Pago; tiene el mismo efecto.</li>
          </ul>
        </S>

        <S t="8. Arrepentimiento (10 días)">
          <p>
            Por ser una contratación a distancia, tenés 10 días corridos desde la contratación para arrepentirte, sin dar motivos y sin costo (art. 34 de
            la Ley 24.240). Usá el botón de arrepentimiento o el de baja dentro de ese plazo: el plan termina ese mismo día y te devolvemos el total
            cobrado en el mismo medio de pago, dentro de los 10 días hábiles. Este derecho aplica a la primera contratación de cada persona.
          </p>
        </S>

        <S t="9. Uso del Club">
          <ul className="list-disc space-y-1 pl-5">
            <li>El plan es personal y está asociado a tu DNI: los beneficios se usan mostrando tu QR y no se transfieren.</li>
            <li>El café gratis es uno por persona, para tomar en el salón (no para llevar ni por delivery), y no se acumula de un día para el otro ni de un mes para el otro.</li>
            <li>Vale por los cafés clásicos que indica cada plan, en su tamaño y receta estándar. Otras bebidas, los agregados y las leches especiales se pagan aparte, con el descuento del plan si corresponde.</li>
            <li>Los lugares de socios fundadores son limitados. Cuando se completan, el plan deja de ofrecerse hasta que se abran nuevos lugares.</li>
            <li>
              El uso indebido (cuentas duplicadas, prestar el QR, reventa) puede llevar a la baja del Club. Si eso pasa con un plan pago, se deja de cobrar
              y se reintegra la parte del mes no usada.
            </li>
            <li>Los cursos y eventos tienen cupo. Si te anotás y no podés ir, liberá tu lugar desde la libreta.</li>
          </ul>
        </S>

        <S t="10. Tus datos">
          <p>
            Usamos tu nombre, email, teléfono, cumpleaños y consumos solo para el Club, según la Ley 25.326. Más información en la{" "}
            <Link href="/privacidad" className="font-semibold underline">
              política de privacidad
            </Link>
            .
          </p>
        </S>

        <S t="11. Reclamos">
          <p>
            Si algo no salió bien, escribinos a {CONTACTO}. También podés acudir a la Dirección de Comercio Interior de Tucumán o a{" "}
            <a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" className="font-semibold underline" target="_blank" rel="noreferrer">
              Defensa del Consumidor (Ventanilla Federal)
            </a>
            .
          </p>
        </S>
      </main>
    </div>
  );
}
