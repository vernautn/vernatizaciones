"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Send, Sparkles } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { Tarjeta } from "@/components/ui/tarjeta";
import { textoDelPedido } from "@/lib/asistente/recomendar";
import { obtenerAutomatizacion, type AutomatizacionCatalogo } from "@/lib/catalogo";
import { acciones, activaDe, useEstado, type RecomendacionAsistente } from "@/lib/datos";
import { IconoAutomatizacion } from "./iconos";

/*
  «Contanos qué querés automatizar»: la empresa escribe con sus palabras y el
  asistente le propone automatizaciones del catálogo (no inventa otras). Si el
  catálogo no alcanza, ofrece mandar lo que falta como pedido: solo se guarda
  si la persona lo confirma.
*/
export function Asistente({ onElegir }: { onElegir: (auto: AutomatizacionCatalogo) => void }) {
  const estado = useEstado();
  const notificar = useNotificar();
  const idTexto = useId();
  const [texto, setTexto] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState("");
  const [rec, setRec] = useState<{ pregunta: string; r: RecomendacionAsistente } | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [pedido, setPedido] = useState(false);

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    setBuscando(true);
    setError("");
    setPedido(false);
    const r = await acciones.recomendarAutomatizaciones(texto);
    setBuscando(false);
    if (!r.ok) {
      setError(r.error);
      setRec(null);
      return;
    }
    if (r.recomendacion) setRec({ pregunta: texto, r: r.recomendacion });
  }

  async function pedir() {
    if (!rec) return;
    setPidiendo(true);
    const r = await acciones.pedirAutomatizacion(textoDelPedido(rec.pregunta, rec.r), "asistente");
    setPidiendo(false);
    if (r.ok) {
      setPedido(true);
      notificar("Listo, recibimos tu pedido. Lo ves en «Pedí una automatización».");
    } else notificar(r.error, "error");
  }

  const sugeridas = (rec?.r.sugerencias ?? [])
    .map((s) => ({ ...s, auto: obtenerAutomatizacion(s.slug) }))
    .filter((s): s is typeof s & { auto: AutomatizacionCatalogo } => Boolean(s.auto));

  return (
    <div className="space-y-4">
      <form onSubmit={buscar} className="space-y-3">
        <div className="flex flex-col gap-2 rounded-[22px] bg-tarjeta p-2.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-marca sm:flex-row">
          <label htmlFor={idTexto} className="sr-only">
            Contanos qué querés automatizar
          </label>
          <input
            id={idTexto}
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={1000}
            placeholder="Anotar los pagos que me entran…"
            aria-describedby={`${idTexto}-ayuda`}
            className="min-h-13 min-w-0 flex-1 rounded-2xl bg-transparent px-4 text-base placeholder:text-texto-2 sm:text-lg focus-visible:outline-none"
          />
          <Boton
            type="submit"
            cargando={buscando}
            disabled={texto.trim().length < 10}
            icono={<Sparkles aria-hidden className="size-4" />}
            className="min-h-13 px-6"
          >
            {buscando ? "Buscando…" : "Buscar con IA"}
          </Boton>
        </div>
        <p id={`${idTexto}-ayuda`} className="px-1 text-[0.9375rem] text-texto-2">
          Te proponemos las que te sirven. La IA se puede equivocar: revisá lo que hace cada una. ¿Querés algo que no está?{" "}
          <Link href="/sugerencias" className="font-semibold text-marca underline underline-offset-4">
            Pedinos una automatización
          </Link>
          .
        </p>
      </form>

      {error && (
        <Mensaje tono="alerta" titulo="No pudimos buscar">
          {error}
        </Mensaje>
      )}

      {rec && (
        <Tarjeta className="space-y-4" aria-live="polite">
          {rec.r.entendido && (
            <p className="text-sm text-texto-2">
              Entendimos: <span className="text-texto">{rec.r.entendido}</span>
            </p>
          )}

          {sugeridas.length > 0 && (
            <ul className="space-y-3">
              {sugeridas.map(({ slug, motivo, auto }) => {
                const activa = activaDe(estado, auto.slug);
                return (
                  <li key={slug} className="flex flex-col gap-3 rounded-control border border-borde p-4 sm:flex-row sm:items-center">
                    <IconoAutomatizacion nombre={auto.icono} />
                    <div className="flex-1 space-y-0.5">
                      <p className="font-semibold">{auto.titulo}</p>
                      <p className="text-sm text-texto-2">{motivo || auto.beneficio}</p>
                    </div>
                    <Boton
                      variante={activa ? "secundario" : "primario"}
                      onClick={() => onElegir(auto)}
                      icono={<ArrowRight aria-hidden className="size-4" />}
                    >
                      {activa ? "Ver la configuración" : "Configurar"}
                    </Boton>
                  </li>
                );
              })}
            </ul>
          )}

          {rec.r.cubre !== "si" && (
            <Mensaje
              tono="info"
              titulo={sugeridas.length ? "Hay una parte que todavía no hacemos" : "Esto todavía no lo hacemos"}
              acciones={
                pedido ? undefined : (
                  <Boton variante="secundario" cargando={pidiendo} onClick={pedir} icono={<Send aria-hidden className="size-4" />}>
                    Pedir esta automatización
                  </Boton>
                )
              }
            >
              {pedido ? (
                <>
                  Recibimos tu pedido. Lo ves, con lo que te contestemos, en{" "}
                  <Link href="/sugerencias" className="font-semibold text-marca underline-offset-4 hover:underline">
                    Pedí una automatización
                  </Link>
                  .
                </>
              ) : (
                `${rec.r.falta ? `${rec.r.falta.replace(/\.$/, "")}. ` : ""}Si nos lo pedís, lo tenemos en cuenta para las próximas automatizaciones.`
              )}
            </Mensaje>
          )}
        </Tarjeta>
      )}
    </div>
  );
}
