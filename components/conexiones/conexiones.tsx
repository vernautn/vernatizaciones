"use client";

import { Suspense, useState } from "react";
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
import { fechaLarga } from "@/lib/formato";

const permisos: { Icono: LucideIcon; nombre: string; uso: string }[] = [
  {
    Icono: Mail,
    nombre: "Gmail",
    uso: "Leer solo los mails que elijas (por ejemplo, los de facturas) y enviar mails en tu nombre.",
  },
  {
    Icono: Sheet,
    nombre: "Google Sheets",
    uso: "Leer y escribir en las planillas que configures en cada automatización.",
  },
  {
    Icono: FolderOpen,
    nombre: "Google Drive",
    uso: "Guardar archivos, como los PDF de facturas, en la carpeta que elijas.",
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

  const dependientes = estado.activas.filter(
    (a) => a.estado === "activa" && obtenerAutomatizacion(a.tipo)?.requiereGoogle,
  );

  async function conectar() {
    setConectando(true);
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
        <AvisoPara conectada={google.conectada} />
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
                "Gmail, Google Sheets y Google Drive. La necesitan todas las automatizaciones disponibles."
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

        {!capacidades.googleReal && (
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

/** Aviso cuando se llega desde "Activar" sin Google conectado. */
function AvisoPara({ conectada }: { conectada: boolean }) {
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
