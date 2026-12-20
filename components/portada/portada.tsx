import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { iconoHerramienta } from "@/components/catalogo/iconos";
import { TITULAR } from "@/components/legal/pagina-legal";
import { BotonLink } from "@/components/ui/boton";
import { Logo } from "@/components/ui/logo";
import { automatizaciones, nombreArea, nombreHerramienta, ordenAreas, type Herramienta } from "@/lib/catalogo";
import { MARCA } from "@/lib/marca";
import { PlanillaViva } from "./planilla-viva";

/*
  Página de inicio pública (la ven quienes todavía no tienen cuenta; con
  sesión, el proxy lleva al panel). Todo sale del catálogo real, así lo que
  dice coincide con lo que hay. Sin testimonios ni números que no tengamos.
*/

const CREAR = "/ingresar?crear";
const cantidad = automatizaciones.length;

const porArea = ordenAreas.map((area) => ({
  area,
  lista: automatizaciones.filter((a) => a.area === area),
})).filter((g) => g.lista.length > 0);

const HERRAMIENTAS: Herramienta[] = ["sheets", "gmail", "drive", "calendar", "mercadopago", "mercadolibre", "whatsapp", "instagram", "messenger"];

const PASOS = [
  {
    titulo: "Elegí qué automatizar",
    texto: `Hay ${cantidad} automatizaciones listas, para ventas, cobros, facturas, turnos, stock y atención. Cada una te cuenta qué hace y qué necesita.`,
  },
  {
    titulo: "Conectá tu cuenta y probala",
    texto:
      "Conectás tu cuenta de Google (y la de Mercado Pago, si cobrás por ahí) una sola vez. Antes de activarla, la ves funcionar con datos de ejemplo.",
  },
  {
    titulo: "Activala y seguí con lo tuyo",
    texto:
      "Trabaja sola, a la hora que elegiste. En el Historial ves cada cosa que hizo y, si algo falla, te decimos qué revisar.",
  },
];

const CONTROL = [
  {
    titulo: "Permisos justos",
    texto: "Cada automatización pide solo los permisos que usa, y te dice para qué los necesita.",
  },
  {
    titulo: "La pausás cuando quieras",
    texto: "Con un botón deja de trabajar. Tu configuración queda guardada para cuando la reanudes.",
  },
  {
    titulo: "Te enterás de todo",
    texto: "Cada vez que hace algo queda en el Historial. Si tu cuenta de Google se desconecta, te avisamos para volver a conectarla.",
  },
];

const PREGUNTAS = [
  {
    pregunta: "¿Necesito saber programar?",
    respuesta:
      "No. Configurar una automatización es pegar el link de tu planilla, elegir un horario y escribir a qué mails querés que avise.",
  },
  {
    pregunta: "¿Tengo que cambiar mis planillas?",
    respuesta:
      "No hace falta. Cada automatización te muestra qué columnas lee y las busca por su título, así que el orden no importa. Si arrancás de cero, te damos una planilla modelo para descargar.",
  },
  {
    pregunta: "¿Puedo probarla antes de activarla?",
    respuesta:
      "Sí. Desde el catálogo la ves funcionar con datos de ejemplo, sin tocar tus cuentas. Y una vez activa, con «Probar ahora» la ejecutás en el momento con tu configuración.",
  },
  {
    pregunta: "¿Qué pasa si algo falla?",
    respuesta:
      "Te lo contamos en el Historial con palabras simples y qué revisar, por ejemplo «En la pestaña Ventas falta la columna Monto». Las que revisan cada pocos minutos lo vuelven a intentar solas.",
  },
  {
    pregunta: "¿Dónde quedan mis datos?",
    respuesta:
      "Lo que cargan las automatizaciones queda en tus planillas de Google, donde ya trabajás. Nosotros guardamos solo lo que hace falta para que funcionen, como el Historial. Los permisos que nos das se guardan cifrados, y podés desconectar tu cuenta cuando quieras desde Conexiones.",
  },
];

export function Portada() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Link href="/" aria-label="Página de inicio" className="rounded-control">
          <Logo />
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-1 sm:gap-2">
          <a href="#automatizaciones" className="hidden rounded-control px-3 py-2 text-sm font-semibold text-texto-2 hover:text-texto md:inline-block">
            Automatizaciones
          </a>
          <a href="#como-funciona" className="hidden rounded-control px-3 py-2 text-sm font-semibold text-texto-2 hover:text-texto md:inline-block">
            Cómo funciona
          </a>
          <Link href="/ingresar" className="rounded-control px-3 py-2 text-sm font-semibold text-texto hover:text-marca">
            Ingresar
          </Link>
          <span className="hidden sm:block">
            <BotonLink href={CREAR}>Crear cuenta</BotonLink>
          </span>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-12 lg:pb-28 lg:pt-16">
          <div className="max-w-xl">
            <h1 className="text-balance">
              <span className="block text-2xl font-semibold text-marca sm:text-3xl">{MARCA}</span>
              <span className="sr-only">: </span>
              <span className="mt-3 block text-[clamp(2.75rem,7vw,4.75rem)] font-semibold leading-[0.98] tracking-[-0.03em]">
                Tus planillas se completan solas.
              </span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-texto-2 sm:text-xl">
              {MARCA} es una plataforma web que automatiza tareas de tu pyme: las ventas que entran por Mercado Pago, las
              facturas que te llegan por mail y los turnos que reservan tus clientes se cargan solos en tus planillas de
              Google. Vos elegís qué automatizar, lo probás y lo activás.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <BotonLink href={CREAR} className="min-h-12 px-6 text-base">
                Crear mi cuenta
              </BotonLink>
              <BotonLink href="#automatizaciones" variante="secundario" className="min-h-12 px-6 text-base">
                Ver las {cantidad} automatizaciones
              </BotonLink>
            </div>
            <p className="mt-4 text-sm text-texto-2">Crear la cuenta es gratis y no hace falta saber programar.</p>
          </div>
          <PlanillaViva />
        </section>

        <section id="como-funciona" aria-labelledby="como-funciona-titulo" className="border-y border-borde bg-tarjeta">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 id="como-funciona-titulo" className="text-3xl font-semibold sm:text-4xl">
              Cómo funciona
            </h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
              {PASOS.map((paso, i) => (
                <li key={paso.titulo} className="space-y-3">
                  <span
                    aria-hidden
                    className="flex size-10 items-center justify-center rounded-full border-2 border-marca font-titulo text-lg font-semibold text-marca"
                  >
                    {i + 1}
                  </span>
                  <h3 className="text-xl font-semibold">{paso.titulo}</h3>
                  <p className="max-w-sm leading-relaxed text-texto-2">{paso.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="automatizaciones" aria-labelledby="automatizaciones-titulo" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-2xl">
            <h2 id="automatizaciones-titulo" className="text-3xl font-semibold sm:text-4xl">
              {cantidad} automatizaciones listas para usar
            </h2>
            <p className="mt-3 text-lg text-texto-2">Activás solo las que te sirven, y las pausás cuando quieras.</p>
          </div>
          <div className="mt-12 divide-y divide-borde border-y border-borde">
            {porArea.map(({ area, lista }) => (
              <div key={area} className="grid gap-4 py-8 md:grid-cols-[12rem_1fr] md:gap-10">
                <h3 className="text-xl font-semibold text-marca">{nombreArea[area]}</h3>
                <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
                  {lista.map((a) => (
                    <li key={a.slug}>
                      <p className="font-semibold">{a.titulo}</p>
                      <p className="mt-0.5 text-texto-2">{a.beneficio}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="herramientas-titulo" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:pb-24">
          <div className="grid gap-8 rounded-tarjeta bg-marca-suave p-6 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <h2 id="herramientas-titulo" className="text-3xl font-semibold">
                Funciona con lo que ya usás
              </h2>
              <p className="mt-3 text-lg text-texto-2">
                Conectás tus cuentas una vez y sirven para todas las automatizaciones. Tus datos siguen en tus planillas,
                donde ya los tenés.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2.5">
              {HERRAMIENTAS.map((h) => {
                const Icono = iconoHerramienta[h];
                return (
                  <li
                    key={h}
                    className="inline-flex items-center gap-2 rounded-full border border-marca-borde bg-tarjeta px-4 py-2.5 font-semibold"
                  >
                    <Icono aria-hidden className="size-4 text-marca" strokeWidth={2} />
                    {nombreHerramienta[h]}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section aria-labelledby="control-titulo" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:pb-24">
          <h2 id="control-titulo" className="text-3xl font-semibold sm:text-4xl">
            Vos decidís qué hace y cuándo
          </h2>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {CONTROL.map((c) => (
              <li key={c.titulo} className="border-t-2 border-marca pt-5">
                <h3 className="text-xl font-semibold">{c.titulo}</h3>
                <p className="mt-2 leading-relaxed text-texto-2">{c.texto}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="preguntas-titulo" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:pb-28">
          <div className="max-w-3xl">
            <h2 id="preguntas-titulo" className="text-3xl font-semibold sm:text-4xl">
              Preguntas frecuentes
            </h2>
            <div className="mt-8 divide-y divide-borde border-y border-borde">
              {PREGUNTAS.map((p) => (
                <details key={p.pregunta} className="group py-1">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-control py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                    {p.pregunta}
                    <ChevronDown
                      aria-hidden
                      className="size-5 shrink-0 text-texto-2 transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <p className="pb-5 leading-relaxed text-texto-2">{p.respuesta}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="google-titulo" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-3xl space-y-4 text-texto-2">
            <h2 id="google-titulo" className="text-3xl font-semibold text-texto">
              Qué hacemos con tu cuenta de Google
            </h2>
            <p className="leading-relaxed">
              {MARCA} es una plataforma web para que pymes activen automatizaciones sobre sus propias cuentas. Si conectás
              Google, cada automatización usa solo lo que necesita: lee y completa solo las planillas de Google Sheets que
              elegís con el selector de Google Drive (no ve las demás), manda desde tu Gmail los mails que configuraste, agenda en tu Google Calendar los turnos que
              reservan tus clientes y guarda en tu Drive los PDF de las facturas, en una carpeta que crea la app. No
              vendemos tus datos ni los usamos para publicidad. La inteligencia artificial que usan algunas
              automatizaciones (Gemini) solo lee y escribe texto: resume ventas, lee facturas y propone respuestas; no
              genera ni edita imágenes. Lo contamos en detalle en la{" "}
              <Link href="/privacidad" className="font-semibold text-marca underline">
                Política de privacidad
              </Link>
              .
            </p>
            <p lang="en" className="text-sm leading-relaxed">
              {MARCA} is a web platform that lets small businesses run automations on their own accounts. With Google
              connected, each automation uses only what it needs: it reads and updates the Google Sheets the user selects,
              sends the emails the user configured from their Gmail, books customer appointments in their Google
              Calendar and saves invoice PDFs to a Drive folder created by the app. Google user data is never sold or used
              for advertising. The AI used by some automations (Google Gemini) only reads and writes text, such as
              summarizing sales, extracting invoice data and drafting replies; it never generates or edits images, and
              the service may not be used to create or share non-consensual intimate imagery or any sexual content.
              See our{" "}
              <Link href="/privacidad" className="font-semibold text-marca underline">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link href="/terminos" className="font-semibold text-marca underline">
                Terms of Service
              </Link>
              .
            </p>
          </div>
        </section>

        <section aria-labelledby="final-titulo" className="bg-marca text-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:py-20">
            <div className="max-w-xl">
              <h2 id="final-titulo" className="text-3xl font-semibold sm:text-4xl">
                Empezá por la que más tiempo te saca
              </h2>
              <p className="mt-3 text-lg text-white/80">
                Elegís una, pegás el link de tu planilla y la dejás andando en un par de minutos.
              </p>
            </div>
            <Link
              href={CREAR}
              className="inline-flex min-h-12 items-center justify-center self-start rounded-control bg-white px-6 text-base font-semibold text-marca hover:bg-marca-suave focus-visible:outline-white lg:self-auto"
            >
              Crear mi cuenta
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-texto-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Logo className="text-texto" />
        {/* El nombre legal tiene que estar en la portada: lo exige Meta para verificar el negocio. */}
        <p>
          Automatizaciones para pymes, hechas en Argentina.
          <br />
          {MARCA} es un servicio de {TITULAR.nombre}.
        </p>
        <nav aria-label="Legales" className="flex gap-5">
          <Link href="/privacidad" className="font-semibold text-texto hover:text-marca">
            Privacidad
          </Link>
          <Link href="/terminos" className="font-semibold text-texto hover:text-marca">
            Términos
          </Link>
          <Link href="/ingresar" className="font-semibold text-texto hover:text-marca">
            Ingresar
          </Link>
        </nav>
      </footer>
    </div>
  );
}
