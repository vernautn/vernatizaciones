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
  Receipt,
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
import {
  acciones,
  capacidades,
  cuentasEnTexto,
  cuentasFaltantes,
  useEstado,
  type AutomatizacionActiva,
  type EstadoApp,
} from "@/lib/datos";
import { faltanParaAutomatizacion } from "@/lib/google/permisos";
import { BotonDarPermisos, listaPermisos } from "./dar-permisos";
import { fechaLarga } from "@/lib/formato";

// Tiene que coincidir con lo que se le pide a Google (lib/google/permisos.ts).
const FACTURAS = "«Facturas recibidas a planilla»";
const permisos: { Icono: LucideIcon; nombre: string; uso: string }[] = [
  {
    Icono: Sheet,
    nombre: "Google Sheets",
    uso: "Ver las planillas que configures en cada automatización. Las que cargan datos (gastos, ventas, clientes, cobros) te piden además permiso para escribir en esa planilla.",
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
];

const usaGoogle = (a: AutomatizacionActiva) => Boolean(obtenerAutomatizacion(a.tipo)?.requiereGoogle);
const usaMercadoPago = (a: AutomatizacionActiva) => Boolean(obtenerAutomatizacion(a.tipo)?.requiereMercadoPago);

/**
 * Si se vuelve con «Atrás» desde Google o Mercado Pago, el navegador puede
 * restaurar la página tal cual quedó, con el botón en «Conectando…».
 */
function useConectando() {
  const [conectando, setConectando] = useState(false);
  useEffect(() => {
    const alVolver = (e: PageTransitionEvent) => {
      if (e.persisted) setConectando(false);
    };
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);
  return [conectando, setConectando] as const;
}

/**
 * Ida y vuelta por la pantalla de autorización (ver app/api/google y
 * app/api/mercadopago). Es un route handler que redirige afuera: hace falta
 * navegación completa. ?para= vuelve después a esa automatización.
 */
function irAConectar(ruta: string) {
  const para = new URLSearchParams(window.location.search).get("para");
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`${ruta}${para ? `?para=${encodeURIComponent(para)}` : ""}`);
}

export function Conexiones() {
  const estado = useEstado();
  const notificar = useNotificar();
  const [conectando, setConectando] = useConectando();
  const [confirmando, setConfirmando] = useState(false);
  const [desconectando, setDesconectando] = useState(false);
  const { google } = estado;

  async function conectar() {
    setConectando(true);
    if (capacidades.googleReal && !estado.modoDemo) {
      irAConectar("/api/google/conectar");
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
        <ResultadoMercadoPago />
        <AvisoPara estado={estado} />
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

      <CuentaMercadoPago estado={estado} />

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

      <DialogoDesconectar
        cuenta="Google"
        abierto={confirmando}
        cargando={desconectando}
        dependientes={estado.activas.filter((a) => a.estado === "activa" && usaGoogle(a))}
        onConfirmar={desconectar}
        onCancelar={() => setConfirmando(false)}
      />
    </div>
  );
}

function DialogoDesconectar({
  cuenta,
  dependientes,
  ...props
}: {
  cuenta: string;
  abierto: boolean;
  cargando: boolean;
  dependientes: AutomatizacionActiva[];
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  return (
    <DialogoConfirmar titulo={`¿Desconectar tu cuenta de ${cuenta}?`} textoConfirmar="Desconectar" peligro {...props}>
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
  );
}

function CuentaMercadoPago({ estado }: { estado: EstadoApp }) {
  const notificar = useNotificar();
  const [conectando, setConectando] = useConectando();
  const [confirmando, setConfirmando] = useState(false);
  const [desconectando, setDesconectando] = useState(false);
  const { mercadoPago } = estado;
  const simulada = !capacidades.mercadoPagoReal || estado.modoDemo;

  async function conectar() {
    setConectando(true);
    if (!simulada) {
      irAConectar("/api/mercadopago/conectar");
      return;
    }
    const r = await acciones.conectarMercadoPago();
    setConectando(false);
    if (r.ok) notificar("Listo, tu cuenta de Mercado Pago quedó conectada.");
    else notificar(r.error, "error");
  }

  async function desconectar() {
    setDesconectando(true);
    const r = await acciones.desconectarMercadoPago();
    setDesconectando(false);
    setConfirmando(false);
    if (r.ok) notificar("Desconectamos tu cuenta de Mercado Pago.");
    else notificar(r.error, "error");
  }

  return (
    <Tarjeta className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca">
          <Wallet className="size-6" strokeWidth={1.75} />
        </span>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold">Mercado Pago</h2>
            {mercadoPago.conectada ? (
              <Insignia tono="marca" icono={<CircleCheck aria-hidden className="size-3.5" />}>
                Conectada
              </Insignia>
            ) : (
              <Insignia tono="neutro">Sin conectar</Insignia>
            )}
          </div>
          <p className="text-texto-2">
            {mercadoPago.conectada && mercadoPago.cuenta ? (
              <>
                Conectada como <strong className="font-semibold text-texto">{mercadoPago.cuenta}</strong>
                {mercadoPago.conectadaEl && <> desde el {fechaLarga(mercadoPago.conectadaEl)}</>}.
              </>
            ) : mercadoPago.conectada ? (
              "Tu cuenta de Mercado Pago está conectada."
            ) : (
              "La cuenta donde cobrás. La necesita «Pago de Mercado Pago → venta registrada»."
            )}
          </p>
        </div>
        <div className="sm:shrink-0">
          {mercadoPago.conectada ? (
            <Boton variante="secundario" onClick={() => setConfirmando(true)} icono={<Unplug aria-hidden className="size-4" />}>
              Desconectar
            </Boton>
          ) : (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Conectar Mercado Pago"}
            </Boton>
          )}
        </div>
      </div>

      <div className="border-t border-borde pt-5">
        <h3 className="text-sm font-semibold">Para qué la usamos</h3>
        <p className="mt-3 flex gap-3 text-sm text-texto-2">
          <Receipt aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
          <span>
            Ver los pagos que recibís, para cargarlos en tu planilla de ventas y mandarle el comprobante
            al cliente. Solo los leemos: nunca cobramos, devolvemos ni movemos plata de tu cuenta.
          </span>
        </p>
      </div>

      {simulada && (
        <p className="rounded-control bg-fondo px-3 py-2 text-sm text-texto-2">
          Por ahora la conexión es simulada: no se abre la ventana de Mercado Pago ni se accede a
          ninguna cuenta.
        </p>
      )}

      <DialogoDesconectar
        cuenta="Mercado Pago"
        abierto={confirmando}
        cargando={desconectando}
        dependientes={estado.activas.filter((a) => a.estado === "activa" && usaMercadoPago(a))}
        onConfirmar={desconectar}
        onCancelar={() => setConfirmando(false)}
      />
    </Tarjeta>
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

/** Cómo salió la vuelta de la pantalla de autorización de Mercado Pago (?mercadopago=…). */
function ResultadoMercadoPago() {
  const params = useSearchParams();
  switch (params.get("mercadopago")) {
    case "conectada":
      if (params.get("para")) return null;
      return (
        <Mensaje tono="exito" titulo="Listo, tu cuenta de Mercado Pago quedó conectada" role="status">
          Ya la pueden usar tus automatizaciones.
        </Mensaje>
      );
    case "cancelado":
      return (
        <Mensaje tono="alerta" titulo="No se conectó tu cuenta de Mercado Pago">
          No diste el permiso en la pantalla de Mercado Pago. Cuando quieras, volvé a intentarlo.
        </Mensaje>
      );
    case "error":
      return (
        <Mensaje tono="error" titulo="No pudimos conectar tu cuenta de Mercado Pago">
          Probá de nuevo en un rato. Si sigue pasando, avisanos.
        </Mensaje>
      );
    case "no-disponible":
      return (
        <Mensaje tono="alerta" titulo="La conexión con Mercado Pago todavía no está disponible">
          Falta terminar de configurarla en el servidor.
        </Mensaje>
      );
    default:
      return null;
  }
}

/** Aviso cuando se llega desde "Activar" sin las cuentas conectadas (o sin los permisos de Google que necesita). */
function AvisoPara({ estado }: { estado: EstadoApp }) {
  const params = useSearchParams();
  const auto = obtenerAutomatizacion(params.get("para") ?? "");
  if (!auto) return null;
  const faltanCuentas = cuentasFaltantes(estado, auto);
  if (faltanCuentas.length > 0) {
    return (
      <Mensaje tono="alerta" titulo={`Para activar «${auto.titulo}», primero conectá ${cuentasEnTexto(faltanCuentas)}`}>
        {faltanCuentas.length > 1 ? "Es un paso para cada una." : "Es un solo paso."} Después seguís con
        la configuración.
      </Mensaje>
    );
  }
  const faltan =
    estado.modoDemo || !auto.requiereGoogle ? [] : faltanParaAutomatizacion(estado.google.permisos, auto.slug);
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
      titulo="Ya está todo conectado"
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
