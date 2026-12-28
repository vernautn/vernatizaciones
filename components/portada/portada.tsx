import Link from "next/link";
import { TITULAR } from "@/components/legal/pagina-legal";
import { BotonLink } from "@/components/ui/boton";
import { Logo } from "@/components/ui/logo";
import {
  automatizaciones,
  estaDeshabilitada,
  habilitadas,
  META_HABILITADO,
  nombreArea,
  nombreHerramienta,
  ordenAreas,
  type Area,
  type Herramienta,
} from "@/lib/catalogo";
import { cn } from "@/lib/cn";
import { MARCA } from "@/lib/marca";
import { PlanillaViva } from "./planilla-viva";

/*
  Página de inicio pública (la ven quienes todavía no tienen cuenta; con
  sesión, el proxy lleva al panel). Todo sale del catálogo real, así lo que
  dice coincide con lo que hay. Sin testimonios ni números que no tengamos.
*/

const CREAR = "/ingresar?crear";
// Solo las que se pueden activar; las de Meta aparecen en el catálogo completo como «No disponible».
const cantidad = habilitadas.length;

const porArea = ordenAreas.map((area) => ({
  area,
  lista: automatizaciones.filter((a) => a.area === area),
})).filter((g) => g.lista.length > 0);

const HERRAMIENTAS: Herramienta[] = [
  "sheets",
  "gmail",
  "drive",
  "calendar",
  "mercadopago",
  "mercadolibre",
  ...(META_HABILITADO ? (["whatsapp", "instagram", "messenger"] as const) : []),
];

/** Las áreas destacadas: qué automatizaciones muestra cada una y su color. */
const DESTACADAS: { area: Area; slugs: string[]; grande?: boolean; clase: string }[] = [
  {
    area: "ventas",
    slugs: ["presupuestos", "seguimiento-clientes", "recompra", "links-pago", "referidos"],
    grande: true,
    clase: "bg-marca-suave",
  },
  {
    area: "finanzas",
    slugs: ["pago-mercadopago-venta", "recordatorio-cobros", "conciliacion-mercadopago", "aviso-venta-grande", "devoluciones-mercadopago"],
    grande: true,
    clase: "bg-tinta text-white",
  },
  { area: "atencion", slugs: ["reserva-turnos", "recordatorio-turnos", "reclamos"], clase: "bg-fondo" },
  { area: "stock", slugs: ["alerta-stock-bajo", "pedidos", "ordenes-compra"], clase: "bg-fondo" },
  { area: "marketing", slugs: ["campanias", "contenido-redes", "programa-puntos"], clase: "bg-fondo" },
];

const ARMADO = [
  {
    titulo: "Conectás tu cuenta una vez",
    texto: "Google, Mercado Pago o la que haga falta. Sirve para todas, y cada automatización pide solo los permisos que usa.",
  },
  {
    titulo: "La ves con datos de ejemplo",
    texto: "Antes de activarla, sin tocar tus cuentas ni tus planillas.",
  },
  {
    titulo: "La pausás cuando quieras",
    texto: "Con un botón. Tu configuración queda guardada para cuando la reanudes.",
  },
  {
    titulo: "Te enterás de todo",
    texto: "Cada cosa que hace queda en el Historial y, si algo falla, te decimos qué revisar.",
  },
];

const ATENCION = [
  {
    titulo: "Si no sabe, no inventa",
    texto: "Te manda la conversación por mail para que sigas vos.",
  },
  {
    titulo: "Todo en una bandeja",
    texto: "Los mensajes de WhatsApp, Instagram y Facebook, con los que esperan a una persona marcados.",
  },
  {
    titulo: "Los reclamos quedan anotados",
    texto: "Si activás «Reclamos de clientes», pasan a tu planilla con número y estado.",
  },
];

const PREGUNTAS = [
  {
    titulo: "¿Necesito saber programar?",
    texto:
      "No. Configurar una automatización es pegar el link de tu planilla, elegir un horario y escribir a qué mails querés que avise.",
  },
  {
    titulo: "¿Tengo que cambiar mis planillas?",
    texto:
      "No hace falta. Cada automatización te muestra qué columnas lee y las busca por su título, así que el orden no importa. Si arrancás de cero, te damos una planilla modelo para descargar.",
  },
  {
    titulo: "¿Puedo probarla antes de activarla?",
    texto:
      "Sí. Desde el catálogo la ves funcionar con datos de ejemplo, sin tocar tus cuentas. Y una vez activa, con «Probar ahora» la ejecutás en el momento con tu configuración.",
  },
  {
    titulo: "¿Qué pasa si algo falla?",
    texto:
      "Te lo contamos en el Historial con palabras simples y qué revisar, por ejemplo «En la pestaña Ventas falta la columna Monto». Las que revisan cada pocos minutos lo vuelven a intentar solas.",
  },
  {
    titulo: "¿Dónde quedan mis datos?",
    texto:
      "Lo que cargan las automatizaciones queda en tus planillas de Google, donde ya trabajás. Nosotros guardamos solo lo que hace falta para que funcionen, como el Historial. Los permisos que nos das se guardan cifrados, y podés desconectar tu cuenta cuando quieras desde Conexiones.",
  },
];

function Desplegables({ items, className }: { items: { titulo: string; texto: string }[]; className?: string }) {
  return (
    <div className={cn("divide-y divide-borde border-y border-borde", className)}>
      {items.map((p, i) => (
        <details key={p.titulo} className="desplegable group" open={i === 0}>
          <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 rounded-control py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
            {p.titulo}
            {/* «+» que se vuelve «−»: la rayita vertical gira hasta acostarse y se desvanece. */}
            <span aria-hidden className="relative size-5 shrink-0">
              <span className="absolute inset-x-[3px] top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-current" />
              <span className="absolute inset-y-[3px] left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-current transition-[rotate,opacity] duration-300 ease-out group-open:rotate-90 group-open:opacity-0" />
            </span>
          </summary>
          <p className="max-w-[65ch] pb-5 pr-8 text-texto-2">{p.texto}</p>
        </details>
      ))}
    </div>
  );
}

const PASOS = [
  ["Cuando", "Entra un pago por Mercado Pago"],
  ["Entonces", "Se anota la venta en tu planilla"],
  ["Y después", "Tu cliente recibe el comprobante"],
];

export function Portada() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-tarjeta">
      <div className="bg-[linear-gradient(180deg,#dcefe4_0,#f1f7f3_22rem,#fff_42rem)]">
        <header className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 py-4">
          <Link href="/" aria-label="Página de inicio" className="rounded-control">
            <Logo />
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1 text-[15px] font-medium lg:gap-3">
            <a href="#automatizaciones" className="hidden rounded-control px-3 py-2.5 hover:text-marca md:inline-block">
              Automatizaciones
            </a>
            <a href="#como-funciona" className="hidden rounded-control px-3 py-2.5 hover:text-marca md:inline-block">
              Cómo funciona
            </a>
            <a href="#preguntas" className="hidden rounded-control px-3 py-2.5 hover:text-marca lg:inline-block">
              Preguntas
            </a>
            <Link href="/ingresar" className="rounded-control px-3 py-2.5 hover:text-marca">
              Ingresar
            </Link>
            <span className="hidden sm:block">
              <BotonLink href={CREAR}>Crear cuenta</BotonLink>
            </span>
          </nav>
        </header>

        <main>
          <section className="mx-auto max-w-[1200px] px-5 pt-10 text-center sm:pt-16 lg:pt-20">
            <h1 className="mx-auto max-w-[52rem]">
              <span className="block text-2xl font-bold text-marca sm:text-3xl">{MARCA}</span>
              <span className="sr-only">: </span>
              <span className="mt-3 block text-[clamp(2.375rem,4.8vw,3.75rem)] font-bold leading-[1.2]">
                Tus planillas se completan solas
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-[40rem] text-lg text-texto-2">
              Es una plataforma web que automatiza tareas de tu pyme: las ventas que entran por Mercado Pago, las
              facturas que te llegan por mail y los turnos que reservan tus clientes se cargan solos en tus planillas de
              Google. Vos elegís qué automatizar, lo probás y lo activás.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <BotonLink href={CREAR} className="min-h-[52px] px-6 text-[17px]">
                Crear mi cuenta
              </BotonLink>
              <BotonLink href="#automatizaciones" variante="secundario" className="min-h-[52px] px-6 text-[17px]">
                Ver las {cantidad} automatizaciones
              </BotonLink>
            </div>
            <p className="mt-4 text-texto-2">Crear la cuenta es gratis y no hace falta saber programar.</p>
            <PlanillaViva className="mt-10 lg:mt-14" />
          </section>

          <section aria-labelledby="herramientas-titulo" className="mx-auto max-w-[1200px] px-5 pb-16 pt-14 text-center lg:pb-24">
            <h2 id="herramientas-titulo" className="text-base font-normal tracking-normal text-texto-2">
              Funciona con las cuentas que ya usás
            </h2>
            <ul className="aparece-escalonado mt-5 flex flex-wrap justify-center gap-x-7 gap-y-3 text-[17px] font-semibold">
              {HERRAMIENTAS.map((h) => (
                <li key={h}>{nombreHerramienta[h]}</li>
              ))}
            </ul>
          </section>

          <section id="como-funciona" aria-labelledby="como-funciona-titulo" className="scroll-mt-4 bg-fondo py-16 lg:py-28">
            <div className="mx-auto max-w-[1200px] px-5">
              <h2 id="como-funciona-titulo" className="aparece text-center text-[clamp(1.75rem,3vw,2.375rem)] font-bold leading-tight">
                Elegís una, la probás y sigue sola
              </h2>

              <div className="mt-12 grid items-center gap-10 lg:mt-16 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-16">
                <div className="aparece">
                  <h3 className="text-[26px] font-bold leading-snug">Se arma sin programar</h3>
                  <p className="mt-3 text-texto-2">Pegás el link de tu planilla, elegís un horario y decís a qué mail avisarte.</p>
                  <Desplegables items={ARMADO} className="mt-5" />
                </div>
                <div className="cielo aparece-escala flex justify-center rounded-3xl px-6 py-10 sm:p-16">
                  <ol className="aparece-escalonado flex w-full max-w-[25rem] flex-col gap-6">
                    {PASOS.map(([cuando, que], i) => (
                      <li key={que} className="relative rounded-2xl bg-tarjeta px-5 py-4">
                        <p className="text-[15px] text-texto-2">{cuando}</p>
                        <p className="text-lg font-semibold">{que}</p>
                        {i < PASOS.length - 1 && <span aria-hidden className="absolute -bottom-6 left-8 h-6 w-0.5 bg-tinta" />}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {META_HABILITADO && (
              <div className="mt-16 grid items-center gap-10 lg:mt-24 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
                <div
                  role="img"
                  aria-label="Ejemplo: un cliente pregunta por los envíos y el asistente automático le responde. Cuando pide hablar por una compra grande, la conversación pasa a una persona."
                  className="aparece-escala order-2 flex justify-center rounded-3xl bg-tinta px-5 py-10 sm:p-16 lg:order-1"
                >
                  <div aria-hidden className="aparece-escalonado flex w-full max-w-[26rem] flex-col gap-3 text-texto">
                    <p className="max-w-[84%] self-end rounded-[18px] rounded-br bg-marca-suave px-4 py-3">Hola, ¿hacen envíos a Neuquén?</p>
                    <p className="max-w-[90%] self-start rounded-[18px] rounded-bl bg-tarjeta px-4 py-3">
                      ¡Hola! Soy el asistente automático. Sí, enviamos a todo el país por correo. ¿Qué producto te interesa?
                    </p>
                    <p className="max-w-[84%] self-end rounded-[18px] rounded-br bg-marca-suave px-4 py-3">
                      Quiero hablar con alguien por una compra grande
                    </p>
                    <p className="max-w-[90%] self-start rounded-[18px] bg-marca px-4 py-3 font-semibold text-white">
                      Le pasamos la conversación a una persona del equipo
                    </p>
                  </div>
                </div>
                <div className="aparece order-1 lg:order-2">
                  <h3 className="text-[26px] font-bold leading-snug">Responde a toda hora, y te llama cuando hace falta</h3>
                  <p className="mt-3 text-texto-2">La IA contesta solo con la información que le diste de tu negocio.</p>
                  <Desplegables items={ATENCION} className="mt-5" />
                </div>
              </div>
              )}
            </div>
          </section>

          <section id="automatizaciones" aria-labelledby="automatizaciones-titulo" className="mx-auto max-w-[1200px] scroll-mt-4 px-5 py-16 lg:py-28">
            <h2 id="automatizaciones-titulo" className="aparece max-w-[26rem] text-[clamp(1.75rem,3vw,2.375rem)] font-bold leading-tight sm:max-w-[34rem]">
              {cantidad} automatizaciones, para cada parte del negocio
            </h2>
            <p className="mt-4 text-lg text-texto-2">Activás solo las que te sirven.</p>
            <ul className="aparece-escalonado mt-10 grid gap-4 md:grid-cols-6">
              {DESTACADAS.map(({ area, slugs, grande, clase }) => {
                const lista = automatizaciones.filter((a) => slugs.includes(a.slug));
                return (
                  <li key={area} className={cn("rounded-3xl p-6 lg:p-8", grande ? "md:col-span-3" : "md:col-span-2", clase)}>
                    <h3 className={cn("font-bold", grande ? "text-2xl" : "text-xl")}>{nombreArea[area]}</h3>
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {lista.map((a) => (
                        <li key={a.slug} className="rounded-xl bg-tarjeta px-3.5 py-2 text-[15px] font-medium leading-snug text-texto">
                          {a.titulo}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>

            <details className="group mt-6">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control font-semibold text-marca underline underline-offset-4 [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Ver el catálogo completo</span>
                <span className="hidden group-open:inline">Ocultar el catálogo</span>
              </summary>
              <div className="mt-4 divide-y divide-borde border-y border-borde">
                {porArea.map(({ area, lista }) => (
                  <div key={area} className="grid gap-4 py-8 md:grid-cols-[14rem_1fr] md:gap-10">
                    <h3 className="text-xl font-bold">{nombreArea[area]}</h3>
                    <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
                      {lista.map((a) => (
                        <li key={a.slug}>
                          <p className="font-semibold">
                            {a.titulo}
                            {estaDeshabilitada(a) && <span className="font-normal text-texto-2"> · No disponible</span>}
                          </p>
                          <p className="mt-0.5 text-texto-2">{a.beneficio}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          </section>

          <section id="preguntas" aria-labelledby="preguntas-titulo" className="scroll-mt-4 border-t border-borde py-16 lg:py-24">
            <div className="mx-auto grid max-w-[1200px] gap-8 px-5 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-20">
              <h2 id="preguntas-titulo" className="aparece text-[clamp(1.75rem,2.8vw,2.125rem)] font-bold leading-tight">
                Lo que suelen preguntar
              </h2>
              <div className="aparece">
                <Desplegables items={PREGUNTAS} />
              </div>
            </div>
          </section>

          <section aria-labelledby="google-titulo" className="border-t border-borde py-16 lg:py-24">
            <div className="mx-auto grid max-w-[1200px] gap-8 px-5 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-20">
              <h2 id="google-titulo" className="aparece text-[clamp(1.75rem,2.8vw,2.125rem)] font-bold leading-tight">
                Qué hacemos con tu cuenta de Google
              </h2>
              <div className="aparece max-w-3xl space-y-4 text-texto-2">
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
            </div>
          </section>

          <section
            aria-labelledby="final-titulo"
            className="cierre relative overflow-hidden bg-tinta px-5 pb-44 pt-20 text-center text-white lg:pb-52 lg:pt-28"
          >
            <h2 id="final-titulo" className="aparece mx-auto max-w-[54rem] text-[clamp(2rem,4vw,3rem)] font-bold leading-tight">
              Empezá por la que más tiempo te saca
            </h2>
            <BotonLink href={CREAR} className="mt-8 min-h-[52px] px-6 text-[17px] focus-visible:outline-white">
              Crear mi cuenta
            </BotonLink>
            <span
              aria-hidden
              className="luz-final absolute left-1/2 top-[calc(100%-7rem)] aspect-square w-[clamp(16rem,34vw,26rem)] -translate-x-1/2 rounded-full bg-white/10"
            />
          </section>
        </main>
      </div>

      <footer className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-8 text-texto-2 sm:flex-row sm:items-center sm:justify-between">
        {/* El nombre legal tiene que estar en la portada: lo exige Meta para verificar el negocio. */}
        <p>
          Automatizaciones para pymes, hechas en Argentina.
          <br />
          {MARCA} es un servicio de {TITULAR.nombre}.
        </p>
        <nav aria-label="Legales" className="flex gap-6 font-semibold text-texto">
          <Link href="/privacidad" className="inline-flex min-h-11 items-center hover:text-marca">
            Privacidad
          </Link>
          <Link href="/terminos" className="inline-flex min-h-11 items-center hover:text-marca">
            Términos
          </Link>
          <Link href="/ingresar" className="inline-flex min-h-11 items-center hover:text-marca">
            Ingresar
          </Link>
        </nav>
      </footer>
    </div>
  );
}
