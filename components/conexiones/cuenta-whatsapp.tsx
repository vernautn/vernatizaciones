"use client";

import { useId, useState } from "react";
import { MessageCircle, MessagesSquare, Pencil, Plug, Unplug } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, describirCampo } from "@/components/ui/campo";
import { InsigniaConexion } from "./estado-cuenta";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { Tarjeta } from "@/components/ui/tarjeta";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { acciones, type EstadoApp } from "@/lib/datos";
import { fechaLarga } from "@/lib/formato";
import { DialogoDesconectar } from "./dialogo-desconectar";
import { UsoDeLaCuenta } from "./uso-cuenta";

/*
  Por ahora el número se conecta pegando dos datos de Meta for Developers.
  Para clientes reales va a ser el «registro insertado» de Meta: un botón,
  como Google y Mercado Pago (etapa 7).
*/
export function CuentaWhatsApp({ estado }: { estado: EstadoApp }) {
  const notificar = useNotificar();
  const id = useId();
  const [formulario, setFormulario] = useState(false);
  const [numeroId, setNumeroId] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [desconectando, setDesconectando] = useState(false);
  const { whatsapp } = estado;
  // Conectado, el formulario sirve para cambiar el token o el número sin desconectar.
  const editando = whatsapp.conectada;

  function abrirFormulario() {
    setNumeroId(whatsapp.numeroId ?? "");
    setToken("");
    setError(null);
    setFormulario(true);
  }

  async function conectar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setConectando(true);
    const r = await acciones.conectarWhatsApp({ numeroId, token });
    setConectando(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setFormulario(false);
    setNumeroId("");
    setToken("");
    notificar(editando ? "Listo, actualizamos los datos de tu WhatsApp." : "Listo, tu WhatsApp quedó conectado.");
  }

  async function desconectar() {
    setDesconectando(true);
    const r = await acciones.desconectarWhatsApp();
    setDesconectando(false);
    setConfirmando(false);
    if (r.ok) notificar("Desconectamos tu WhatsApp.");
    else notificar(r.error, "error");
  }

  return (
    <Tarjeta className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca">
          <MessageCircle className="size-6" strokeWidth={1.75} />
        </span>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold">WhatsApp</h2>
            <InsigniaConexion conectada={whatsapp.conectada} vencida={Boolean(whatsapp.vencidaEl)} conectado="Conectado" />
          </div>
          <p className="text-texto-2">
            {whatsapp.conectada && whatsapp.vencidaEl ? (
              <>
                Meta dejó de aceptar el token de tu WhatsApp el {fechaLarga(whatsapp.vencidaEl)}. Tocá «Cambiar datos»
                y pegá un token nuevo: las respuestas siguen como antes.
              </>
            ) : whatsapp.conectada ? (
              <>
                Conectado el número <strong className="font-semibold text-texto">{whatsapp.numero}</strong>
                {whatsapp.conectadaEl && <> desde el {fechaLarga(whatsapp.conectadaEl)}</>}.
              </>
            ) : (
              "El número de WhatsApp de tu negocio. Lo necesita «Respuestas automáticas con IA por WhatsApp»."
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {whatsapp.conectada ? (
            <>
              {!formulario && (
                <Boton
                  variante={whatsapp.vencidaEl ? "primario" : "secundario"}
                  onClick={abrirFormulario}
                  icono={<Pencil aria-hidden className="size-4" />}
                >
                  Cambiar datos
                </Boton>
              )}
              <Boton variante="secundario" onClick={() => setConfirmando(true)} icono={<Unplug aria-hidden className="size-4" />}>
                Desconectar
              </Boton>
            </>
          ) : (
            !formulario && (
              <Boton onClick={abrirFormulario} icono={<Plug aria-hidden className="size-4" />}>
                Conectar WhatsApp
              </Boton>
            )
          )}
        </div>
      </div>

      {formulario && (
        <form onSubmit={conectar} className="space-y-4 rounded-control border border-borde bg-fondo p-4" noValidate>
          <p className="text-sm text-texto-2">
            {editando ? (
              <>
                Cambiá el número o pegá un token nuevo (por ejemplo, uno que no vence). El token anterior no lo mostramos:
                hay que pegarlo de nuevo aunque no cambie. Tus automatizaciones siguen funcionando mientras tanto.
              </>
            ) : (
              <>
                En <strong className="font-semibold text-texto">Meta for Developers</strong>, entrá a tu app y andá a{" "}
                <strong className="font-semibold text-texto">WhatsApp → Configuración de la API</strong>. Copiá de ahí estos dos datos.
              </>
            )}
          </p>
          <Campo id={`${id}-numero`} etiqueta="Identificador del número de teléfono" ayuda="Son solo números, por ejemplo 123456789012345.">
            <Entrada
              id={`${id}-numero`}
              inputMode="numeric"
              autoComplete="off"
              value={numeroId}
              onChange={(e) => setNumeroId(e.target.value)}
              aria-describedby={describirCampo(`${id}-numero`, true)}
              required
            />
          </Campo>
          <Campo id={`${id}-token`} etiqueta="Token de acceso" ayuda="Empieza con «EAA». Lo guardamos cifrado y solo lo usamos para responder tus mensajes.">
            <Entrada
              id={`${id}-token`}
              type="password"
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              aria-describedby={describirCampo(`${id}-token`, true)}
              required
            />
          </Campo>
          {error && (
            <Mensaje tono="error" role="alert" titulo={editando ? "No se pudieron guardar los cambios" : "No se pudo conectar"}>
              {error}
            </Mensaje>
          )}
          <div className="flex flex-wrap gap-3">
            <Boton type="submit" cargando={conectando} icono={<Plug aria-hidden className="size-4" />}>
              {conectando ? (editando ? "Guardando…" : "Conectando…") : editando ? "Guardar cambios" : "Conectar"}
            </Boton>
            <Boton variante="fantasma" type="button" onClick={() => setFormulario(false)}>
              Cancelar
            </Boton>
          </div>
        </form>
      )}

      <UsoDeLaCuenta estado={estado} cuenta="whatsapp" conectada={whatsapp.conectada} />
      <div className="border-t border-borde pt-5">
        <h3 className="text-sm font-semibold">Para qué lo usamos</h3>
        <p className="mt-3 flex gap-3 text-sm text-texto-2">
          <MessagesSquare aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
          <span>
            Recibir los mensajes que te mandan tus clientes y responderlos con la información de tu negocio.
            Solo respondemos a quien te escribe: nunca mandamos mensajes por nuestra cuenta.
          </span>
        </p>
      </div>

      <DialogoDesconectar
        cuenta="WhatsApp"
        abierto={confirmando}
        cargando={desconectando}
        dependientes={estado.activas.filter(
          (a) => a.estado === "activa" && obtenerAutomatizacion(a.tipo)?.requiereWhatsApp,
        )}
        onConfirmar={desconectar}
        onCancelar={() => setConfirmando(false)}
      />
    </Tarjeta>
  );
}
