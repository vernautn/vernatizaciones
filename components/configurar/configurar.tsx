"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plug, Zap } from "lucide-react";
import { FormularioWeb } from "@/components/activas/formulario-web";
import { LinkReservas } from "@/components/activas/link-reservas";
import { ChipsHerramientas, CuandoEntonces } from "@/components/catalogo/partes";
import { IconoAutomatizacion } from "@/components/catalogo/iconos";
import { Boton, BotonLink } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { Tarjeta } from "@/components/ui/tarjeta";
import { BotonDarPermisos, listaPermisos } from "@/components/conexiones/dar-permisos";
import {
  estaDeshabilitada,
  MOTIVO_SIN_META,
  nombreArea,
  nombreHerramienta,
  obtenerAutomatizacion,
} from "@/lib/catalogo";
import { validarConfig, valoresIniciales, type ErroresConfig } from "@/lib/catalogo/validacion";
import {
  acciones,
  activaDe,
  capacidades,
  cuentasEnTexto,
  cuentasFaltantes,
  nombreCuenta,
  seEjecuta,
  useEstado,
  type SlugAutomatizacion,
} from "@/lib/datos";
import { enumerar } from "@/lib/formato";
import { faltanParaAutomatizacion } from "@/lib/google/permisos";
import { CampoConfigurable } from "./campo-config";

// Next deja ocultas en la página las pantallas visitadas: el id incluye la automatización.
const idCampo = (slug: string, campo: string) => `campo-${slug}-${campo}`;

/**
 * Next mantiene vivas las pantallas visitadas (Activity). La key hace que
 * cada visita nueva arranque con los datos guardados; atrás/adelante en el
 * navegador sí restaura lo que había.
 */
export function PantallaConfigurar({ slug }: { slug: SlugAutomatizacion }) {
  const { bfcacheId } = useRouter();
  return <Configurar key={bfcacheId} slug={slug} />;
}

function Configurar({ slug }: { slug: SlugAutomatizacion }) {
  const auto = obtenerAutomatizacion(slug)!;
  const estado = useEstado();
  const router = useRouter();
  const notificar = useNotificar();
  const existente = activaDe(estado, slug);
  // Se fija al entrar: al activar no queremos que la pantalla pase a "editar" antes de navegar.
  const [editando] = useState(() => Boolean(existente));

  const iniciales = useMemo(() => valoresIniciales(auto, existente?.config), [auto, existente?.config]);
  const [valores, setValores] = useState<Record<string, string>>(iniciales);
  const [errores, setErrores] = useState<ErroresConfig>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Al salir de la pantalla, el botón deja de estar "guardando".
  useLayoutEffect(() => () => setGuardando(false), []);

  const faltanCuentas = cuentasFaltantes(estado, auto);
  const faltaGoogle = faltanCuentas.includes("google");
  // Permisos extra de Google que esta automatización pide al activarse (por ejemplo, leer mails).
  const faltanPermisos =
    auto.requiereGoogle && !faltaGoogle && !estado.modoDemo && capacidades.googleReal
      ? faltanParaAutomatizacion(estado.google.permisos, slug)
      : [];
  // Las herramientas de las cuentas que faltan (Mercado Pago, Gmail, Google Sheets…).
  const herramientasFaltantes = auto.herramientas
    .filter((h) =>
      h === "mercadopago"
        ? !estado.mercadoPago.conectada
        : h === "mercadolibre"
          ? !estado.mercadoLibre.conectada
        : h === "whatsapp"
          ? !estado.whatsapp.conectada
          : h === "instagram"
            ? !estado.instagram.conectada
            : h === "messenger" || h === "facebook"
              ? !estado.messenger.conectada
              : faltaGoogle && ["gmail", "sheets", "drive"].includes(h),
    )
    .map((h) => nombreHerramienta[h]);
  const volver = editando ? "/activas" : "/automatizaciones";

  if (estaDeshabilitada(auto)) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <BotonLink href={volver} variante="fantasma" icono={<ArrowLeft aria-hidden className="size-4" />} className="-ml-3">
          Volver a automatizaciones
        </BotonLink>
        <h1 className="text-3xl font-bold">{auto.titulo}</h1>
        <Mensaje tono="alerta" titulo="Esta automatización no está disponible">
          {MOTIVO_SIN_META}
        </Mensaje>
      </div>
    );
  }

  // Volvió con "atrás" después de activarla: ya no tiene sentido activarla de nuevo.
  if (existente && !editando && !guardando) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-3xl font-bold">{auto.titulo}</h1>
        <Mensaje
          tono="exito"
          titulo="Esta automatización ya está activa"
          acciones={
            <BotonLink href="/activas" variante="secundario">
              Ver en Activas
            </BotonLink>
          }
        >
          Si querés cambiar algo, entrá a Activas y tocá «Editar configuración».
        </Mensaje>
      </div>
    );
  }

  if (faltanCuentas.length > 0 && !editando) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <BotonLink href={volver} variante="fantasma" icono={<ArrowLeft aria-hidden className="size-4" />} className="-ml-3">
          Volver a automatizaciones
        </BotonLink>
        <h1 className="text-3xl font-bold">{auto.titulo}</h1>
        <Mensaje
          tono="alerta"
          titulo={`Antes de activarla, conectá ${cuentasEnTexto(faltanCuentas)}`}
          acciones={
            <BotonLink href={`/conexiones?para=${slug}`} icono={<Plug aria-hidden className="size-4" />}>
              Ir a Conexiones
            </BotonLink>
          }
        >
          Esta automatización usa {enumerar(herramientasFaltantes)}.{" "}
          {faltanCuentas.length > 1 ? "Conectás cada cuenta" : "Conectás tu cuenta"} una sola vez y después volvés acá.
        </Mensaje>
      </div>
    );
  }

  if (faltanPermisos.length > 0 && !editando) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <BotonLink href={volver} variante="fantasma" icono={<ArrowLeft aria-hidden className="size-4" />} className="-ml-3">
          Volver a automatizaciones
        </BotonLink>
        <h1 className="text-3xl font-bold">{auto.titulo}</h1>
        <Mensaje tono="alerta" titulo="Antes de activarla, dale a Google estos permisos" acciones={<BotonDarPermisos slug={slug} />}>
          Para esta automatización, Google te va a pedir permiso para {listaPermisos(faltanPermisos)}. Es
          un solo paso y volvés acá.
        </Mensaje>
      </div>
    );
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    const r = validarConfig(auto, valores);
    if (!r.ok) {
      setErrores(r.errores);
      // Llevamos el foco al primer campo con error.
      const primero = auto.campos.find((c) => r.errores[c.id]);
      if (primero) document.getElementById(idCampo(slug, primero.id))?.focus();
      return;
    }
    setErrores({});
    setGuardando(true);
    const resultado = existente
      ? await acciones.actualizarConfig(existente.id, r.config)
      : await acciones.activar(slug, r.config);
    if (!resultado.ok) {
      setErrorGeneral(resultado.error);
      setGuardando(false);
      return;
    }
    if (existente) {
      notificar(`Guardamos los cambios de «${auto.titulo}».`);
      router.push("/activas");
    } else {
      router.push(`/activas?nueva=${slug}`);
    }
  }

  const cantidadErrores = Object.keys(errores).length;

  return (
    <div className="space-y-6">
      <BotonLink href={volver} variante="fantasma" icono={<ArrowLeft aria-hidden className="size-4" />} className="-ml-3">
        {editando ? "Volver a Activas" : "Volver a automatizaciones"}
      </BotonLink>

      <header className="flex items-start gap-4">
        <IconoAutomatizacion nombre={auto.icono} className="size-12" />
        <div>
          <p className="text-sm font-semibold text-texto-2">
            {editando ? "Editar configuración" : "Configurar y activar"} · {nombreArea[auto.area]}
          </p>
          <h1 className="text-3xl font-bold leading-tight">{auto.titulo}</h1>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Tarjeta>
          <form ref={formRef} onSubmit={enviar} noValidate className="space-y-6">
            <div>
              <h2 className="text-lg font-bold">
                {editando ? "Tu configuración" : "Completá estos datos y listo"}
              </h2>
              <p className="mt-1 text-sm text-texto-2">
                {editando
                  ? "Los cambios se aplican desde la próxima ejecución."
                  : "Son pocos campos. Los podés cambiar cuando quieras."}
              </p>
            </div>

            {!seEjecuta(slug) && !estado.modoDemo && (
              <Mensaje tono="info" titulo="Todavía no se ejecuta de verdad">
                La podés {editando ? "configurar" : "activar y configurar"} desde ya: queda guardada
                y empieza a funcionar en la próxima versión.
              </Mensaje>
            )}

            {cantidadErrores > 0 && (
              <Mensaje tono="error" role="alert" titulo="Revisá los campos marcados">
                {cantidadErrores === 1 ? "Hay 1 campo para corregir." : `Hay ${cantidadErrores} campos para corregir.`}
              </Mensaje>
            )}

            {editando && faltanPermisos.length > 0 && (
              <Mensaje tono="alerta" titulo="Faltan permisos de Google" acciones={<BotonDarPermisos slug={slug} />}>
                Para que funcione, Google te va a pedir permiso para {listaPermisos(faltanPermisos)}.
              </Mensaje>
            )}

            {editando && faltanCuentas.length > 0 && (
              <Mensaje
                tono="alerta"
                titulo={faltanCuentas.length > 1 ? "Faltan cuentas por conectar" : `Tu cuenta de ${nombreCuenta[faltanCuentas[0]]} está desconectada`}
              >
                Podés guardar los cambios, pero la automatización sigue en pausa hasta que conectes{" "}
                {cuentasEnTexto(faltanCuentas)}.
              </Mensaje>
            )}

            {auto.campos.map((campo) => (
              <CampoConfigurable
                key={campo.id}
                id={idCampo(slug, campo.id)}
                campo={campo}
                valor={valores[campo.id] ?? ""}
                error={errores[campo.id]}
                onCambio={(v) => setValores((actual) => ({ ...actual, [campo.id]: v }))}
              />
            ))}

            {errorGeneral && (
              <Mensaje tono="error" role="alert">
                {errorGeneral}
              </Mensaje>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-borde pt-6 sm:flex-row sm:justify-end">
              <BotonLink href={volver} variante="secundario">
                Cancelar
              </BotonLink>
              <Boton type="submit" cargando={guardando} icono={editando ? undefined : <Zap aria-hidden className="size-4" />}>
                {editando ? "Guardar cambios" : "Activar automatización"}
              </Boton>
            </div>
          </form>
        </Tarjeta>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Tarjeta className="space-y-4 p-5">
            <h2 className="text-base font-bold">Qué va a hacer</h2>
            <CuandoEntonces cuando={auto.cuando} entonces={auto.entonces} />
            <ChipsHerramientas herramientas={auto.herramientas} />
          </Tarjeta>
          {slug === "seguimiento-clientes" && !editando && (
            <Tarjeta className="p-5 text-sm text-texto-2">
              Cuando la actives, te damos el link y el código del formulario para pegar en tu web.
            </Tarjeta>
          )}
          {slug === "reserva-turnos" && !editando && (
            <Tarjeta className="p-5 text-sm text-texto-2">
              Cuando la actives, te damos el link de tu página de reservas para compartir con tus clientes.
            </Tarjeta>
          )}
        </aside>
      </div>

      {editando && existente?.tokenFormulario && (
        <Tarjeta>
          {slug === "reserva-turnos" ? (
            <>
              <h2 className="mb-4 text-lg font-bold">Tu página de reservas</h2>
              <LinkReservas token={existente.tokenFormulario} />
            </>
          ) : (
            <>
              <h2 className="mb-4 text-lg font-bold">Formulario para tu web</h2>
              <FormularioWeb token={existente.tokenFormulario} pendiente={!capacidades.formularioWeb} />
            </>
          )}
        </Tarjeta>
      )}
    </div>
  );
}
