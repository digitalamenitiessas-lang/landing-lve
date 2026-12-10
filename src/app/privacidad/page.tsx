import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

/**
 * Política de privacidad y eliminación de datos. Meta la pide (URL de privacidad y de
 * eliminación de datos) para pasar la app de Instagram a modo Live.
 */
export const metadata: Metadata = {
  title: "Privacidad y eliminación de datos",
  description: "Qué datos guarda La Vieja Escuela, para qué los usa y cómo pedir que los borremos.",
};

const CONTACTO = "[COMPLETAR: email de contacto]";

export default function Privacidad() {
  return (
    <div className="papel min-h-dvh">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 pt-5 pb-4">
        <Link href="/" className="inline-flex shrink-0 rounded-md" aria-label="La Vieja Escuela: ir al inicio">
          <Image src="/marca/logo-verde.png" alt="" width={607} height={416} className="h-12 w-auto" />
        </Link>
        <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-tinta-suave hover:text-tinta">
          <ArrowLeft className="size-4" aria-hidden="true" /> Volver
        </Link>
      </header>
      <main className="mx-auto max-w-2xl space-y-5 px-4 pb-16 text-sm leading-relaxed text-tinta">
        <h1 className="titulo-afiche text-3xl text-verde">Privacidad y eliminación de datos</h1>
        <p>
          La Vieja Escuela (Santa Fe 746 y 24 de Septiembre y Chacabuco, San Miguel de Tucumán) trata datos personales según la Ley 25.326. Esta página
          explica qué datos usamos y cómo pedir que los borremos.
        </p>
        <section className="space-y-2">
          <h2 className="text-lg font-bold">Qué datos usamos</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Pedidos y tienda web: nombre, teléfono, email, dirección de entrega y lo que compraste.</li>
            <li>
              Libreta de Abanderados: nombre, email, teléfono, foto, usuarios de Instagram y TikTok, consumos, publicaciones cargadas y la aceptación del
              reglamento.
            </li>
            <li>
              Club LVE: nombre, email, celular, plan, consumos y el estado de la suscripción. El cobro lo hace Mercado Pago: no guardamos datos de tarjetas.
            </li>
            <li>
              Instagram: cuando una cuenta menciona a @laviejaescuelatuc, Instagram nos avisa. Guardamos el usuario, el contenido de la mención (las historias, una
              copia) y los datos públicos del perfil de los abanderados (seguidores, seguidos y publicaciones).
            </li>
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-bold">Para qué</h2>
          <p>
            Para atender pedidos, administrar el programa de Abanderados, revisar las publicaciones comprometidas y medir sus resultados. No vendemos los datos
            ni los cedemos a terceros, salvo a los proveedores que alojan nuestros sistemas, con las mismas reservas.
          </p>
        </section>
        <section id="eliminar" className="scroll-mt-6 space-y-2">
          <h2 className="text-lg font-bold">Cómo pedir que borremos tus datos</h2>
          <p>
            Escribinos a {CONTACTO} desde el email que usaste (o mandanos un mensaje directo a @laviejaescuelatuc) con el asunto “Eliminar mis datos”. Los
            borramos dentro de los 10 días hábiles y te confirmamos por el mismo medio. Si desconectás nuestra app desde la configuración de Instagram o de
            Facebook, también dejamos de recibir tus datos.
          </p>
          <p>
            Podés pedir acceso o corrección de la misma forma. La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, atiende las
            denuncias y reclamos por incumplimiento de las normas sobre datos personales.
          </p>
        </section>
      </main>
    </div>
  );
}
