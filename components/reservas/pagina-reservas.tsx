"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { CalendarCheck, CircleCheck, Clock, LoaderCircle, RotateCcw } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { AreaTexto, Campo, Entrada } from "@/components/ui/campo";
import { Mensaje } from "@/components/ui/mensaje";
import { cn } from "@/lib/cn";
import type { DiaLibre } from "@/lib/reservas/horarios";

/*
  La página de reservas de una empresa («Reserva de turnos»). La ven sus
  clientes, no la empresa: sin la marca de la plataforma. Los horarios libres y
  la reserva pasan por /api/reservas/<token>.
*/

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const partes = (fecha: string) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  return { dia: DIAS[d.getUTCDay()], numero: d.getUTCDate(), mes: MESES[d.getUTCMonth()] };
};
/** «jueves 5 de nov». */
const fechaLarga = (fecha: string) => {
  const { dia, numero, mes } = partes(fecha);
  return `${dia} ${numero} de ${mes}`;
};
const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const MENSAJES: Record<string, string> = {
  ocupado: "Alguien acaba de reservar ese horario. Elegí otro, por favor.",
  "fuera-de-horario": "Ese horario ya no está disponible. Elegí otro, por favor.",
  "servicio-invalido": "Elegí qué te querés hacer.",
  invalido: "Revisá que hayas completado tu nombre y un mail válido.",
  demasiados: "Hiciste muchos pedidos seguidos. Probá de nuevo en unos minutos.",
  "no-disponible": "Esta página ya no está tomando turnos. Probá pedirlo por otro medio.",
  error: "No pudimos tomar la reserva. Probá de nuevo en un rato.",
};

interface Reservado {
  fecha: string;
  hora: string;
  nombre: string;
  mail: string;
  servicio: string;
}

export function PaginaReservas({
  token,
  empresa,
  servicios,
  duracion,
}: {
  token: string;
  empresa: string;
  servicios: string[];
  duracion: number;
}) {
  const id = useId();
  const [dias, setDias] = useState<DiaLibre[] | null>(null);
  const [errorCarga, setErrorCarga] = useState(false);
  const [servicio, setServicio] = useState(servicios.length === 1 ? servicios[0] : "");
  const [fecha, setFecha] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [reservado, setReservado] = useState<Reservado | null>(null);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    fetch(`/api/reservas/${token}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((r: { ok: boolean; dias?: DiaLibre[] }) => {
        if (!vigente) return;
        if (!r.ok || !r.dias) {
          setErrorCarga(true);
          return;
        }
        setErrorCarga(false);
        setDias(r.dias);
        // Si el día elegido se quedó sin turnos (o no había ninguno elegido), el primero que tenga.
        setFecha((actual) =>
          actual && r.dias!.some((d) => d.fecha === actual && d.horas.length > 0)
            ? actual
            : (r.dias!.find((d) => d.horas.length > 0)?.fecha ?? null),
        );
      })
      .catch(() => vigente && setErrorCarga(true));
    return () => {
      vigente = false;
    };
  }, [token, vuelta]);

  const dia = dias?.find((d) => d.fecha === fecha);
  const hayTurnos = Boolean(dias?.some((d) => d.horas.length > 0));
  const faltaServicio = servicios.length > 0 && !servicio;

  async function reservar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!fecha || !hora) return;
    if (faltaServicio) {
      setAviso(MENSAJES["servicio-invalido"]);
      return;
    }
    const campos = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setEnviando(true);
    setAviso(null);
    let estado = "error";
    try {
      const r = await fetch(`/api/reservas/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...campos, fecha, hora, servicio }),
      });
      estado = ((await r.json()) as { estado?: string }).estado ?? "error";
    } catch {
      estado = "error";
    }
    setEnviando(false);
    if (estado === "reservado") {
      setReservado({ fecha, hora, nombre: campos.nombre.trim(), mail: campos.mail.trim(), servicio });
      return;
    }
    setAviso(MENSAJES[estado] ?? MENSAJES.error);
    if (estado === "ocupado" || estado === "fuera-de-horario") {
      setHora(null);
      setVuelta((v) => v + 1);
    }
  }

  if (reservado) {
    return (
      <Marco empresa={empresa}>
        <div role="status" className="space-y-4 rounded-tarjeta border border-marca-borde bg-tarjeta p-6 text-center sm:p-8">
          <CircleCheck aria-hidden className="mx-auto size-12 text-marca" strokeWidth={1.75} />
          <h2 className="text-2xl font-semibold">¡Listo, {reservado.nombre.split(" ")[0]}! Tu turno quedó reservado</h2>
          <p className="text-lg">
            <span className="font-semibold">
              {conMayuscula(fechaLarga(reservado.fecha))} a las {reservado.hora}
            </span>
            {reservado.servicio && <> · {reservado.servicio}</>}
          </p>
          <p className="text-texto-2">
            Te mandamos la confirmación a <strong className="font-semibold text-texto">{reservado.mail}</strong>. Si
            no la ves, fijate en «Correo no deseado».
          </p>
          <Boton
            variante="secundario"
            icono={<RotateCcw aria-hidden className="size-4" />}
            onClick={() => {
              setReservado(null);
              setHora(null);
              setVuelta((v) => v + 1);
            }}
          >
            Reservar otro turno
          </Boton>
        </div>
      </Marco>
    );
  }

  return (
    <Marco empresa={empresa}>
      <form onSubmit={reservar} className="space-y-8" noValidate={false}>
        {servicios.length > 1 && (
          <fieldset className="min-w-0 space-y-3">
            <legend className="mb-3 text-lg font-semibold">¿Qué te querés hacer?</legend>
            <div className="flex flex-wrap gap-2">
              {servicios.map((s) => (
                <Opcion key={s} elegida={servicio === s} onClick={() => setServicio(s)}>
                  {s}
                </Opcion>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset className="min-w-0 space-y-3">
          <legend className="mb-3 flex items-center gap-2 text-lg font-semibold">
            Elegí el día
            <span className="inline-flex items-center gap-1 text-sm font-normal text-texto-2">
              <Clock aria-hidden className="size-4" />
              Turnos de {duracion} minutos
            </span>
          </legend>
          {errorCarga ? (
            <Mensaje
              tono="error"
              titulo="No pudimos cargar los horarios"
              acciones={
                <Boton variante="secundario" onClick={() => setVuelta((v) => v + 1)}>
                  Probar de nuevo
                </Boton>
              }
            >
              Probá de nuevo en un rato.
            </Mensaje>
          ) : !dias ? (
            <p role="status" className="flex items-center gap-2 text-texto-2">
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              Buscando los horarios libres…
            </p>
          ) : !hayTurnos ? (
            <Mensaje tono="info" titulo="No quedan turnos libres por ahora">
              Probá más adelante o pedí el turno por otro medio.
            </Mensaje>
          ) : (
            <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2">
              {dias.map((d) => {
                const { dia: nombre, numero, mes } = partes(d.fecha);
                const sinTurnos = d.horas.length === 0;
                return (
                  <button
                    key={d.fecha}
                    type="button"
                    disabled={sinTurnos}
                    aria-pressed={fecha === d.fecha}
                    aria-label={`${fechaLarga(d.fecha)}${sinTurnos ? ", sin turnos" : `, ${d.horas.length} turnos libres`}`}
                    onClick={() => {
                      setFecha(d.fecha);
                      setHora(null);
                    }}
                    className={cn(
                      "flex w-16 shrink-0 snap-start flex-col items-center rounded-control border px-2 py-2.5 transition-colors",
                      fecha === d.fecha
                        ? "border-marca bg-marca text-white"
                        : "border-borde bg-tarjeta hover:border-marca-borde hover:bg-marca-suave",
                      sinTurnos && "cursor-not-allowed opacity-40 hover:border-borde hover:bg-tarjeta",
                    )}
                  >
                    <span className="text-xs font-medium capitalize">{nombre.slice(0, 3)}</span>
                    <span className="font-titulo text-xl font-semibold leading-tight">{numero}</span>
                    <span className="text-xs">{mes}</span>
                  </button>
                );
              })}
            </div>
          )}
        </fieldset>

        {dia && dia.horas.length > 0 && (
          <fieldset className="min-w-0 space-y-3">
            <legend className="mb-3 text-lg font-semibold">
              Horarios del {fechaLarga(dia.fecha)}
            </legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {dia.horas.map((h) => (
                <Opcion key={h} elegida={hora === h} onClick={() => setHora(h)} className="justify-center">
                  {h}
                </Opcion>
              ))}
            </div>
          </fieldset>
        )}

        {aviso && (
          <Mensaje tono="alerta" role="alert">
            {aviso}
          </Mensaje>
        )}

        {fecha && hora && (
          <fieldset className="min-w-0 space-y-4 rounded-tarjeta border border-borde bg-tarjeta p-5 sm:p-6">
            <legend className="sr-only">Tus datos</legend>
            <p className="flex items-start gap-2 text-base">
              <CalendarCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-marca" />
              <span>
                <span className="font-semibold">
                  {conMayuscula(fechaLarga(fecha))} a las {hora}
                </span>
                {servicio && <span className="text-texto-2"> · {servicio}</span>}
              </span>
            </p>
            <Campo id={`${id}-nombre`} etiqueta="Nombre y apellido">
              <Entrada id={`${id}-nombre`} name="nombre" required maxLength={120} autoComplete="name" />
            </Campo>
            <Campo id={`${id}-mail`} etiqueta="Mail" ayuda="Te mandamos la confirmación acá.">
              <Entrada
                id={`${id}-mail`}
                name="mail"
                type="email"
                required
                maxLength={200}
                autoComplete="email"
                aria-describedby={`${id}-mail-ayuda`}
              />
            </Campo>
            <Campo id={`${id}-telefono`} etiqueta="Teléfono" opcional>
              <Entrada id={`${id}-telefono`} name="telefono" type="tel" maxLength={40} autoComplete="tel" />
            </Campo>
            <Campo id={`${id}-comentario`} etiqueta="¿Algo que tengamos que saber?" opcional>
              <AreaTexto id={`${id}-comentario`} name="comentario" maxLength={500} className="min-h-20" />
            </Campo>
            {/* Trampa para robots (ver app/api/reservas): una persona no lo ve y lo deja vacío. */}
            <input
              name="sitio_web"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="absolute -left-[9999px] h-px w-px opacity-0"
            />
            <Boton type="submit" cargando={enviando} className="w-full sm:w-auto">
              {enviando ? "Reservando…" : "Reservar el turno"}
            </Boton>
            <p className="text-xs text-texto-2">
              Tus datos los recibe {empresa || "el negocio"} solo para tu turno: anotarlo y mandarte la confirmación.
            </p>
          </fieldset>
        )}
      </form>
    </Marco>
  );
}

function Marco({ empresa, children }: { empresa: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-16 pt-8 sm:pt-12">
      <header className="mb-8 space-y-1">
        {empresa && <p className="text-sm font-semibold uppercase tracking-wide text-marca">{empresa}</p>}
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Reservá tu turno</h1>
        <p className="text-texto-2">Elegí el día y el horario que te queden cómodos. La confirmación te llega por mail.</p>
      </header>
      {children}
    </main>
  );
}

function Opcion({
  elegida,
  onClick,
  className,
  children,
}: {
  elegida: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center rounded-control border px-4 text-sm font-semibold transition-colors",
        elegida
          ? "border-marca bg-marca text-white"
          : "border-borde bg-tarjeta text-texto hover:border-marca-borde hover:bg-marca-suave",
        className,
      )}
    >
      {children}
    </button>
  );
}
