"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bot, CircleAlert, CircleCheck, Clock, ExternalLink, Frown, MessagesSquare, UserRound } from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { Boton, BotonLink, clasesBoton } from "@/components/ui/boton";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { Insignia } from "@/components/ui/insignia";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { EncabezadoPagina } from "@/components/ui/tarjeta";
import { acciones, activaDe, useEstado, type Conversacion, type EstadoApp } from "@/lib/datos";
import { cn } from "@/lib/cn";
import { fechaHora, haceCuanto } from "@/lib/formato";
import { armarConversaciones, duracionCorta, INTERES_ALTO, linkParaResponder, resumirBandeja } from "@/lib/mensajes/bandeja";
import { useAhora } from "@/lib/use-ahora";

const CANAL = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Facebook" } as const;
const CATEGORIA = {
  presupuesto: "Presupuesto",
  pedido: "Pedido",
  turno: "Turno",
  reclamo: "Reclamo",
  consulta: "Consulta",
  otra: "Otra",
} as const;

/** «Laura (+5491155550000)», «+5491155550000» o, en Instagram y Messenger (solo hay un id), «Cliente de Instagram». */
function quien(c: Pick<Conversacion, "canal" | "contacto" | "nombre">) {
  if (c.canal !== "whatsapp") return c.nombre || `Cliente de ${CANAL[c.canal]}`;
  return c.nombre ? `${c.nombre} (+${c.contacto})` : `+${c.contacto}`;
}

export function Bandeja() {
  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="Mensajes"
        descripcion="Las conversaciones de WhatsApp e Instagram que responde la IA: cuáles esperan a una persona y cuánto se tarda en responder."
      />
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

function Contenido() {
  const estado = useEstado();
  const ahora = useAhora();
  const params = useSearchParams();
  const ver = (["espera", "reclamos", "interesados"] as const).find((v) => v === params.get("ver")) ?? "todas";
  const [elegida, setElegida] = useState<string | null>(null);

  const usaMensajes = Boolean(
    activaDe(estado, "respuestas-ia-mensajes") || activaDe(estado, "respuestas-ia-instagram") || activaDe(estado, "respuestas-ia-messenger"),
  );
  if (ahora === null) return <Cargando />;
  if (estado.mensajes.length === 0) {
    return (
      <EstadoVacio
        icono={<MessagesSquare aria-hidden className="size-6" />}
        titulo="Todavía no hay mensajes"
        accion={
          usaMensajes ? undefined : (
            <BotonLink href="/automatizaciones/respuestas-ia-mensajes">Ver Respuestas con IA por WhatsApp</BotonLink>
          )
        }
      >
        {usaMensajes
          ? "Cuando un cliente te escriba por WhatsApp, Instagram o Facebook, vas a ver acá la conversación, lo que le respondió la IA y si hace falta que sigas vos."
          : "Acá vas a ver las conversaciones cuando actives las respuestas automáticas con IA por WhatsApp, Instagram o Facebook."}
      </EstadoVacio>
    );
  }

  const conversaciones = armarConversaciones(estado.mensajes, ahora);
  const resumen = resumirBandeja(estado.mensajes, ahora);
  const esReclamo = (c: Conversacion) => c.mensajes.some((m) => m.categoria === "reclamo" || m.insatisfecho === true);
  const filtradas = conversaciones.filter((c) =>
    ver === "espera" ? c.estado !== "al-dia" : ver === "reclamos" ? esReclamo(c) : ver === "interesados" ? (c.interes ?? 0) >= INTERES_ALTO : true,
  );
  const abierta = filtradas.find((c) => c.clave === elegida) ?? filtradas[0] ?? null;

  const pestanias = [
    { href: "/mensajes", texto: "Todas", cantidad: conversaciones.length, activa: ver === "todas" },
    { href: "/mensajes?ver=espera", texto: "Esperan a una persona", cantidad: resumen.esperando, activa: ver === "espera" },
    { href: "/mensajes?ver=reclamos", texto: "Reclamos y disconformes", cantidad: resumen.reclamos, activa: ver === "reclamos" },
    { href: "/mensajes?ver=interesados", texto: "Interesados en comprar", cantidad: resumen.interesados, activa: ver === "interesados" },
  ];

  return (
    <div className="space-y-6">
      <Indicadores resumen={resumen} ahora={ahora} />

      <nav aria-label="Qué conversaciones ver" className="sin-barra flex gap-1 overflow-x-auto border-b border-borde">
        {pestanias.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            replace
            scroll={false}
            aria-current={p.activa ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors",
              p.activa ? "border-marca text-marca" : "border-transparent text-texto-2 hover:text-texto",
            )}
          >
            {p.texto}
            <span className="rounded-full bg-fondo px-1.5 text-xs text-texto">{p.cantidad}</span>
          </Link>
        ))}
      </nav>

      {filtradas.length === 0 ? (
        <EstadoVacio icono={<CircleCheck aria-hidden className="size-6" />} titulo="Nada por acá">
          {ver === "espera"
            ? "Ninguna conversación espera a una persona."
            : ver === "interesados"
              ? "Nadie con muchas ganas de comprar en los últimos 30 días (según la IA)."
              : "No hubo reclamos ni clientes disconformes en los últimos 30 días."}
        </EstadoVacio>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <ul aria-label="Conversaciones" className="divide-y divide-borde self-start rounded-tarjeta border border-transparent bg-tarjeta">
            {filtradas.map((c) => (
              <li key={c.clave}>
                <button
                  type="button"
                  onClick={() => setElegida(c.clave)}
                  aria-current={abierta?.clave === c.clave ? "true" : undefined}
                  className={cn(
                    "flex w-full flex-col gap-1 p-4 text-left transition-colors hover:bg-fondo",
                    abierta?.clave === c.clave && "bg-marca-suave/60",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{quien(c)}</span>
                    <span className="shrink-0 text-xs text-texto-2">{haceCuanto(c.ultimaFecha, ahora)}</span>
                  </span>
                  <span className="line-clamp-2 text-sm text-texto-2">{c.mensajes[c.mensajes.length - 1].texto}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    <Insignia>{CANAL[c.canal]}</Insignia>
                    <EstadoInsignia c={c} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {abierta && <DetalleConversacion key={abierta.clave} c={abierta} ahora={ahora} estado={estado} />}
        </div>
      )}
    </div>
  );
}

function EstadoInsignia({ c }: { c: Conversacion }) {
  if (c.insatisfecho) return <Insignia tono="error" icono={<Frown aria-hidden className="size-3.5" />}>Disconforme</Insignia>;
  if (c.estado === "espera") return <Insignia tono="alerta">Espera a una persona</Insignia>;
  if (c.estado === "sin-respuesta") return <Insignia tono="error">Sin responder</Insignia>;
  if ((c.interes ?? 0) >= INTERES_ALTO) return <Insignia tono="marca">Interés alto</Insignia>;
  return c.categoria ? <Insignia>{CATEGORIA[c.categoria]}</Insignia> : null;
}

function Indicadores({ resumen, ahora }: { resumen: ReturnType<typeof resumirBandeja>; ahora: number }) {
  const tarjetas = [
    {
      etiqueta: "Esperan a una persona",
      valor: String(resumen.esperando),
      pie: resumen.masViejaDesde ? `La que más espera: ${haceCuanto(resumen.masViejaDesde, ahora)}` : "Ninguna está esperando",
      alerta: resumen.esperando > 0,
    },
    {
      etiqueta: "Respuesta de la IA",
      valor: resumen.demoraIA === null ? "—" : duracionCorta(resumen.demoraIA),
      pie: resumen.respuestasIA === 1 ? "1 respuesta en 30 días" : `${resumen.respuestasIA} respuestas en 30 días`,
      alerta: false,
    },
    {
      etiqueta: "Tu tiempo de respuesta",
      valor: resumen.demoraPersonas === null ? "—" : duracionCorta(resumen.demoraPersonas),
      pie:
        resumen.atendidas === 0
          ? "Se mide cuando marcás una conversación como atendida"
          : resumen.atendidas === 1
            ? "1 conversación atendida en 30 días"
            : `${resumen.atendidas} conversaciones atendidas en 30 días`,
      alerta: false,
    },
  ];
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {tarjetas.map((t) => (
        <li key={t.etiqueta} className="flex flex-col rounded-tarjeta border border-transparent bg-tarjeta p-5">
          <span className="text-sm font-semibold text-texto-2">{t.etiqueta}</span>
          <span className="mt-3 font-titulo text-3xl font-bold">{t.valor}</span>
          <span className={cn("mt-auto pt-3 text-sm", t.alerta ? "font-semibold text-alerta" : "text-texto-2")}>{t.pie}</span>
        </li>
      ))}
      <li className="text-xs text-texto-2 md:col-span-3">
        Son medianas de los últimos 30 días. «Tu tiempo de respuesta» va desde que la conversación empezó a esperar hasta que
        la marcaste como atendida.
      </li>
    </ul>
  );
}

function DetalleConversacion({ c, ahora, estado }: { c: Conversacion; ahora: number; estado: EstadoApp }) {
  const notificar = useNotificar();
  const [guardando, setGuardando] = useState(false);
  const link = linkParaResponder(c);
  const conectada = { whatsapp: estado.whatsapp, instagram: estado.instagram, messenger: estado.messenger }[c.canal].conectada;

  async function atendida() {
    setGuardando(true);
    const r = await acciones.marcarConversacionAtendida(c.canal, c.contacto);
    setGuardando(false);
    notificar(r.ok ? "Listo: la conversación quedó atendida." : r.error, r.ok ? "exito" : "error");
  }

  return (
    <section aria-label={`Conversación con ${quien(c)}`} className="rounded-tarjeta border border-transparent bg-tarjeta">
      <header className="space-y-3 border-b border-borde p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold">{quien(c)}</h2>
          <Insignia>{CANAL[c.canal]}</Insignia>
          {c.categoria && <Insignia>{CATEGORIA[c.categoria]}</Insignia>}
          {c.interes !== null && (
            <Insignia tono={c.interes >= INTERES_ALTO ? "marca" : "neutro"}>
              Ganas de comprar: {c.interes}/100
            </Insignia>
          )}
        </div>
        {c.estado !== "al-dia" && (
          <Mensaje
            tono={c.insatisfecho || c.estado === "sin-respuesta" ? "error" : "alerta"}
            titulo={
              c.estado === "sin-respuesta"
                ? "No le pudimos responder"
                : c.insatisfecho
                  ? "El cliente parece disconforme"
                  : "Espera a una persona"
            }
          >
            {c.esperaDesde && `Llegó ${haceCuanto(c.esperaDesde, ahora)}.`}
            {c.motivo && ` ${c.motivo.replace(/\.+$/, "")}.`}
            {c.estado === "sin-respuesta" && !conectada && ` Revisá la conexión de ${CANAL[c.canal]} en Conexiones.`}
          </Mensaje>
        )}
        <div className="flex flex-wrap gap-2">
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className={clasesBoton(c.estado === "al-dia" ? "secundario" : "primario")}>
              <ExternalLink aria-hidden className="size-4" />
              Responder por WhatsApp
            </a>
          ) : (
            <p className="self-center text-sm text-texto-2">
              {c.canal === "messenger"
                ? "Para responderle, entrá a los mensajes de tu página de Facebook (o a Meta Business Suite)."
                : "Para responderle, entrá a los mensajes de tu cuenta de Instagram."}
            </p>
          )}
          {c.estado !== "al-dia" && (
            <Boton variante="secundario" cargando={guardando} onClick={atendida} icono={<CircleCheck aria-hidden className="size-4" />}>
              Ya le respondí: marcar como atendida
            </Boton>
          )}
        </div>
      </header>

      <ol aria-label="Mensajes" className="max-h-[32rem] space-y-3 overflow-y-auto p-4 sm:p-5">
        {c.mensajes.map((m) => {
          const nuestro = m.direccion === "saliente";
          return (
            <li key={m.id} className={cn("flex", nuestro ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-tarjeta px-3.5 py-2.5 text-sm",
                  nuestro ? "bg-marca-suave text-texto" : "border border-borde bg-fondo text-texto",
                )}
              >
                <p className="flex items-center gap-1.5 text-xs font-semibold text-texto-2">
                  {nuestro ? <Bot aria-hidden className="size-3.5" /> : <UserRound aria-hidden className="size-3.5" />}
                  {nuestro ? "Respuesta automática" : "Cliente"}
                  <span className="font-normal">· {fechaHora(m.fecha)}</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words">{m.texto}</p>
                {nuestro && m.noEntregado && (
                  <p className="mt-1.5 flex items-start gap-1 text-xs font-medium text-error">
                    <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
                    <span>No le llegó al cliente. {m.noEntregado}</span>
                  </p>
                )}
                {!nuestro && (m.insatisfecho || m.derivar || m.atendidoEl) && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-texto-2">
                    {m.atendidoEl ? (
                      <>
                        <CircleCheck aria-hidden className="size-3.5 text-exito" />
                        Atendido {haceCuanto(m.atendidoEl, ahora)}
                      </>
                    ) : (
                      <>
                        <Clock aria-hidden className="size-3.5" />
                        {m.insatisfecho ? "Disconforme: necesita una persona" : "Necesita una persona"}
                      </>
                    )}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
