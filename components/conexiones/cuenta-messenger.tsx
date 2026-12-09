"use client";

import { useEffect, useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MessagesSquare, Plug, Unplug } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { InsigniaConexion, TextoVencida } from "./estado-cuenta";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { Tarjeta } from "@/components/ui/tarjeta";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { acciones, capacidades, type AutomatizacionActiva, type EstadoApp } from "@/lib/datos";
import { fechaLarga } from "@/lib/formato";
import { irAConectar, useConectando } from "./conectar";
import { DialogoDesconectar } from "./dialogo-desconectar";
import { UsoDeLaCuenta } from "./uso-cuenta";

const usaMessenger = (a: AutomatizacionActiva) => Boolean(obtenerAutomatizacion(a.tipo)?.requiereMessenger);

/** La página de Facebook de la empresa, para las respuestas con IA por Messenger. */
export function CuentaMessenger({ estado }: { estado: EstadoApp }) {
  const notificar = useNotificar();
  const [conectando, setConectando] = useConectando();
  const [confirmando, setConfirmando] = useState(false);
  const [desconectando, setDesconectando] = useState(false);
  const { messenger } = estado;
  const simulada = !capacidades.messengerReal || estado.modoDemo;

  async function conectar() {
    setConectando(true);
    if (!simulada) {
      irAConectar("/api/messenger/conectar");
      return;
    }
    const r = await acciones.conectarMessenger();
    setConectando(false);
    if (r.ok) notificar("Listo, tu página de Facebook quedó conectada.");
    else notificar(r.error, "error");
  }

  async function desconectar() {
    setDesconectando(true);
    const r = await acciones.desconectarMessenger();
    setDesconectando(false);
    setConfirmando(false);
    if (r.ok) notificar("Desconectamos tu página de Facebook.");
    else notificar(r.error, "error");
  }

  return (
    <Tarjeta className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca">
          <MessagesSquare className="size-6" strokeWidth={1.75} />
        </span>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold">Facebook</h2>
            <InsigniaConexion conectada={messenger.conectada} vencida={Boolean(messenger.vencidaEl)} />
          </div>
          <p className="text-texto-2">
            {messenger.conectada && messenger.vencidaEl ? (
              <TextoVencida nombre="Facebook" quien="Meta" email={messenger.cuenta} desde={messenger.vencidaEl} />
            ) : messenger.conectada && messenger.cuenta ? (
              <>
                Conectada con la página <strong className="font-semibold text-texto">{messenger.cuenta}</strong>
                {messenger.conectadaEl && <> desde el {fechaLarga(messenger.conectadaEl)}</>}.
              </>
            ) : messenger.conectada ? (
              "Tu página de Facebook está conectada."
            ) : (
              "La página de Facebook de tu negocio. La necesitan las respuestas con IA por Messenger y las publicaciones programadas."
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {messenger.conectada && messenger.vencidaEl && (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Volver a conectar"}
            </Boton>
          )}
          {messenger.conectada ? (
            <Boton variante="secundario" onClick={() => setConfirmando(true)} icono={<Unplug aria-hidden className="size-4" />}>
              Desconectar
            </Boton>
          ) : (
            <Boton onClick={conectar} cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? "Conectando…" : "Conectar Facebook"}
            </Boton>
          )}
        </div>
      </div>

      <UsoDeLaCuenta estado={estado} cuenta="messenger" conectada={messenger.conectada} />

      <div className="border-t border-borde pt-5">
        <h3 className="text-sm font-semibold">Para qué la usamos</h3>
        <p className="mt-3 flex gap-3 text-sm text-texto-2">
          <MessagesSquare aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
          <span>
            Recibir los mensajes que le mandan a tu página por Messenger y responderlos con la información de tu
            negocio (solo a quien te escribe). Y, si activás «Publicaciones programadas en Facebook», publicar en tu
            página las que aprobaste en tu planilla, el día y la hora que dice: nada más.
          </span>
        </p>
      </div>

      <DialogoDesconectar
        cuenta="Facebook"
        abierto={confirmando}
        cargando={desconectando}
        dependientes={estado.activas.filter((a) => a.estado === "activa" && usaMessenger(a))}
        onConfirmar={desconectar}
        onCancelar={() => setConfirmando(false)}
      />
    </Tarjeta>
  );
}

/** Cómo salió la vuelta de la pantalla de permisos de Facebook (?messenger=…). */
export function ResultadoMessenger() {
  const params = useSearchParams();
  switch (params.get("messenger")) {
    case "conectada":
      if (params.get("para")) return null;
      return (
        <Mensaje tono="exito" titulo="Listo, tu página de Facebook quedó conectada" role="status">
          Ya la pueden usar tus automatizaciones.
        </Mensaje>
      );
    case "elegir":
      return <ElegirPagina red="facebook" />;
    case "cancelado":
      return (
        <Mensaje tono="alerta" titulo="No se conectó tu página de Facebook">
          No diste el permiso en la pantalla de Facebook. Cuando quieras, volvé a intentarlo.
        </Mensaje>
      );
    case "permisos":
      return (
        <Mensaje tono="alerta" titulo="Faltaron permisos">
          Para responder los mensajes de tu página, en la pantalla de Facebook dejá tildados todos los permisos y
          elegí tu página. Volvé a intentarlo.
        </Mensaje>
      );
    case "sin-paginas":
      return (
        <Mensaje tono="alerta" titulo="No encontramos páginas para conectar">
          La cuenta de Facebook con la que entraste no administra ninguna página donde pueda responder mensajes (o no
          la elegiste en la pantalla de Facebook). Entrá con la cuenta que administra la página de tu negocio.
        </Mensaje>
      );
    case "en-uso":
      return (
        <Mensaje tono="error" titulo="Esa página ya está conectada en otra empresa">
          Una página de Facebook solo puede estar conectada en una empresa de vernatizaciones. Desconectala allá
          primero.
        </Mensaje>
      );
    case "error":
      return (
        <Mensaje tono="error" titulo="No pudimos conectar tu página de Facebook">
          Probá de nuevo en un rato. Si sigue pasando, avisanos.
        </Mensaje>
      );
    case "no-disponible":
      return (
        <Mensaje tono="alerta" titulo="La conexión con Facebook todavía no está disponible">
          Falta terminar de configurarla en el servidor.
        </Mensaje>
      );
    default:
      return null;
  }
}

interface Pagina {
  id: string;
  nombre: string;
  instagram?: { id: string; usuario: string };
}

const TEXTOS_ELEGIR = {
  facebook: {
    ruta: "/api/messenger/paginas",
    vuelta: "/conexiones?messenger=conectada",
    listo: "Listo, tu página de Facebook quedó conectada.",
    buscando: "Buscando tus páginas de Facebook…",
    boton: "Conectar Facebook",
    titulo: "¿Qué página de Facebook querés conectar?",
    detalle: "Administrás varias. Elegí la de tu negocio: sus mensajes son los que va a responder la IA.",
    leyenda: "Páginas de Facebook",
    conectar: "Conectar esta página",
  },
  instagram: {
    ruta: "/api/instagram/cuentas",
    vuelta: "/conexiones?instagram=conectada",
    listo: "Listo, tu cuenta de Instagram quedó conectada.",
    buscando: "Buscando tus cuentas de Instagram…",
    boton: "Conectar Instagram",
    titulo: "¿Qué cuenta de Instagram querés conectar?",
    detalle: "Tenés varias. Elegí la de tu negocio: sus mensajes son los que va a responder la IA.",
    leyenda: "Cuentas de Instagram",
    conectar: "Conectar esta cuenta",
  },
};

/**
 * La persona administra varias páginas (o varias cuentas de Instagram, cada
 * una en su página): elige cuál responde. Las trae /api/messenger/paginas o
 * /api/instagram/cuentas.
 */
export function ElegirPagina({ red }: { red: keyof typeof TEXTOS_ELEGIR }) {
  const textos = TEXTOS_ELEGIR[red];
  const notificar = useNotificar();
  const nombreGrupo = useId();
  const [paginas, setPaginas] = useState<Pagina[] | null>(null);
  const [elegida, setElegida] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    fetch(textos.ruta)
      .then((r) => r.json())
      .then((d: { paginas?: Pagina[] }) => {
        if (vigente) setPaginas(d.paginas ?? []);
      })
      .catch(() => {
        if (vigente) setPaginas([]);
      });
    return () => {
      vigente = false;
    };
  }, [textos.ruta]);

  async function conectar() {
    setGuardando(true);
    setError("");
    try {
      const r = await fetch(textos.ruta, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pagina: elegida }),
      });
      const d: { ok?: boolean; error?: string; para?: string } = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) {
        setError(d.error ?? "No pudimos conectarla. Probá de nuevo en un rato.");
        return;
      }
      notificar(textos.listo);
      // Navegación completa: así se vuelven a leer las conexiones.
      window.location.assign(d.para ? `/automatizaciones/${d.para}/configurar` : textos.vuelta);
    } catch {
      setError("No pudimos conectarla. Revisá tu conexión a internet y probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  if (paginas === null) {
    return (
      <Mensaje tono="info" titulo={textos.buscando} role="status">
        Un momento.
      </Mensaje>
    );
  }
  if (paginas.length === 0) {
    return (
      <Mensaje tono="alerta" titulo="Pasó demasiado tiempo">
        Para elegir, volvé a tocar «{textos.boton}».
      </Mensaje>
    );
  }
  return (
    <Tarjeta className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{textos.titulo}</h2>
        <p className="text-sm text-texto-2">{textos.detalle}</p>
      </div>
      <fieldset className="space-y-2">
        <legend className="sr-only">{textos.leyenda}</legend>
        {paginas.map((p) => (
          <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-control border border-borde px-3 py-2 has-[:checked]:border-marca">
            <input
              type="radio"
              name={nombreGrupo}
              value={p.id}
              checked={elegida === p.id}
              onChange={() => setElegida(p.id)}
              className="size-4 accent-[var(--color-marca)]"
            />
            <span>
              {p.instagram ? (
                <>
                  {p.instagram.usuario ? `@${p.instagram.usuario}` : "Cuenta de Instagram"}
                  <span className="text-texto-2"> · página {p.nombre || p.id}</span>
                </>
              ) : (
                p.nombre || `Página ${p.id}`
              )}
            </span>
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <Boton onClick={conectar} cargando={guardando} disabled={!elegida} icono={<Plug aria-hidden className="size-4" />}>
        {guardando ? "Conectando…" : textos.conectar}
      </Boton>
    </Tarjeta>
  );
}
