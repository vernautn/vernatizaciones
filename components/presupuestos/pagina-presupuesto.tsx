"use client";

import { useId, useState } from "react";
import { CircleCheck, CircleX, Clock, FileText } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { AreaTexto, Campo } from "@/components/ui/campo";
import { Mensaje } from "@/components/ui/mensaje";
import { pesos } from "@/lib/formato";
import type { EstadoPresupuesto, PresupuestoPublico } from "@/lib/presupuestos/servidor";

/*
  La página de un presupuesto («Presupuestos»): la ve el cliente de la empresa
  desde el link del mail, no la empresa (sin la marca de la plataforma). Puede
  aceptarlo o rechazarlo, con un comentario; la respuesta pasa por
  /api/presupuestos/<token> y queda en la planilla de la empresa.
*/

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
/** «8 de noviembre de 2026» (las fechas llegan como AAAA-MM-DD). */
function fechaTexto(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}` : "";
}

const MENSAJES: Record<string, string> = {
  "ya-respondido": "Este presupuesto ya tenía una respuesta. Si querés cambiarla, respondé el mail en que te llegó.",
  vencido: "Este presupuesto venció. Si todavía te interesa, respondé el mail y te mandan uno nuevo.",
  "en-revision": "Este presupuesto se está actualizando. Probá de nuevo en un rato.",
  "no-disponible": "Este presupuesto ya no está disponible.",
  invalido: "Elegí si lo aceptás o lo rechazás.",
  demasiados: "Hiciste muchos pedidos seguidos. Probá de nuevo en unos minutos.",
  error: "No pudimos guardar tu respuesta. Probá de nuevo en un rato.",
};

export function PaginaPresupuesto({ token, presupuesto }: { token: string; presupuesto: PresupuestoPublico }) {
  const id = useId();
  const [estado, setEstado] = useState<EstadoPresupuesto>(presupuesto.estado);
  const [enviando, setEnviando] = useState<"aceptar" | "rechazar" | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [comentario, setComentario] = useState("");
  const [respondioRecien, setRespondioRecien] = useState(false);

  const p = presupuesto;
  const nombre = p.cliente.split(/\s+/)[0] ?? "";
  const conPrecios = p.items.some((i) => i.subtotal !== null);

  async function responder(respuesta: "aceptar" | "rechazar") {
    setEnviando(respuesta);
    setAviso(null);
    let resultado = "error";
    try {
      const r = await fetch(`/api/presupuestos/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ respuesta, comentario, sitio_web: "" }),
      });
      resultado = ((await r.json()) as { estado?: string }).estado ?? "error";
    } catch {
      resultado = "error";
    }
    setEnviando(null);
    if (resultado === "aceptado" || resultado === "rechazado") {
      setEstado(resultado);
      setRespondioRecien(true);
      return;
    }
    if (resultado === "vencido") setEstado("vencido");
    setAviso(MENSAJES[resultado] ?? MENSAJES.error);
  }

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-16 pt-8 sm:pt-12">
      <header className="mb-8 space-y-1">
        {p.empresa && <p className="text-sm font-semibold uppercase tracking-wide text-marca">{p.empresa}</p>}
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Presupuesto N° {p.numero}</h1>
        <p className="text-texto-2">
          {nombre ? `Para ${p.cliente}` : "Tu presupuesto"}
          {p.fecha && ` · del ${fechaTexto(p.fecha)}`}
        </p>
      </header>

      <section aria-labelledby={`${id}-detalle`} className="rounded-tarjeta border border-borde bg-tarjeta p-5 sm:p-6">
        <h2 id={`${id}-detalle`} className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <FileText aria-hidden className="size-5 text-marca" strokeWidth={1.75} />
          Detalle
        </h2>
        <ul className="divide-y divide-borde">
          {p.items.map((item, i) => (
            <li key={i} className="flex items-baseline justify-between gap-4 py-2.5">
              <span>
                <span className="font-semibold tabular-nums">{item.cantidad}</span> × {item.producto}
                {conPrecios && item.precio !== null && item.cantidad !== 1 && (
                  <span className="text-sm text-texto-2"> ({pesos(item.precio)} c/u)</span>
                )}
              </span>
              {item.subtotal !== null && <span className="shrink-0 tabular-nums">{pesos(item.subtotal)}</span>}
            </li>
          ))}
        </ul>
        {p.total !== null && (
          <p className="mt-4 flex items-baseline justify-between gap-4 border-t border-borde pt-4 text-lg font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{pesos(p.total)}</span>
          </p>
        )}
        {p.vence && estado === "pendiente" && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-texto-2">
            <Clock aria-hidden className="size-4" />
            Válido hasta el {fechaTexto(p.vence)}.
          </p>
        )}
      </section>

      <div className="mt-6 space-y-4">
        {estado === "pendiente" && (
          <>
            {aviso && (
              <Mensaje tono="alerta" role="alert">
                {aviso}
              </Mensaje>
            )}
            <Campo
              id={`${id}-comentario`}
              etiqueta="¿Querés agregar algo?"
              opcional
              ayuda="Por ejemplo, cuándo te queda cómodo recibirlo. Lo lee la empresa."
            >
              <AreaTexto
                id={`${id}-comentario`}
                aria-describedby={`${id}-comentario-ayuda`}
                maxLength={500}
                rows={3}
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
              />
            </Campo>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Boton onClick={() => responder("aceptar")} cargando={enviando === "aceptar"} disabled={enviando !== null}>
                {enviando === "aceptar" ? "Enviando…" : "Aceptar el presupuesto"}
              </Boton>
              <Boton
                variante="secundario"
                onClick={() => responder("rechazar")}
                cargando={enviando === "rechazar"}
                disabled={enviando !== null}
              >
                {enviando === "rechazar" ? "Enviando…" : "No, gracias"}
              </Boton>
            </div>
            <p className="text-xs text-texto-2">
              Tu respuesta le llega a {p.empresa || "la empresa"}, que se va a comunicar con vos para seguir.
            </p>
          </>
        )}

        {estado === "aceptado" && (
          <Mensaje tono="exito" titulo={respondioRecien ? `¡Gracias${nombre ? `, ${nombre}` : ""}! Aceptaste el presupuesto` : "Aceptaste este presupuesto"}>
            {respondioRecien
              ? `${p.empresa || "La empresa"} ya recibió tu respuesta y se va a comunicar con vos para coordinar.`
              : `Ya le avisamos a ${p.empresa || "la empresa"}${p.respondido ? ` (el ${fechaTexto(p.respondido)})` : ""}.`}
          </Mensaje>
        )}
        {estado === "rechazado" && (
          <div role="status" className="flex items-start gap-3 rounded-tarjeta border border-borde bg-tarjeta p-4">
            <CircleX aria-hidden className="mt-0.5 size-5 shrink-0 text-texto-2" />
            <p>
              {respondioRecien
                ? `Listo, le avisamos a ${p.empresa || "la empresa"} que no lo vas a tomar. ¡Gracias por responder!`
                : `Respondiste que no a este presupuesto${p.respondido ? ` (el ${fechaTexto(p.respondido)})` : ""}.`}
            </p>
          </div>
        )}
        {estado === "vencido" && (
          <Mensaje tono="info" titulo="Este presupuesto venció">
            {aviso ?? "Si todavía te interesa, respondé el mail en que te llegó y te mandan uno actualizado."}
          </Mensaje>
        )}
        {estado === "en-revision" && (
          <Mensaje tono="info" titulo="Este presupuesto se está actualizando">
            Probá abrir el link de nuevo en un rato.
          </Mensaje>
        )}
        {respondioRecien && estado === "aceptado" && (
          <p className="flex items-center gap-1.5 text-sm text-texto-2">
            <CircleCheck aria-hidden className="size-4 text-marca" />
            Podés cerrar esta página.
          </p>
        )}
      </div>
    </main>
  );
}
