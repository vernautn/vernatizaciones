"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CircleCheck,
  FolderOpen,
  Mail,
  MessageCircle,
  Camera,
  Plug,
  Sheet,
  Unplug,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Boton, BotonLink } from "@/components/ui/boton";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { Insignia } from "@/components/ui/insignia";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { EncabezadoPagina, Seccion, Tarjeta } from "@/components/ui/tarjeta";
import { obtenerAutomatizacion, tituloDe } from "@/lib/catalogo";
import { acciones, capacidades, useEstado } from "@/lib/datos";
import { faltanParaAutomatizacion } from "@/lib/google/permisos";
import { BotonDarPermisos, listaPermisos } from "./dar-permisos";
import { fechaLarga } from "@/lib/formato";

// Tiene que coincidir con lo que se le pide a Google (lib/google/permisos.ts).
const FACTURAS = "«Facturas recibidas a planilla»";
const permisos: { Icono: LucideIcon; nombre: string; uso: string }[] = [
  {
    Icono: Sheet,
    nombre: "Google Sheets",
    uso: `Ver las planillas que configures en cada automatización. Si activás ${FACTURAS}, también cargar filas en tu planilla de gastos.`,
  },
  {
    Icono: Mail,
    nombre: "Gmail",
    uso: `Enviar mails en tu nombre, como el resumen diario. Solo si activás ${FACTURAS}, también leer tus mails para encontrar las facturas.`,
  },
  {
    Icono: FolderOpen,
    nombre: "Google Drive",
    uso: `Solo si activás ${FACTURAS}: guardar los PDF en una carpeta «Facturas recibidas» que creamos en tu Drive. No ve el resto de tus archivos.`,
  },
];

const futuras: { Icono: LucideIcon; nombre: string; uso: string }[] = [
  { Icono: MessageCircle, nombre: "WhatsApp", uso: "Responder consultas automáticamente." },
  { Icono: Camera, nombre: "Instagram", uso: "Responder mensajes directos." },
  { Icono: Wallet, nombre: "Mercado Pago", uso: "Registrar cada pago como venta." },
];

export function Conexiones() {
  const estado = useEstado();
  const notificar = useNotificar();
  const [conectando, setConectando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [desconectando, setDesconectando] = useState(false);
  const { google } = estado;

  // Si se vuelve con «Atrás» desde Google, el navegador puede restaurar la
  // página tal cual quedó, con el botón en «Conectando…».
  useEffect(() => {
    const alVolver = (e: PageTransitionEvent) => {
      if (e.persisted) setConectando(false);
    };
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);

  const dependientes = estado.activas.filter(
    (a) => a.estado === "activa" && obtenerAutomatizacion(a.tipo)?.requiereGoogle,
  );

  async function conectar() {
    setConectando(true);
    if (capacidades.googleReal && !estado.modoDemo) {
      // Ida y vuelta por la pantalla de permisos de Google (ver app/api/google).
      // Es un route handler que redirige afuera: hace falta navegación completa.
      const para = new URLSearchParams(window.location.search).get("para");
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/api/google/conectar${para ? `?para=${encodeURIComponent(para)}` : ""}`);
      return;
    }
    const r = await acciones.conectarGoogle();
    setConectando(false);
    if (r.ok) notificar("Listo, tu cuenta de Google quedó conectada.");
    else notificar(r.error, "error");
  }

  async function desconectar() {
    setDesconectando(true);
    const r = await acciones.desconectarGoogle();
    setDesconectando(false);
    setConfirmando(false);
    if (r.ok) notificar("Desconectamos tu cuenta de Google.");
    else notificar(r.error, "error");
  }

  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="Conexiones"
        descripcion="Las cuentas que usan tus automatizaciones. Las conectás una sola vez y sirven para todas."
      />

      <Suspense fallback={null}>
        <ResultadoGoogle />
        <AvisoPara conectada={google.conectada} permisos={google.permisos} demo={estado.modoDemo} />
      </Suspense>

      <Tarjeta className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca">
            <Plug className="size-6" strokeWidth={1.75} />
          </span>
          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">Cuenta de Google</h2>
              {google.conectada ? (
                <Insignia tono="marca" icono={<CircleCheck aria-hidden className="size-3.5" />}>
                  Conectada
                </Insignia>
              ) : (
                <Insignia tono="neutro">Sin conectar</Insignia>
              )}
            </div>
            <p className="text-texto-2">
              {google.conectada && google.email ? (
                <>
                  Conectada como <strong className="font-semibold text-texto">{google.email}</strong>
                  {google.conectadaEl && <> desde el {fechaLarga(google.conectadaEl)}</>}.
                </>
              ) : (
                "Gmail y Google Sheets. La necesitan todas las automatizaciones disponibles."
              )}
            </p>
          </div>
          <div className="sm:shrink-0">
            {google.conectada ? (
              <Boton
                variante="secundario"
                onClick={() => setConfirmando(true)}
                icono={<Unplug aria-hidden className="size-4" />}
              >
                Desconectar
              </Boton>
            ) : (
              <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
                {conectando ? "Conectando…" : "Conectar cuenta de Google"}
              </Boton>
            )}
          </div>
        </div>

        <div className="border-t border-borde pt-5">
          <h3 className="text-sm font-semibold">Para qué la usamos</h3>
          <ul className="mt-3 grid gap-4 md:grid-cols-3">
            {permisos.map(({ Icono, nombre, uso }) => (
              <li key={nombre} className="flex gap-3">
                <Icono aria-hidden className="mt-0.5 size-5 shrink-0 text-texto-2" strokeWidth={1.75} />
                <div className="text-sm">
                  <p className="font-semibold">{nombre}</p>
                  <p className="text-texto-2">{uso}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {(!capacidades.googleReal || estado.modoDemo) && (
          <p className="rounded-control bg-fondo px-3 py-2 text-sm text-texto-2">
            Por ahora la conexión es simulada: no se abre la ventana de Google ni se accede a
            ninguna cuenta. La conexión real llega junto con el motor de automatizaciones.
          </p>
        )}
      </Tarjeta>

      <Seccion id="otras-conexiones" titulo="Próximamente" descripcion="Otras cuentas que vas a poder conectar.">
        <ul className="grid gap-4 md:grid-cols-3">
          {futuras.map(({ Icono, nombre, uso }) => (
            <li key={nombre} className="flex gap-3 rounded-tarjeta border border-dashed border-borde bg-tarjeta/70 p-5">
              <Icono aria-hidden className="mt-0.5 size-5 shrink-0 text-texto-2" strokeWidth={1.75} />
              <div className="text-sm">
                <p className="font-semibold">{nombre}</p>
                <p className="text-texto-2">{uso}</p>
              </div>
            </li>
          ))}
        </ul>
      </Seccion>

      <DialogoConfirmar
        abierto={confirmando}
        titulo="¿Desconectar tu cuenta de Google?"
        textoConfirmar="Desconectar"
        peligro
        cargando={desconectando}
        onConfirmar={desconectar}
        onCancelar={() => setConfirmando(false)}
      >
        {dependientes.length > 0 ? (
          <>
            <p>Estas automatizaciones la usan y van a quedar en pausa:</p>
            <ul className="list-disc space-y-1 pl-5 text-texto">
              {dependientes.map((a) => (
                <li key={a.id}>{tituloDe(a.tipo)}</li>
              ))}
            </ul>
            <p>Cuando la vuelvas a conectar, las podés reanudar desde Activas.</p>
          </>
        ) : (
          <p>Ninguna automatización activa la está usando. La podés volver a conectar cuando quieras.</p>
        )}
      </DialogoConfirmar>
    </div>
  );
}

/** Cómo salió la vuelta de la pantalla de permisos de Google (?google=…). */
function ResultadoGoogle() {
  const params = useSearchParams();
  switch (params.get("google")) {
    case "conectada":
      // Si se vino desde «Activar», el aviso de abajo ya ofrece seguir.
      if (params.get("para")) return null;
      return (
        <Mensaje tono="exito" titulo="Listo, tu cuenta de Google quedó conectada" role="status">
          Ya la pueden usar tus automatizaciones.
        </Mensaje>
      );
    case "cancelado":
      return (
        <Mensaje tono="alerta" titulo="No se conectó tu cuenta de Google">
          Cancelaste el permiso en la pantalla de Google. Cuando quieras, volvé a intentarlo.
        </Mensaje>
      );
    case "permisos":
      return (
        <Mensaje tono="alerta" titulo="Faltaron permisos">
          Para que las automatizaciones funcionen, en la pantalla de Google dejá tildados todos los
          permisos que te pide. Volvé a intentarlo.
        </Mensaje>
      );
    case "error":
      return (
        <Mensaje tono="error" titulo="No pudimos conectar tu cuenta de Google">
          Probá de nuevo en un rato. Si sigue pasando, avisanos.
        </Mensaje>
      );
    case "no-disponible":
      return (
        <Mensaje tono="alerta" titulo="La conexión con Google todavía no está disponible">
          Falta terminar de configurarla en el servidor.
        </Mensaje>
      );
    default:
      return null;
  }
}

/** Aviso cuando se llega desde "Activar" sin Google conectado (o sin los permisos que necesita). */
function AvisoPara({ conectada, permisos, demo }: { conectada: boolean; permisos: string[]; demo: boolean }) {
  const params = useSearchParams();
  const auto = obtenerAutomatizacion(params.get("para") ?? "");
  if (!auto) return null;
  if (!conectada) {
    return (
      <Mensaje tono="alerta" titulo={`Para activar «${auto.titulo}», primero conectá tu cuenta de Google`}>
        Es un solo paso. Después seguís con la configuración.
      </Mensaje>
    );
  }
  const faltan = demo ? [] : faltanParaAutomatizacion(permisos, auto.slug);
  if (faltan.length > 0) {
    return (
      <Mensaje
        tono="alerta"
        titulo={`«${auto.titulo}» necesita más permisos de Google`}
        acciones={<BotonDarPermisos slug={auto.slug} />}
      >
        Google te va a pedir permiso para {listaPermisos(faltan)}.
      </Mensaje>
    );
  }
  return (
    <Mensaje
      tono="exito"
      titulo="Google ya está conectado"
      role="status"
      acciones={
        <BotonLink href={`/automatizaciones/${auto.slug}/configurar`}>
          Seguir con la activación
          <ArrowRight aria-hidden className="size-4" />
        </BotonLink>
      }
    >
      Ya podés configurar «{auto.titulo}».
    </Mensaje>
  );
}
