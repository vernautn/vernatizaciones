"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, CalendarClock, CalendarX2, CircleCheck, LoaderCircle } from "lucide-react";
import { conMayuscula, fechaLarga, SelectorDias, SelectorHoras } from "@/components/reservas/selector-horario";
import { Boton } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import type { DiaLibre } from "@/lib/reservas/horarios";
import type { TurnoPublico } from "@/lib/turnos/servidor";

/*
  La página del link de cada turno: el cliente confirma que va, lo cambia de
  día u hora o lo cancela. La ven los clientes de la empresa, no la empresa:
  sin la marca de la plataforma. Todo pasa por /api/turnos/<token>.
*/

const MENSAJES: Record<string, string> = {
  ocupado: "Alguien acaba de reservar ese horario. Elegí otro, por favor.",
  "fuera-de-horario": "Ese horario ya no está disponible. Elegí otro, por favor.",
  "no-existe": "No encontramos tu turno: puede que lo hayan cambiado. Respondé el mail en que te llegó el link.",
  "ya-cancelado": "Este turno ya está cancelado.",
  paso: "Este turno ya pasó.",
  demasiados: "Hiciste muchos pedidos seguidos. Probá de nuevo en unos minutos.",
  invalido: "Elegí el día y el horario nuevos.",
  error: "No pudimos hacer el cambio. Probá de nuevo en un rato.",
};

type Listo = { estado: "confirmado" } | { estado: "cancelado" } | { estado: "cambiado"; fecha: string; hora: string; link: string };

export function PaginaTurno({ token, turno, reservar }: { token: string; turno: TurnoPublico; reservar: string | null }) {
  const [enviando, setEnviando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [listo, setListo] = useState<Listo | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [cambiando, setCambiando] = useState(false);

  async function pedir(cuerpo: Record<string, string>) {
    setEnviando(cuerpo.accion);
    setAviso(null);
    let r: { estado?: string; link?: string } = {};
    try {
      r = await (await fetch(`/api/turnos/${token}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) })).json();
    } catch {
      r = { estado: "error" };
    }
    setEnviando(null);
    if (r.estado === "confirmado" || r.estado === "cancelado") setListo({ estado: r.estado });
    else if (r.estado === "cambiado") setListo({ estado: "cambiado", fecha: cuerpo.fecha, hora: cuerpo.hora, link: r.link ?? "" });
    else setAviso(MENSAJES[r.estado ?? "error"] ?? MENSAJES.error);
    return r.estado;
  }

  const cuando = `${conMayuscula(fechaLarga(turno.fecha))} a las ${turno.hora}`;

  if (listo) {
    return (
      <Marco empresa={turno.empresa}>
        <div role="status" className="space-y-4 rounded-tarjeta border border-marca-borde bg-tarjeta p-6 text-center sm:p-8">
          {listo.estado === "cancelado" ? (
            <CalendarX2 aria-hidden className="mx-auto size-12 text-texto-2" strokeWidth={1.75} />
          ) : (
            <CircleCheck aria-hidden className="mx-auto size-12 text-marca" strokeWidth={1.75} />
          )}
          <h2 className="text-2xl font-semibold">
            {listo.estado === "confirmado"
              ? "¡Gracias! Confirmaste tu turno"
              : listo.estado === "cancelado"
                ? "Tu turno quedó cancelado"
                : "Listo: cambiamos tu turno"}
          </h2>
          <p className="text-lg font-semibold">
            {listo.estado === "cambiado" ? `${conMayuscula(fechaLarga(listo.fecha))} a las ${listo.hora}` : cuando}
            {turno.servicio && <span className="font-normal text-texto-2"> · {turno.servicio}</span>}
          </p>
          <p className="text-texto-2">
            {listo.estado === "confirmado"
              ? "Te esperamos."
              : listo.estado === "cancelado"
                ? "Le avisamos al negocio y el horario quedó libre para otra persona."
                : "Te mandamos la confirmación por mail, con el link nuevo de tu turno."}
          </p>
          {listo.estado === "cancelado" && reservar && (
            <a href={reservar} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
              Sacar otro turno
            </a>
          )}
          {listo.estado === "cambiado" && listo.link && (
            <a href={listo.link} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
              Ver mi turno
            </a>
          )}
        </div>
      </Marco>
    );
  }

  if (turno.cancelado || turno.pasado) {
    return (
      <Marco empresa={turno.empresa}>
        <Mensaje tono="info" titulo={turno.cancelado ? "Este turno está cancelado" : "Este turno ya pasó"}>
          {cuando}
          {turno.servicio && ` · ${turno.servicio}`}.
          {reservar && (
            <>
              {" "}
              <a href={reservar} className="font-semibold text-marca underline underline-offset-4">
                Sacar otro turno
              </a>
            </>
          )}
        </Mensaje>
      </Marco>
    );
  }

  return (
    <Marco empresa={turno.empresa}>
      <div className="space-y-6">
        <div className="space-y-2 rounded-tarjeta border border-borde bg-tarjeta p-5 sm:p-6">
          <p className="flex items-start gap-2 text-lg">
            <CalendarCheck aria-hidden className="mt-1 size-5 shrink-0 text-marca" />
            <span>
              <span className="font-semibold">{cuando}</span>
              {turno.servicio && <span className="text-texto-2"> · {turno.servicio}</span>}
            </span>
          </p>
          {turno.cliente && <p className="text-texto-2">A nombre de {turno.cliente}</p>}
          {turno.confirmado && (
            <p className="flex items-center gap-1.5 text-sm font-semibold text-marca">
              <CircleCheck aria-hidden className="size-4" />
              Ya confirmaste que venís
            </p>
          )}
        </div>

        {aviso && (
          <Mensaje tono="alerta" role="alert">
            {aviso}
          </Mensaje>
        )}

        {!cambiando && !cancelando && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {!turno.confirmado && (
              <Boton cargando={enviando === "confirmar"} onClick={() => pedir({ accion: "confirmar" })} icono={<CircleCheck aria-hidden className="size-4" />}>
                Confirmo que voy
              </Boton>
            )}
            <Boton variante="secundario" onClick={() => setCambiando(true)} icono={<CalendarClock aria-hidden className="size-4" />}>
              Cambiar el día o la hora
            </Boton>
            <Boton variante="fantasma" onClick={() => setCancelando(true)} icono={<CalendarX2 aria-hidden className="size-4" />}>
              Cancelar el turno
            </Boton>
          </div>
        )}

        {cancelando && (
          <div className="space-y-4 rounded-tarjeta border border-error-borde bg-error-suave p-5">
            <p className="font-semibold">¿Seguro que querés cancelar tu turno del {fechaLarga(turno.fecha)} a las {turno.hora}?</p>
            <p className="text-sm text-texto-2">El horario queda libre para otra persona.</p>
            <div className="flex flex-wrap gap-2">
              <Boton variante="peligro" cargando={enviando === "cancelar"} onClick={() => pedir({ accion: "cancelar" })}>
                Sí, cancelarlo
              </Boton>
              <Boton variante="secundario" onClick={() => setCancelando(false)} disabled={enviando === "cancelar"}>
                No, lo mantengo
              </Boton>
            </div>
          </div>
        )}

        {cambiando && (
          <Cambiar
            token={token}
            enviando={enviando === "cambiar"}
            onCambiar={(fecha, hora) => pedir({ accion: "cambiar", fecha, hora })}
            onCancelar={() => setCambiando(false)}
          />
        )}
      </div>
    </Marco>
  );
}

function Cambiar({
  token,
  enviando,
  onCambiar,
  onCancelar,
}: {
  token: string;
  enviando: boolean;
  onCambiar: (fecha: string, hora: string) => Promise<string | undefined>;
  onCancelar: () => void;
}) {
  const [dias, setDias] = useState<DiaLibre[] | null>(null);
  const [error, setError] = useState(false);
  const [fecha, setFecha] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    fetch(`/api/turnos/${token}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((r: { ok: boolean; dias?: DiaLibre[] }) => {
        if (!vigente) return;
        if (!r.ok || !r.dias) return setError(true);
        setError(false);
        setDias(r.dias);
        setFecha((actual) => (actual && r.dias!.some((d) => d.fecha === actual && d.horas.length) ? actual : (r.dias!.find((d) => d.horas.length)?.fecha ?? null)));
      })
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [token, vuelta]);

  const dia = dias?.find((d) => d.fecha === fecha);
  return (
    <div className="space-y-6 rounded-tarjeta border border-borde bg-tarjeta p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Elegí el día y el horario nuevos</h2>
      {error ? (
        <Mensaje tono="error" titulo="No pudimos cargar los horarios">
          Probá de nuevo en un rato.
        </Mensaje>
      ) : !dias ? (
        <p role="status" className="flex items-center gap-2 text-texto-2">
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          Buscando los horarios libres…
        </p>
      ) : !dias.some((d) => d.horas.length) ? (
        <Mensaje tono="info" titulo="No quedan turnos libres por ahora">
          Si no podés venir, cancelalo así el horario queda libre para otra persona.
        </Mensaje>
      ) : (
        <>
          <SelectorDias
            dias={dias}
            fecha={fecha}
            onElegir={(f) => {
              setFecha(f);
              setHora(null);
            }}
          />
          {dia && dia.horas.length > 0 && (
            <fieldset className="min-w-0 space-y-3">
              <legend className="mb-3 font-semibold">Horarios del {fechaLarga(dia.fecha)}</legend>
              <SelectorHoras horas={dia.horas} hora={hora} onElegir={setHora} />
            </fieldset>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Boton
          disabled={!fecha || !hora}
          cargando={enviando}
          onClick={async () => {
            if (!fecha || !hora) return;
            const estado = await onCambiar(fecha, hora);
            if (estado === "ocupado" || estado === "fuera-de-horario") {
              setHora(null);
              setVuelta((v) => v + 1);
            }
          }}
        >
          {fecha && hora ? `Cambiar al ${fechaLarga(fecha)} a las ${hora}` : "Cambiar el turno"}
        </Boton>
        <Boton variante="secundario" onClick={onCancelar} disabled={enviando}>
          Volver
        </Boton>
      </div>
    </div>
  );
}

function Marco({ empresa, children }: { empresa: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-16 pt-8 sm:pt-12">
      <header className="mb-8 space-y-1">
        {empresa && <p className="text-sm font-semibold uppercase tracking-wide text-marca">{empresa}</p>}
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Tu turno</h1>
      </header>
      {children}
    </main>
  );
}
