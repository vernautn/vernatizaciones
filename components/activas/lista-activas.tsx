"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronDown,
  CircleAlert,
  CircleCheck,
  LayoutGrid,
  Pause,
  Pencil,
  Trash2,
  Play,
  Plug,
  Zap,
} from "lucide-react";
import { IconoAutomatizacion } from "@/components/catalogo/iconos";
import { IconoSalud, InsigniaSalud, textoDeSalud } from "@/components/monitor/salud";
import { Boton, BotonLink } from "@/components/ui/boton";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { Insignia } from "@/components/ui/insignia";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { EncabezadoPagina } from "@/components/ui/tarjeta";
import { conLinkPublico, nombreArea, obtenerAutomatizacion, tituloDe } from "@/lib/catalogo";
import {
  acciones,
  capacidades,
  cuentasFaltantes,
  nombreCuenta,
  saludDeActiva,
  seEjecuta,
  sePuedeProbarAhora,
  useEstado,
  type AutomatizacionActiva,
  type Cuenta,
  type EstadoApp,
  type ResultadoPrueba,
} from "@/lib/datos";
import { fechaLarga, haceCuanto } from "@/lib/formato";
import { useAhora } from "@/lib/use-ahora";
import { CopiasDePlanillas } from "./copias-planillas";
import { DevolucionesMercadoPago } from "./devoluciones";
import { FormularioWeb } from "./formulario-web";
import { LinkReservas } from "./link-reservas";

/** Cuando una cuenta que usan las automatizaciones de la empresa está desconectada. */
function AvisoDesconectada({ cuenta, estado }: { cuenta: Cuenta; estado: EstadoApp }) {
  const afectadas = estado.activas.filter((a) => {
    const auto = obtenerAutomatizacion(a.tipo);
    return auto && cuentasFaltantes(estado, auto).includes(cuenta);
  });
  if (afectadas.length === 0) return null;
  return (
    <Mensaje
      tono="alerta"
      titulo={`Tu cuenta de ${nombreCuenta[cuenta]} está desconectada`}
      acciones={
        <BotonLink href="/conexiones" variante="secundario" icono={<Plug aria-hidden className="size-4" />}>
          Conectar
        </BotonLink>
      }
    >
      {afectadas.length === 1
        ? `«${tituloDe(afectadas[0].tipo)}» quedó en pausa porque necesita ${nombreCuenta[cuenta]} para funcionar.`
        : `Las automatizaciones que necesitan ${nombreCuenta[cuenta]} quedaron en pausa.`}
    </Mensaje>
  );
}

export function ListaActivas() {
  const estado = useEstado();

  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="Activas"
        descripcion="Las automatizaciones que están trabajando para tu empresa. Pausalas o cambiales la configuración cuando quieras."
        acciones={
          estado.activas.length > 0 && (
            <BotonLink href="/automatizaciones" variante="secundario" icono={<LayoutGrid aria-hidden className="size-4" />}>
              Sumar otra
            </BotonLink>
          )
        }
      />

      <Suspense fallback={null}>
        <MensajeNueva />
      </Suspense>

      {(["google", "mercadoPago", "mercadoLibre", "whatsapp", "instagram", "messenger"] as const).map((cuenta) => (
        <AvisoDesconectada key={cuenta} cuenta={cuenta} estado={estado} />
      ))}

      {estado.activas.length === 0 ? (
        <EstadoVacio
          icono={<Zap aria-hidden className="size-6" />}
          titulo="Todavía no activaste ninguna automatización"
          accion={<BotonLink href="/automatizaciones">Ver automatizaciones</BotonLink>}
        >
          Elegí una del catálogo, probala con datos de ejemplo y activala en un par de minutos.
        </EstadoVacio>
      ) : (
        <ul className="space-y-4">
          {estado.activas.map((activa) => (
            <li key={activa.id}>
              <Suspense fallback={<ItemActiva activa={activa} estado={estado} nueva={false} />}>
                <ItemActivaConParams activa={activa} estado={estado} />
              </Suspense>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MensajeNueva() {
  const params = useSearchParams();
  const slug = params.get("nueva");
  const auto = slug ? obtenerAutomatizacion(slug) : undefined;
  if (!auto) return null;
  return (
    <Mensaje tono="exito" titulo={`¡Listo! «${auto.titulo}» quedó activa.`} role="status">
      {!seEjecuta(auto.slug)
        ? "Quedó guardada con tu configuración. Va a empezar a ejecutarse en la próxima versión."
        : auto.slug === "seguimiento-clientes"
          ? "Ahora pegá el formulario en tu web: abajo tenés el link y el código."
          : auto.slug === "reserva-turnos"
            ? "Ahora compartí tu página de reservas: abajo tenés el link."
            : "Desde ahora trabaja sola. Cada vez que se ejecute lo vas a ver en el Historial."}
    </Mensaje>
  );
}

const textosPrueba: Record<ResultadoPrueba["estado"], { tono: "exito" | "error" | "info"; titulo: string }> = {
  ok: { tono: "exito", titulo: "La prueba terminó bien" },
  error: { tono: "error", titulo: "La prueba encontró un problema" },
  sinNovedades: { tono: "info", titulo: "La prueba terminó sin novedades" },
  sigue: { tono: "info", titulo: "La prueba sigue trabajando" },
};

/** Cómo terminó «Probar ahora», adentro de la tarjeta (hasta que se cierra). */
function ResultadoDePrueba({
  prueba,
  tipo,
  onCerrar,
}: {
  prueba: ResultadoPrueba;
  tipo: AutomatizacionActiva["tipo"];
  onCerrar: () => void;
}) {
  const { tono, titulo } = textosPrueba[prueba.estado];
  return (
    <Mensaje
      tono={tono}
      titulo={titulo}
      role={prueba.estado === "error" ? "alert" : "status"}
      className="mt-4"
      acciones={
        <>
          <BotonLink href={`/historial?automatizacion=${tipo}`} variante="secundario">
            Ver historial
          </BotonLink>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cerrar
          </Boton>
        </>
      }
    >
      {prueba.estado === "sinNovedades"
        ? "No había nada nuevo para hacer en este momento. Cuando haya, lo va a hacer sola."
        : prueba.estado === "sigue"
          ? "Está tardando más de lo normal. Cuando termine, el resultado va a aparecer en el Historial."
          : prueba.detalle}
    </Mensaje>
  );
}

function ItemActivaConParams(props: { activa: AutomatizacionActiva; estado: EstadoApp }) {
  const params = useSearchParams();
  return <ItemActiva {...props} nueva={params.get("nueva") === props.activa.tipo} />;
}

function ItemActiva({
  activa,
  estado,
  nueva,
}: {
  activa: AutomatizacionActiva;
  estado: EstadoApp;
  nueva: boolean;
}) {
  const auto = obtenerAutomatizacion(activa.tipo);
  const notificar = useNotificar();
  const [cambiando, setCambiando] = useState(false);
  const [verFormulario, setVerFormulario] = useState(nueva);
  const [confirmarPrueba, setConfirmarPrueba] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [prueba, setPrueba] = useState<ResultadoPrueba | null>(null);
  const ahora = useAhora();
  if (!auto) return null;

  // La salud se calcula en el navegador (depende de la hora).
  const salud =
    ahora !== null && seEjecuta(activa.tipo)
      ? textoDeSalud(saludDeActiva(estado, activa, ahora), ahora, { correPorHorario: Boolean(auto.frecuencia) })
      : null;
  const avisoSalud = salud && (salud.tono === "alerta" || salud.tono === "error") ? salud : null;

  const ultima = estado.ejecuciones.find((e) => e.automatizacionId === activa.id);
  const faltaCuenta = cuentasFaltantes(estado, auto)[0];
  const titulo = tituloDe(activa.tipo);
  const sePuedeProbar = sePuedeProbarAhora(activa.tipo) && activa.estado === "activa" && !faltaCuenta;

  async function probar() {
    setConfirmarPrueba(false);
    setPrueba(null);
    setProbando(true);
    const r = await acciones.probarAhora(activa.id);
    setProbando(false);
    if (!r.ok) {
      notificar(r.error, "error");
      return;
    }
    if (r.prueba) setPrueba(r.prueba);
  }

  async function eliminar() {
    setEliminando(true);
    const r = await acciones.eliminar(activa.id);
    setEliminando(false);
    setConfirmarEliminar(false);
    if (!r.ok) {
      notificar(r.error, "error");
      return;
    }
    notificar(`Eliminaste «${titulo}». Su historial sigue en el Historial.`);
  }

  async function alternar() {
    setCambiando(true);
    const r = activa.estado === "activa" ? await acciones.pausar(activa.id) : await acciones.reanudar(activa.id);
    setCambiando(false);
    if (!r.ok) {
      notificar(r.error, "error");
      return;
    }
    notificar(
      activa.estado === "activa"
        ? `«${titulo}» quedó en pausa. No se va a ejecutar hasta que la reanudes.`
        : `«${titulo}» volvió a funcionar.`,
    );
  }

  const insignia = salud ? (
    <InsigniaSalud texto={salud} />
  ) : activa.estado === "activa" ? (
      <Insignia tono="exito">
        <span aria-hidden className="size-2 rounded-full bg-exito" />
        Funcionando
      </Insignia>
    ) : activa.estado === "pausada" ? (
      <Insignia tono="neutro">
        <Pause aria-hidden className="size-3" />
        En pausa
      </Insignia>
    ) : (
      <Insignia tono="error" icono={<CircleAlert aria-hidden className="size-3.5" />}>
        Con error
      </Insignia>
    );

  const idFormulario = `formulario-${activa.id}`;

  return (
    <article className="rounded-tarjeta border border-transparent bg-tarjeta p-5 sm:p-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
        <div className="flex flex-1 gap-4">
          <IconoAutomatizacion nombre={auto.icono} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold leading-snug">{auto.titulo}</h2>
              {insignia}
            </div>
            <p className="text-sm text-texto-2">
              {nombreArea[auto.area]} · Activada el {fechaLarga(activa.creadaEl)}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="text-texto-2">Última ejecución:</span>
              {ultima ? (
                <>
                  <span className="font-medium">{haceCuanto(ultima.fecha)}</span>
                  {ultima.resultado === "ok" ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-exito">
                      <CircleCheck aria-hidden className="size-4" /> OK
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-error">
                      <CircleAlert aria-hidden className="size-4" /> Error
                    </span>
                  )}
                  <Link
                    href={`/historial?automatizacion=${activa.tipo}`}
                    className="font-semibold text-marca underline underline-offset-2 hover:text-marca-oscuro"
                  >
                    Ver historial
                  </Link>
                </>
              ) : (
                <span className="font-medium">todavía no se ejecutó</span>
              )}
            </p>
            {avisoSalud && (
              <p className="flex gap-2 text-sm">
                <IconoSalud tono={avisoSalud.tono} className="size-4 mt-0.5" />
                <span>
                  <span className="font-semibold">{avisoSalud.titulo}.</span>{" "}
                  <span className="text-texto-2">{avisoSalud.detalle}</span>
                </span>
              </p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap xl:shrink-0 xl:flex-nowrap">
          {sePuedeProbar && (
            <Boton
              variante="suave"
              className="col-span-2"
              onClick={() => setConfirmarPrueba(true)}
              cargando={probando}
              icono={<Zap aria-hidden className="size-4" />}
              aria-label={`Probar ahora ${auto.titulo}`}
            >
              {probando ? "Probando…" : "Probar ahora"}
            </Boton>
          )}
          {faltaCuenta && activa.estado !== "activa" ? (
            <BotonLink href="/conexiones" variante="secundario" icono={<Plug aria-hidden className="size-4" />}>
              Conectar {nombreCuenta[faltaCuenta]}
            </BotonLink>
          ) : (
            <Boton
              variante="secundario"
              onClick={alternar}
              cargando={cambiando}
              icono={activa.estado === "activa" ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
              aria-label={`${activa.estado === "activa" ? "Pausar" : "Reanudar"} ${auto.titulo}`}
            >
              {activa.estado === "activa" ? "Pausar" : "Reanudar"}
            </Boton>
          )}
          <BotonLink
            href={`/automatizaciones/${activa.tipo}/configurar`}
            variante="secundario"
            icono={<Pencil aria-hidden className="size-4" />}
            aria-label={`Editar configuración de ${auto.titulo}`}
          >
            Editar configuración
          </BotonLink>
          <Boton
            variante="fantasma"
            onClick={() => setConfirmarEliminar(true)}
            icono={<Trash2 aria-hidden className="size-4" />}
            aria-label={`Eliminar ${auto.titulo}`}
          >
            Eliminar
          </Boton>
        </div>
      </div>

      {probando && (
        <p role="status" className="mt-4 text-sm text-texto-2">
          Se está ejecutando con tu configuración. Puede tardar hasta un par de minutos: te mostramos el resultado acá.
        </p>
      )}
      {prueba && (
        <ResultadoDePrueba prueba={prueba} tipo={activa.tipo} onCerrar={() => setPrueba(null)} />
      )}

      <DialogoConfirmar
        abierto={confirmarEliminar}
        titulo={`¿Eliminar «${auto.titulo}»?`}
        textoConfirmar="Eliminar"
        peligro
        cargando={eliminando}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmarEliminar(false)}
      >
        <p>Deja de funcionar y sale de tus automatizaciones. Si solo querés frenarla por un tiempo, pausala.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Lo que ya hizo queda en el Historial y en tus planillas.</li>
          {conLinkPublico(activa.tipo) && <li>Su link público deja de andar.</li>}
          <li>Si la querés de nuevo, la activás desde Automatizaciones y la configurás otra vez.</li>
        </ul>
      </DialogoConfirmar>

      <DialogoConfirmar
        abierto={confirmarPrueba}
        titulo={`¿Probar «${auto.titulo}» ahora?`}
        textoConfirmar="Probar ahora"
        onConfirmar={probar}
        onCancelar={() => setConfirmarPrueba(false)}
      >
        <p>
          Se ejecuta ya mismo con tu configuración, sin esperar a su horario. No es una simulación: si hay algo
          para hacer, lo hace de verdad.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {auto.entonces.map((paso) => (
            <li key={paso}>{paso}</li>
          ))}
        </ul>
      </DialogoConfirmar>

      {activa.tipo === "devoluciones-mercadopago" && seEjecuta(activa.tipo) && (
        <DevolucionesMercadoPago estado={estado} activa={activa} />
      )}

      {activa.tipo === "copia-planillas" && seEjecuta(activa.tipo) && (
        <CopiasDePlanillas estado={estado} automatizacionId={activa.id} />
      )}

      {activa.tokenFormulario && (
        <div className="mt-5 border-t border-borde pt-4">
          <button
            type="button"
            aria-expanded={verFormulario}
            aria-controls={idFormulario}
            onClick={() => setVerFormulario((v) => !v)}
            className="-mx-2 inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-sm font-semibold text-marca hover:bg-marca-suave"
          >
            <ChevronDown
              aria-hidden
              className={`size-4 transition-transform ${verFormulario ? "rotate-180" : ""}`}
            />
            {activa.tipo === "reserva-turnos" ? "Tu página de reservas" : "Formulario para tu web"}
          </button>
          <div id={idFormulario} hidden={!verFormulario} className="pt-3">
            {activa.tipo === "reserva-turnos" ? (
              <LinkReservas token={activa.tokenFormulario} />
            ) : (
              <FormularioWeb token={activa.tokenFormulario} pendiente={!capacidades.formularioWeb} />
            )}
          </div>
        </div>
      )}
    </article>
  );
}
