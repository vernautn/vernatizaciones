"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck,
  FolderOpen,
  Mail,
  Ban,
  Camera,
  MessagesSquare,
  Plug,
  Receipt,
  Sheet,
  ShoppingBag,
  Unplug,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Boton, BotonLink } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { EncabezadoPagina, Tarjeta } from "@/components/ui/tarjeta";
import { META_HABILITADO, obtenerAutomatizacion } from "@/lib/catalogo";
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
import { irAConectar, useConectando } from "./conectar";
import { CuentaMessenger, ElegirPagina, ResultadoMessenger } from "./cuenta-messenger";
import { CuentaWhatsApp } from "./cuenta-whatsapp";
import { BotonDarPermisos, listaPermisos } from "./dar-permisos";
import { DialogoDesconectar } from "./dialogo-desconectar";
import { UsoDeLaCuenta } from "./uso-cuenta";
import { fechaLarga } from "@/lib/formato";
import { InsigniaConexion, TextoVencida } from "./estado-cuenta";

// Tiene que coincidir con lo que se le pide a Google (lib/google/permisos.ts).
const FACTURAS = "«Facturas recibidas a planilla»";
const permisos: { Icono: LucideIcon; nombre: string; uso: string }[] = [
  {
    Icono: Sheet,
    nombre: "Google Sheets",
    uso: "Abrir solo las planillas que elijas con «Elegir en Google Drive» en cada automatización, para leerlas y cargarles datos (ventas, gastos, clientes, cobros, tareas y lo que corresponda a cada una). No ve el resto de tus planillas ni de tus archivos.",
  },
  {
    Icono: Mail,
    nombre: "Gmail",
    uso: `Enviar mails en tu nombre, como el resumen diario. Solo si activás ${FACTURAS}, también leer tus mails para encontrar las facturas.`,
  },
  {
    Icono: FolderOpen,
    nombre: "Google Drive",
    uso: `Solo los archivos que creamos nosotros: la copia de seguridad de tus planillas y, si activás ${FACTURAS}, una carpeta «Facturas recibidas» con los PDF. No ve el resto de tus archivos.`,
  },
  {
    Icono: CalendarCheck,
    nombre: "Google Calendar",
    uso: "Solo si activás «Reserva de turnos»: ver qué horarios tenés ocupados en tu calendario y agendar los turnos que reservan tus clientes.",
  },
];

/** Conectada, sin conectar o vencida (Google o Mercado Pago dejaron de darnos permiso). */
const usaGoogle = (a: AutomatizacionActiva) => Boolean(obtenerAutomatizacion(a.tipo)?.requiereGoogle);
const usaMercadoPago = (a: AutomatizacionActiva) => Boolean(obtenerAutomatizacion(a.tipo)?.requiereMercadoPago);
const usaMercadoLibre = (a: AutomatizacionActiva) => Boolean(obtenerAutomatizacion(a.tipo)?.requiereMercadoLibre);
const usaInstagram = (a: AutomatizacionActiva) => Boolean(obtenerAutomatizacion(a.tipo)?.requiereInstagram);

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
        <ResultadoMercadoLibre />
        <ResultadoInstagram />
        <ResultadoMessenger />
        <AvisoPara estado={estado} />
      </Suspense>

      <Tarjeta className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca">
            <Plug className="size-6" strokeWidth={1.75} />
          </span>
          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">Cuenta de Google</h2>
              <InsigniaConexion conectada={google.conectada} vencida={Boolean(google.vencidaEl)} />
            </div>
            <p className="text-texto-2">
              {google.conectada && google.vencidaEl ? (
                <TextoVencida nombre="Google" email={google.email} desde={google.vencidaEl} />
              ) : google.conectada && google.email ? (
                <>
                  Conectada como <strong className="font-semibold text-texto">{google.email}</strong>
                  {google.conectadaEl && <> desde el {fechaLarga(google.conectadaEl)}</>}.
                </>
              ) : (
                "Gmail y Google Sheets. La necesitan todas las automatizaciones disponibles."
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:shrink-0">
            {google.conectada && google.vencidaEl && (
              <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
                {conectando ? "Conectando…" : "Volver a conectar"}
              </Boton>
            )}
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

        <UsoDeLaCuenta estado={estado} cuenta="google" conectada={google.conectada} />

        <div className="border-t border-borde pt-5">
          <h3 className="text-sm font-bold">Para qué la usamos</h3>
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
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

      <CuentaMercadoLibre estado={estado} />

      {META_HABILITADO ? (
        <>
          <CuentaWhatsApp estado={estado} />

          <CuentaInstagram estado={estado} />

          <CuentaMessenger estado={estado} />
        </>
      ) : (
        <CuentasMetaDeshabilitadas />
      )}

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

/** WhatsApp, Instagram y Facebook mientras Meta no apruebe la cuenta: se ven, pero no se conectan. */
function CuentasMetaDeshabilitadas() {
  return (
    <Tarjeta className="space-y-4 opacity-80">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-fondo text-texto-2">
          <MessagesSquare className="size-6" strokeWidth={1.75} />
        </span>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold">WhatsApp, Instagram y Facebook</h2>
            <Insignia tono="neutro" icono={<Ban aria-hidden className="size-3.5" />}>
              No disponible
            </Insignia>
          </div>
          <p className="text-texto-2">
            Las usan las respuestas con IA por WhatsApp, Instagram y Facebook, y las publicaciones programadas.{" "}
            Están hechas y las probamos con Meta, pero quedan deshabilitadas hasta que Meta apruebe la cuenta del negocio.
          </p>
        </div>
      </div>
    </Tarjeta>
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
            <h2 className="text-xl font-bold">Mercado Pago</h2>
            <InsigniaConexion conectada={mercadoPago.conectada} vencida={Boolean(mercadoPago.vencidaEl)} />
          </div>
          <p className="text-texto-2">
            {mercadoPago.conectada && mercadoPago.vencidaEl ? (
              <TextoVencida nombre="Mercado Pago" email={mercadoPago.cuenta} desde={mercadoPago.vencidaEl} />
            ) : mercadoPago.conectada && mercadoPago.cuenta ? (
              <>
                Conectada como <strong className="font-semibold text-texto">{mercadoPago.cuenta}</strong>
                {mercadoPago.conectadaEl && <> desde el {fechaLarga(mercadoPago.conectadaEl)}</>}.
              </>
            ) : mercadoPago.conectada ? (
              "Tu cuenta de Mercado Pago está conectada."
            ) : (
              "La cuenta donde cobrás. La necesita «Venta registrada de Mercado Pago»."
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {mercadoPago.conectada && mercadoPago.vencidaEl && (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Volver a conectar"}
            </Boton>
          )}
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

      <UsoDeLaCuenta estado={estado} cuenta="mercadoPago" conectada={mercadoPago.conectada} />

      <div className="border-t border-borde pt-5">
        <h3 className="text-sm font-bold">Para qué la usamos</h3>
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

function CuentaInstagram({ estado }: { estado: EstadoApp }) {
  const notificar = useNotificar();
  const [conectando, setConectando] = useConectando();
  const [confirmando, setConfirmando] = useState(false);
  const [desconectando, setDesconectando] = useState(false);
  const { instagram } = estado;
  const simulada = !capacidades.instagramReal || estado.modoDemo;

  async function conectar() {
    setConectando(true);
    if (!simulada) {
      irAConectar("/api/instagram/conectar");
      return;
    }
    const r = await acciones.conectarInstagram();
    setConectando(false);
    if (r.ok) notificar("Listo, tu cuenta de Instagram quedó conectada.");
    else notificar(r.error, "error");
  }

  async function desconectar() {
    setDesconectando(true);
    const r = await acciones.desconectarInstagram();
    setDesconectando(false);
    setConfirmando(false);
    if (r.ok) notificar("Desconectamos tu cuenta de Instagram.");
    else notificar(r.error, "error");
  }

  return (
    <Tarjeta className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca">
          <Camera className="size-6" strokeWidth={1.75} />
        </span>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold">Instagram</h2>
            <InsigniaConexion conectada={instagram.conectada} vencida={Boolean(instagram.vencidaEl)} />
          </div>
          <p className="text-texto-2">
            {instagram.conectada && instagram.vencidaEl ? (
              <TextoVencida nombre="Instagram" quien="Meta" email={instagram.cuenta} desde={instagram.vencidaEl} />
            ) : instagram.conectada && instagram.cuenta ? (
              <>
                Conectada como <strong className="font-semibold text-texto">{instagram.cuenta}</strong>
                {instagram.conectadaEl && <> desde el {fechaLarga(instagram.conectadaEl)}</>}.
              </>
            ) : instagram.conectada ? (
              "Tu cuenta de Instagram está conectada."
            ) : (
              "La cuenta de Instagram de tu negocio (de empresa o de creador), vinculada a su página de Facebook: se conecta entrando con Facebook. La necesitan las respuestas con IA por Instagram y las publicaciones programadas."
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {instagram.conectada && instagram.vencidaEl && (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Volver a conectar"}
            </Boton>
          )}
          {instagram.conectada ? (
            <Boton variante="secundario" onClick={() => setConfirmando(true)} icono={<Unplug aria-hidden className="size-4" />}>
              Desconectar
            </Boton>
          ) : (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Conectar Instagram"}
            </Boton>
          )}
        </div>
      </div>

      <UsoDeLaCuenta estado={estado} cuenta="instagram" conectada={instagram.conectada} />

      <div className="border-t border-borde pt-5">
        <h3 className="text-sm font-bold">Para qué la usamos</h3>
        <p className="mt-3 flex gap-3 text-sm text-texto-2">
          <MessagesSquare aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
          <span>
            Recibir los mensajes directos que te mandan y responderlos con la información de tu negocio. Solo
            respondemos a quien te escribe. Y, si activás «Publicaciones programadas en Instagram», publicar las que
            aprobaste en tu planilla, el día y la hora que dice: nada más.
          </span>
        </p>
      </div>

      <DialogoDesconectar
        cuenta="Instagram"
        abierto={confirmando}
        cargando={desconectando}
        dependientes={estado.activas.filter((a) => a.estado === "activa" && usaInstagram(a))}
        onConfirmar={desconectar}
        onCancelar={() => setConfirmando(false)}
      />
    </Tarjeta>
  );
}

/** Cómo salió la vuelta de la pantalla de permisos de Instagram (?instagram=…). */
function ResultadoInstagram() {
  const params = useSearchParams();
  switch (params.get("instagram")) {
    case "conectada":
      if (params.get("para")) return null;
      return (
        <Mensaje tono="exito" titulo="Listo, tu cuenta de Instagram quedó conectada" role="status">
          Ya la pueden usar tus automatizaciones.
        </Mensaje>
      );
    case "elegir":
      return <ElegirPagina red="instagram" />;
    case "cancelado":
      return (
        <Mensaje tono="alerta" titulo="No se conectó tu cuenta de Instagram">
          No diste el permiso en la pantalla de Facebook. Cuando quieras, volvé a intentarlo.
        </Mensaje>
      );
    case "permisos":
      return (
        <Mensaje tono="alerta" titulo="Faltaron permisos">
          Para responder tus mensajes, en la pantalla de Facebook dejá tildados todos los permisos y elegí la página
          y la cuenta de Instagram de tu negocio. Volvé a intentarlo.
        </Mensaje>
      );
    case "sin-cuentas":
      return (
        <Mensaje tono="alerta" titulo="No encontramos una cuenta de Instagram para conectar">
          Ninguna de tus páginas de Facebook tiene vinculada una cuenta de Instagram de empresa o de creador (o no la
          elegiste en la pantalla de Facebook). Pasá la cuenta de Instagram a profesional y vinculala a la página de tu
          negocio desde el Centro de cuentas o desde la configuración de la página. Después volvé a intentarlo.
        </Mensaje>
      );
    case "en-uso":
      return (
        <Mensaje tono="error" titulo="Esa cuenta ya está conectada en otra empresa">
          Una cuenta de Instagram solo puede estar conectada en una empresa de vernatizaciones. Desconectala allá
          primero.
        </Mensaje>
      );
    case "error":
      return (
        <Mensaje tono="error" titulo="No pudimos conectar tu cuenta de Instagram">
          Revisá que sea una cuenta de empresa o de creador vinculada a tu página y probá de nuevo en un rato. Si
          sigue pasando, avisanos.
        </Mensaje>
      );
    case "no-disponible":
      return (
        <Mensaje tono="alerta" titulo="La conexión con Instagram todavía no está disponible">
          Falta terminar de configurarla en el servidor.
        </Mensaje>
      );
    default:
      return null;
  }
}

/** La cuenta de vendedor de Mercado Libre (preguntas y ventas). */
function CuentaMercadoLibre({ estado }: { estado: EstadoApp }) {
  const notificar = useNotificar();
  const [conectando, setConectando] = useConectando();
  const [confirmando, setConfirmando] = useState(false);
  const [desconectando, setDesconectando] = useState(false);
  const { mercadoLibre } = estado;

  async function conectar() {
    setConectando(true);
    if (!estado.modoDemo) {
      irAConectar("/api/mercadolibre/conectar");
      return;
    }
    const r = await acciones.conectarMercadoLibre();
    setConectando(false);
    if (r.ok) notificar("Listo, tu cuenta de Mercado Libre quedó conectada.");
    else notificar(r.error, "error");
  }

  async function desconectar() {
    setDesconectando(true);
    const r = await acciones.desconectarMercadoLibre();
    setDesconectando(false);
    setConfirmando(false);
    if (r.ok) notificar("Desconectamos tu cuenta de Mercado Libre.");
    else notificar(r.error, "error");
  }

  return (
    <Tarjeta className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca">
          <ShoppingBag className="size-6" strokeWidth={1.75} />
        </span>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold">Mercado Libre</h2>
            <InsigniaConexion conectada={mercadoLibre.conectada} vencida={Boolean(mercadoLibre.vencidaEl)} />
          </div>
          <p className="text-texto-2">
            {mercadoLibre.conectada && mercadoLibre.vencidaEl ? (
              <TextoVencida nombre="Mercado Libre" email={mercadoLibre.cuenta} desde={mercadoLibre.vencidaEl} />
            ) : mercadoLibre.conectada && mercadoLibre.cuenta ? (
              <>
                Conectada como <strong className="font-semibold text-texto">{mercadoLibre.cuenta}</strong>
                {mercadoLibre.conectadaEl && <> desde el {fechaLarga(mercadoLibre.conectadaEl)}</>}.
              </>
            ) : mercadoLibre.conectada ? (
              "Tu cuenta de Mercado Libre está conectada."
            ) : (
              "Tu cuenta de vendedor. La necesitan las respuestas a preguntas y las ventas de Mercado Libre."
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {mercadoLibre.conectada && mercadoLibre.vencidaEl && (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Volver a conectar"}
            </Boton>
          )}
          {mercadoLibre.conectada ? (
            <Boton variante="secundario" onClick={() => setConfirmando(true)} icono={<Unplug aria-hidden className="size-4" />}>
              Desconectar
            </Boton>
          ) : (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Conectar Mercado Libre"}
            </Boton>
          )}
        </div>
      </div>

      <UsoDeLaCuenta estado={estado} cuenta="mercadoLibre" conectada={mercadoLibre.conectada} />

      <div className="border-t border-borde pt-5">
        <h3 className="text-sm font-bold">Para qué la usamos</h3>
        <p className="mt-3 flex gap-3 text-sm text-texto-2">
          <MessagesSquare aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
          <span>
            Leer las preguntas de tus publicaciones y responderlas (solo si activás las respuestas con IA), y ver
            tus ventas para pasarlas a tu planilla. No publicamos, no cambiamos precios ni stock y no tocamos tu
            plata.
          </span>
        </p>
      </div>

      <DialogoDesconectar
        cuenta="Mercado Libre"
        abierto={confirmando}
        cargando={desconectando}
        dependientes={estado.activas.filter((a) => a.estado === "activa" && usaMercadoLibre(a))}
        onConfirmar={desconectar}
        onCancelar={() => setConfirmando(false)}
      />
    </Tarjeta>
  );
}

/** Cómo salió la vuelta de la pantalla de autorización de Mercado Libre (?mercadolibre=…). */
function ResultadoMercadoLibre() {
  const params = useSearchParams();
  switch (params.get("mercadolibre")) {
    case "conectada":
      if (params.get("para")) return null;
      return (
        <Mensaje tono="exito" titulo="Listo, tu cuenta de Mercado Libre quedó conectada" role="status">
          Ya la pueden usar tus automatizaciones.
        </Mensaje>
      );
    case "cancelado":
      return (
        <Mensaje tono="alerta" titulo="No se conectó tu cuenta de Mercado Libre">
          No diste el permiso en la pantalla de Mercado Libre. Cuando quieras, volvé a intentarlo.
        </Mensaje>
      );
    case "en-uso":
      return (
        <Mensaje tono="error" titulo="Esa cuenta ya está conectada en otra empresa">
          Una cuenta de Mercado Libre solo puede estar conectada en una empresa de vernatizaciones. Desconectala allá
          primero.
        </Mensaje>
      );
    case "error":
      return (
        <Mensaje tono="error" titulo="No pudimos conectar tu cuenta de Mercado Libre">
          Probá de nuevo en un rato. Si sigue pasando, avisanos.
        </Mensaje>
      );
    case "no-disponible":
      return (
        <Mensaje tono="alerta" titulo="La conexión con Mercado Libre todavía no está disponible">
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
