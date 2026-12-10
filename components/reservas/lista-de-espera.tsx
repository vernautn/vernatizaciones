"use client";

import { useId, useState, type FormEvent } from "react";
import { BellRing, CircleCheck } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, Selector } from "@/components/ui/campo";
import { Mensaje } from "@/components/ui/mensaje";
import type { DiaLibre } from "@/lib/reservas/horarios";
import { conMayuscula, fechaLarga } from "./selector-horario";

/*
  La lista de espera de la página de reservas: quien no encontró horario el
  día que quería deja sus datos y, si alguien cancela un turno de ese día
  desde el link de su mail, le avisamos para que lo reserve (el primero que lo
  reserva se lo queda). Pasa por /api/reservas/<token> con «accion: espera».
*/

const MENSAJES: Record<string, string> = {
  "fecha-invalida": "Elegí uno de los días de la lista.",
  "servicio-invalido": "Arriba, elegí qué te querés hacer.",
  invalido: "Revisá que hayas completado tu nombre y un mail válido.",
  demasiados: "Hiciste muchos pedidos seguidos. Probá de nuevo en unos minutos.",
  "limite-mail": "Con este mail ya te anotaste 3 veces hoy. Si necesitás otra cosa, escribile directamente al negocio.",
  "no-disponible": "Esta página ya no está tomando turnos.",
  error: "No pudimos anotarte. Probá de nuevo en un rato.",
};

export function ListaDeEspera({
  token,
  empresa,
  dias,
  servicio,
  faltaServicio,
  sinTurnos,
}: {
  token: string;
  empresa: string;
  dias: DiaLibre[];
  servicio: string;
  faltaServicio: boolean;
  sinTurnos: boolean;
}) {
  const id = useId();
  // Hoy, si ya no le quedan turnos (por ejemplo, a la noche), no tiene sentido esperar.
  const opciones = dias.filter((d, i) => i > 0 || d.horas.length > 0);
  const [abierta, setAbierta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [anotado, setAnotado] = useState<{ fecha: string; mail: string } | null>(null);

  async function anotar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
        body: JSON.stringify({ ...campos, accion: "espera", servicio }),
      });
      estado = ((await r.json()) as { estado?: string }).estado ?? "error";
    } catch {
      estado = "error";
    }
    setEnviando(false);
    if (estado === "anotado") setAnotado({ fecha: campos.fecha, mail: campos.mail.trim() });
    else setAviso(MENSAJES[estado] ?? MENSAJES.error);
  }

  if (anotado) {
    return (
      <div role="status" className="mt-10 flex gap-3 rounded-tarjeta border border-exito-borde bg-exito-suave p-5">
        <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-exito" />
        <p>
          Listo: estás en la lista de espera del <strong className="font-semibold">{fechaLarga(anotado.fecha)}</strong>. Si se
          libera un turno ese día, te avisamos a {anotado.mail}.
        </p>
      </div>
    );
  }

  if (!abierta) {
    return (
      <div className="mt-10 border-t border-borde pt-6">
        <p className="text-texto-2">
          {sinTurnos ? "¿Querés que te avisemos si se libera un turno?" : "¿No encontrás un horario que te quede bien el día que querés?"}
        </p>
        <Boton variante="secundario" className="mt-3" icono={<BellRing aria-hidden className="size-4" />} onClick={() => setAbierta(true)}>
          Anotarme en la lista de espera
        </Boton>
      </div>
    );
  }

  return (
    <form onSubmit={anotar} className="mt-10 space-y-4 rounded-tarjeta border border-transparent bg-tarjeta p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold">Lista de espera</h2>
        <p className="text-sm text-texto-2">
          Si alguien cancela un turno ese día, te mandamos un mail para que lo reserves. Se lo queda el primero que lo reserva.
        </p>
      </div>
      <Campo id={`${id}-fecha`} etiqueta="¿Qué día querés?">
        <Selector id={`${id}-fecha`} name="fecha" required defaultValue={opciones.find((d) => d.horas.length === 0)?.fecha ?? opciones[0]?.fecha}>
          {opciones.map((d) => (
            <option key={d.fecha} value={d.fecha}>
              {conMayuscula(fechaLarga(d.fecha))}
              {d.horas.length === 0 ? " (sin turnos libres)" : ""}
            </option>
          ))}
        </Selector>
      </Campo>
      <Campo id={`${id}-nombre`} etiqueta="Nombre y apellido">
        <Entrada id={`${id}-nombre`} name="nombre" required maxLength={120} autoComplete="name" />
      </Campo>
      <Campo id={`${id}-mail`} etiqueta="Mail" ayuda="Te avisamos acá si se libera un turno.">
        <Entrada id={`${id}-mail`} name="mail" type="email" required maxLength={200} autoComplete="email" aria-describedby={`${id}-mail-ayuda`} />
      </Campo>
      <Campo id={`${id}-telefono`} etiqueta="Teléfono" opcional>
        <Entrada id={`${id}-telefono`} name="telefono" type="tel" maxLength={40} autoComplete="tel" />
      </Campo>
      {/* Trampa para robots (ver app/api/reservas): una persona no lo ve y lo deja vacío. */}
      <input name="sitio_web" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px opacity-0" />
      {aviso && (
        <Mensaje tono="alerta" role="alert">
          {aviso}
        </Mensaje>
      )}
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" cargando={enviando}>
          {enviando ? "Anotándote…" : "Anotarme"}
        </Boton>
        <Boton variante="fantasma" onClick={() => setAbierta(false)}>
          Cancelar
        </Boton>
      </div>
      <p className="text-xs text-texto-2">
        Tus datos los recibe {empresa || "el negocio"} solo para avisarte si se libera un turno.
      </p>
    </form>
  );
}
