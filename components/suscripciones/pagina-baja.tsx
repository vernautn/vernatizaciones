"use client";

import { useState } from "react";
import { MailCheck, MailX } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import type { Suscripcion } from "@/lib/suscripciones/servidor";

/*
  Dejar de recibir los mails promocionales de una empresa (campañas,
  cumpleaños, pedidos de reseña…). Los mails de lo que la persona pidió (un
  turno, un pedido, un presupuesto) siguen llegando. La ven los clientes de
  la empresa: sin la marca de la plataforma.
*/

export function PaginaBaja({ suscripcion }: { suscripcion: Suscripcion }) {
  const [dadoDeBaja, setDadoDeBaja] = useState(suscripcion.dadoDeBaja);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(false);
  const [cambio, setCambio] = useState(false);
  const empresa = suscripcion.empresa || "este negocio";

  async function cambiar(baja: boolean) {
    setEnviando(true);
    setError(false);
    try {
      const r = await fetch(`/api/bajas/${suscripcion.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ baja }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setDadoDeBaja(baja);
      setCambio(true);
    } catch {
      setError(true);
    }
    setEnviando(false);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-12">
      <header className="space-y-1">
        {suscripcion.empresa && <p className="text-sm font-semibold uppercase tracking-wide text-marca">{suscripcion.empresa}</p>}
        <h1 className="text-3xl font-semibold leading-tight">
          {dadoDeBaja ? "No te vamos a mandar más mails promocionales" : "¿Querés dejar de recibir nuestros mails?"}
        </h1>
      </header>

      {dadoDeBaja ? (
        <div role={cambio ? "status" : undefined} className="space-y-4">
          <p className="flex gap-2 text-texto-2">
            <MailX aria-hidden className="mt-0.5 size-5 shrink-0 text-texto-2" />
            <span>
              {cambio ? "Listo: " : ""}
              {suscripcion.mailVisible} ya no recibe novedades, saludos ni pedidos de opinión de {empresa}. Si tenés un turno, un pedido o
              un presupuesto, los avisos de eso te siguen llegando.
            </span>
          </p>
          <Boton variante="secundario" cargando={enviando} onClick={() => cambiar(false)}>
            Me arrepentí: quiero volver a recibirlos
          </Boton>
        </div>
      ) : (
        <div role={cambio ? "status" : undefined} className="space-y-4">
          <p className="text-texto-2">
            {cambio ? "Listo: vas a volver a recibirlos. " : ""}
            Vas a dejar de recibir en {suscripcion.mailVisible} las novedades, saludos y pedidos de opinión de {empresa}. Si tenés un
            turno, un pedido o un presupuesto, los avisos de eso te siguen llegando.
          </p>
          <Boton cargando={enviando} onClick={() => cambiar(true)} icono={<MailX aria-hidden className="size-4" />}>
            Sí, no quiero recibir más mails
          </Boton>
        </div>
      )}

      {error && (
        <Mensaje tono="error" role="alert">
          No pudimos guardar el cambio. Probá de nuevo en un rato.
        </Mensaje>
      )}
      {!dadoDeBaja && !cambio && (
        <p className="flex items-center gap-1.5 text-xs text-texto-2">
          <MailCheck aria-hidden className="size-4" />
          Si no hacés nada, todo sigue como está.
        </p>
      )}
    </main>
  );
}
