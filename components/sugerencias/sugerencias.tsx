"use client";

import { useId, useState } from "react";
import { Send } from "lucide-react";
import Link from "next/link";
import { Boton } from "@/components/ui/boton";
import { AreaTexto } from "@/components/ui/campo";
import { Insignia } from "@/components/ui/insignia";
import { useNotificar } from "@/components/ui/notificaciones";
import { EncabezadoPagina, Tarjeta } from "@/components/ui/tarjeta";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { acciones, useEstado, type PedidoAutomatizacion } from "@/lib/datos";
import { fechaLarga } from "@/lib/formato";

const ESTADOS: Record<PedidoAutomatizacion["estado"], { texto: string; tono: "marca" | "exito" | "neutro" | "alerta" }> = {
  recibido: { texto: "Recibido", tono: "neutro" },
  en_estudio: { texto: "Lo estamos estudiando", tono: "alerta" },
  planificada: { texto: "Planificada", tono: "marca" },
  hecha: { texto: "Ya está disponible", tono: "exito" },
  descartada: { texto: "No la vamos a hacer por ahora", tono: "neutro" },
};

/**
 * Las automatizaciones que la empresa quiere que agreguemos: las pide acá (o
 * desde el asistente) y ve en qué está cada pedido. Solo ve los suyos.
 */
export function PedidosAutomatizaciones() {
  const estado = useEstado();
  const notificar = useNotificar();
  const idTexto = useId();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const r = await acciones.pedirAutomatizacion(texto, "manual");
    setEnviando(false);
    if (r.ok) {
      setTexto("");
      notificar("Listo, recibimos tu pedido.");
    } else notificar(r.error, "error");
  }

  const pedidos = estado.pedidosAutomatizacion;
  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="¿Qué automatización te gustaría que agreguemos?"
        descripcion="Contanos qué tarea te gustaría dejar de hacer a mano. Leemos todos los pedidos y con ellos elegimos las próximas automatizaciones."
      />
      <Tarjeta>
        <form onSubmit={enviar} className="space-y-3">
          <label htmlFor={idTexto} className="block text-sm font-semibold">
            Tu pedido
          </label>
          <AreaTexto
            id={idTexto}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            maxLength={1500}
            placeholder="Por ejemplo: que cuando se vence una factura de un proveedor me llegue un WhatsApp."
            aria-describedby={`${idTexto}-ayuda`}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id={`${idTexto}-ayuda`} className="text-sm text-texto-2">
              Solo lo ven tu empresa y el equipo de vernatizaciones. Si querés ver si ya existe, probá antes el asistente de <Link href="/automatizaciones" className="font-semibold text-marca underline-offset-4 hover:underline">Automatizaciones</Link>.
            </p>
            <Boton type="submit" cargando={enviando} disabled={texto.trim().length < 10} icono={<Send aria-hidden className="size-4" />}>
              {enviando ? "Mandando…" : "Mandar pedido"}
            </Boton>
          </div>
        </form>
      </Tarjeta>

      {pedidos.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xl font-bold">Lo que nos pediste</h2>
          <ul className="space-y-3">
            {pedidos.map((p) => {
              const e = ESTADOS[p.estado] ?? ESTADOS.recibido;
              const resuelta = p.automatizacion ? obtenerAutomatizacion(p.automatizacion) : undefined;
              return (
                <li key={p.id} className="space-y-2 rounded-tarjeta border border-transparent bg-tarjeta p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Insignia tono={e.tono}>{e.texto}</Insignia>
                    <span className="text-sm text-texto-2">
                      {fechaLarga(p.creadoEl)}
                      {p.origen === "asistente" && " · desde el asistente"}
                    </span>
                  </div>
                  <p className="whitespace-pre-line">{p.texto}</p>
                  {p.respuesta && (
                    <p className="rounded-control bg-fondo px-3 py-2 text-sm">
                      <span className="font-semibold">Te respondimos: </span>
                      {p.respuesta}
                    </p>
                  )}
                  {resuelta && (
                    <Link href={`/automatizaciones/${resuelta.slug}/configurar`} className="inline-block text-sm font-semibold text-marca underline-offset-4 hover:underline">
                      Ver «{resuelta.titulo}»
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
