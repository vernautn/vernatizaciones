"use client";

import { useId, useState, type FormEvent } from "react";
import { CircleAlert, CircleCheck, Clock, Search, Undo2 } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { AreaTexto, Campo, Entrada, describirCampo } from "@/components/ui/campo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { acciones, type AutomatizacionActiva, type Devolucion, type EstadoApp, type PagoDevolvible } from "@/lib/datos";
import { haceCuanto, pesos } from "@/lib/formato";
import { useAhora } from "@/lib/use-ahora";

/** «1.500,50», «$ 1500» o «1500.5» → 1500.5 (null si no es un monto). */
function leerMonto(texto: string) {
  let t = texto.replace(/[$\s]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return t && Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

const ESTADO: Record<Devolucion["estado"], string> = {
  pendiente: "Falta aprobarla",
  en_curso: "Haciéndose",
  hecha: "Devuelta",
  rechazada: "Rechazada",
  error: "No se pudo",
};

/**
 * Devoluciones con aprobación («Devoluciones de Mercado Pago»): se busca el
 * pago, se pide la devolución y alguien la aprueba. Nada se devuelve solo.
 */
export function DevolucionesMercadoPago({ estado, activa }: { estado: EstadoApp; activa: AutomatizacionActiva }) {
  const notificar = useNotificar();
  const ahora = useAhora();
  const id = useId();
  const [numero, setNumero] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState("");
  const [pago, setPago] = useState<PagoDevolvible | null>(null);
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [errorMonto, setErrorMonto] = useState("");
  const [pidiendo, setPidiendo] = useState(false);
  const [paraAprobar, setParaAprobar] = useState<Devolucion | null>(null);
  const [trabajando, setTrabajando] = useState<string | null>(null);

  const abiertas = estado.devoluciones.filter((d) => ["pendiente", "en_curso", "error"].includes(d.estado));
  const resueltas = estado.devoluciones.filter((d) => d.estado === "hecha" || d.estado === "rechazada").slice(0, 5);

  if (activa.estado !== "activa") {
    return (
      <p className="mt-5 border-t border-borde pt-4 text-sm text-texto-2">
        Para pedir o aprobar devoluciones, primero reanudala.
      </p>
    );
  }

  async function buscar(e: FormEvent) {
    e.preventDefault();
    setErrorBusqueda("");
    setPago(null);
    setBuscando(true);
    const r = await acciones.verPagoParaDevolver(numero);
    setBuscando(false);
    if (!r.ok || !r.pago) {
      setErrorBusqueda(r.ok ? "No encontramos ese pago." : r.error);
      return;
    }
    setPago(r.pago);
    setMonto(pesos(r.pago.devolvible).replace("$ ", ""));
    setMotivo("");
    setErrorMonto("");
  }

  async function pedir(e: FormEvent) {
    e.preventDefault();
    if (!pago) return;
    const valor = leerMonto(monto);
    if (valor === null || valor > pago.devolvible) {
      setErrorMonto(`Poné un monto entre $ 0,01 y ${pesos(pago.devolvible)}.`);
      return;
    }
    setErrorMonto("");
    setPidiendo(true);
    const r = await acciones.pedirDevolucion({ pagoId: pago.id, monto: valor, motivo });
    setPidiendo(false);
    if (!r.ok) {
      notificar(r.error, "error");
      return;
    }
    notificar("Quedó pedida. Todavía no se devolvió nada: falta que alguien la apruebe.");
    setPago(null);
    setNumero("");
  }

  async function aprobar() {
    if (!paraAprobar) return;
    setTrabajando(paraAprobar.id);
    const r = await acciones.aprobarDevolucion(paraAprobar.id);
    setTrabajando(null);
    setParaAprobar(null);
    if (r.ok) notificar(`Listo: Mercado Pago devolvió ${pesos(paraAprobar.monto)}.`);
    else notificar(r.error, "error");
  }

  async function rechazar(d: Devolucion) {
    setTrabajando(d.id);
    const r = await acciones.rechazarDevolucion(d.id);
    setTrabajando(null);
    if (r.ok) notificar("Rechazaste el pedido: no se devolvió nada.");
    else notificar(r.error, "error");
  }

  const idNumero = `${id}-numero`;
  const idMonto = `${id}-monto`;
  const idMotivo = `${id}-motivo`;
  const ayudaMonto = pago ? `Se puede devolver hasta ${pesos(pago.devolvible)}.` : "";

  return (
    <div className="mt-5 space-y-6 border-t border-borde pt-4 text-sm">
      <div className="space-y-3">
        <p className="font-semibold">Pedir una devolución</p>
        <p className="text-texto-2">
          Buscá el pago por su número de operación de Mercado Pago. Pedirla no devuelve nada: después alguien de tu
          empresa la tiene que aprobar.
        </p>
        <form onSubmit={buscar} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Campo id={idNumero} etiqueta="Número de operación" error={errorBusqueda} className="flex-1">
            <Entrada
              id={idNumero}
              inputMode="numeric"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              placeholder="184549317391"
              aria-invalid={Boolean(errorBusqueda)}
              aria-describedby={describirCampo(idNumero, undefined, errorBusqueda)}
              required
            />
          </Campo>
          <Boton type="submit" variante="secundario" cargando={buscando} icono={<Search aria-hidden className="size-4" />}>
            Buscar el pago
          </Boton>
        </form>

        {pago && (
          <form onSubmit={pedir} className="space-y-3 rounded-control border border-borde bg-fondo p-4">
            <p>
              <span className="font-semibold">{pago.cliente || "Cliente sin nombre"}</span>
              <span className="text-texto-2">
                {" "}
                · {pesos(pago.monto)} · {pago.medio} · {pago.fecha}
                {pago.devuelto > 0 && ` · ya se devolvieron ${pesos(pago.devuelto)}`}
              </span>
            </p>
            {pago.descripcion && <p className="text-texto-2">{pago.descripcion}</p>}
            <Campo id={idMonto} etiqueta="Monto a devolver" ayuda={ayudaMonto} error={errorMonto}>
              <Entrada
                id={idMonto}
                inputMode="decimal"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                aria-invalid={Boolean(errorMonto)}
                aria-describedby={describirCampo(idMonto, ayudaMonto, errorMonto)}
                required
              />
            </Campo>
            <Campo id={idMotivo} etiqueta="Motivo" opcional>
              <AreaTexto id={idMotivo} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} className="min-h-20" />
            </Campo>
            <Boton type="submit" cargando={pidiendo} icono={<Undo2 aria-hidden className="size-4" />}>
              Pedir la devolución
            </Boton>
          </form>
        )}
      </div>

      {abiertas.length > 0 && (
        <div className="space-y-3">
          <p className="font-semibold">Para aprobar</p>
          <ul className="divide-y divide-borde rounded-control border border-borde">
            {abiertas.map((d) => (
              <li key={d.id} className="space-y-2 p-3">
                <p>
                  <span className="font-semibold">{pesos(d.monto)}</span> a {d.cliente || "un cliente"}
                  <span className="text-texto-2">
                    {" "}
                    · operación {d.pagoId} (pagó {pesos(d.montoPago)})
                  </span>
                </p>
                <p className="text-texto-2">
                  La pidió {d.pedidaPor ?? "alguien de tu empresa"}
                  {ahora !== null && ` ${haceCuanto(d.pedidaEl, ahora)}`}
                  {d.motivo && `: «${d.motivo}»`}
                </p>
                {d.estado !== "pendiente" && d.resultado && (
                  <p className="flex gap-1.5">
                    {d.estado === "error" ? (
                      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-error" />
                    ) : (
                      <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-alerta" />
                    )}
                    <span>{d.resultado}</span>
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Boton
                    variante="peligro"
                    onClick={() => setParaAprobar(d)}
                    cargando={trabajando === d.id}
                    aria-label={`Aprobar y devolver ${pesos(d.monto)} a ${d.cliente || "un cliente"}`}
                  >
                    {d.estado === "pendiente" ? "Aprobar y devolver" : "Volver a intentar"}
                  </Boton>
                  {d.estado === "pendiente" && (
                    <Boton variante="secundario" onClick={() => rechazar(d)} disabled={trabajando === d.id}>
                      Rechazar
                    </Boton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {resueltas.length > 0 && (
        <div className="space-y-3">
          <p className="font-semibold">Últimas resueltas</p>
          <ul className="space-y-2">
            {resueltas.map((d) => (
              <li key={d.id} className="flex gap-2">
                {d.estado === "hecha" ? (
                  <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-exito" />
                ) : (
                  <Undo2 aria-hidden className="mt-0.5 size-4 shrink-0 text-texto-2" />
                )}
                <span>
                  <span className="font-medium">{ESTADO[d.estado]}:</span> {pesos(d.monto)} a {d.cliente || "un cliente"}{" "}
                  <span className="text-texto-2">
                    (operación {d.pagoId}
                    {d.resueltaPor && `, ${d.estado === "hecha" ? "aprobó" : "rechazó"} ${d.resueltaPor}`}
                    {d.resueltaEl && ahora !== null && ` ${haceCuanto(d.resueltaEl, ahora)}`})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <DialogoConfirmar
        abierto={paraAprobar !== null}
        titulo={paraAprobar ? `¿Devolver ${pesos(paraAprobar.monto)}?` : ""}
        textoConfirmar={paraAprobar ? `Sí, devolver ${pesos(paraAprobar.monto)}` : "Devolver"}
        peligro
        cargando={paraAprobar !== null && trabajando === paraAprobar.id}
        onConfirmar={aprobar}
        onCancelar={() => setParaAprobar(null)}
      >
        {paraAprobar && (
          <div className="space-y-2">
            <p>
              Mercado Pago le devuelve {pesos(paraAprobar.monto)} a {paraAprobar.cliente || "este cliente"} (operación{" "}
              {paraAprobar.pagoId}), en el mismo medio con el que pagó.
            </p>
            <Mensaje tono="alerta">Una devolución no se puede deshacer.</Mensaje>
          </div>
        )}
      </DialogoConfirmar>
    </div>
  );
}
