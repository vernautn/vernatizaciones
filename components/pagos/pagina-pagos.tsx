"use client";

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX, Copy, FileText, HandCoins, Stamp } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { AreaTexto, Campo, Entrada, Selector } from "@/components/ui/campo";
import { EntradaFecha } from "@/components/ui/entrada-fecha";
import { Mensaje } from "@/components/ui/mensaje";
import { pesos } from "@/lib/formato";
import type { FacturaPago, PaginaPagos } from "@/lib/pagos-proveedores/servidor";

/*
  La página de «Pagos a proveedores»: le llega por mail a quien aprueba los
  pagos (aprobar o rechazar cada factura) y a quien paga (anotar cada pago con
  la fecha, el medio y el número de operación). Lo que se decide pasa por
  /api/pagos/<token> y queda en la planilla de gastos de la empresa. Nada se
  paga desde acá: se anota lo que ya se decidió o se pagó.
*/

const fecha = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : "");
const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const MEDIOS = ["Transferencia", "Efectivo", "Cheque", "Mercado Pago", "Tarjeta", "Otro"];

const MENSAJES: Record<string, string> = {
  "ya-aprobada": "Esta factura ya estaba aprobada.",
  "ya-rechazada": "Esta factura ya estaba rechazada.",
  "ya-pagada": "Esta factura ya figura como pagada.",
  "sin-aprobar": "Esta factura todavía no está aprobada: hasta que la aprueben no se puede anotar el pago.",
  "no-corresponde": "Con este link no podés hacer eso.",
  "no-existe": "No encontramos esta factura en la planilla: puede que la hayan cambiado. Volvé a abrir el link.",
  "no-disponible": "Este link ya no sirve. Usá el del último mail que te llegó.",
  invalido: "Revisá los datos.",
  demasiados: "Hiciste muchos pedidos seguidos. Probá de nuevo en unos minutos.",
  error: "No pudimos guardarlo. Probá de nuevo en un rato.",
};

async function pedir(token: string, cuerpo: Record<string, string>) {
  try {
    const r = await fetch(`/api/pagos/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...cuerpo, sitio_web: "" }),
    });
    return ((await r.json()) as { estado?: string }).estado ?? "error";
  } catch {
    return "error";
  }
}

function Factura({ f, children }: { f: FacturaPago; children?: ReactNode }) {
  const resuelta = f.estado === "pagada" || f.estado === "rechazada";
  const vencida = !resuelta && f.vencimiento && f.vencimiento < hoy();
  return (
    <li className="rounded-tarjeta border border-borde bg-tarjeta p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-semibold">{f.proveedor}</p>
        <p className="text-lg font-semibold tabular-nums">{pesos(f.monto)}</p>
      </div>
      <p className="mt-1 text-sm text-texto-2">
        {[f.comprobante, f.fecha && `del ${fecha(f.fecha)}`].filter(Boolean).join(" · ")}
        {f.vencimiento && (
          <span className={vencida ? "font-semibold text-error" : undefined}>
            {" · "}
            {resuelta ? "vencía" : vencida ? "venció" : "vence"} el {fecha(f.vencimiento)}
          </span>
        )}
      </p>
      {f.pdf && (
        <a href={f.pdf} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-marca underline-offset-2 hover:underline">
          <FileText aria-hidden className="size-4" />
          Ver la factura
        </a>
      )}
      {f.repetidaDe > 0 && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-alerta">
          <Copy aria-hidden className="mt-0.5 size-4 shrink-0" />
          Ojo: parece la misma factura que la de la fila {f.repetidaDe} de la planilla. Revisá antes de pagarla dos veces.
        </p>
      )}
      {f.aprobacion && <p className="mt-2 text-sm text-texto-2">{f.aprobacion}</p>}
      {f.estado === "pagada" && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-texto-2">
          <CircleCheck aria-hidden className="size-4 text-marca" />
          Pagada{f.pagadaEl && ` el ${fecha(f.pagadaEl)}`}
          {[f.medio, f.operacion && `op. ${f.operacion}`].filter(Boolean).length > 0 && ` (${[f.medio, f.operacion && `op. ${f.operacion}`].filter(Boolean).join(", ")})`}
        </p>
      )}
      {children}
    </li>
  );
}

/** Aprobar (con confirmación) o rechazar (con el motivo). */
function Aprobar({ token, f, alTerminar }: { token: string; f: FacturaPago; alTerminar: (estado: string) => void }) {
  const id = useId();
  const [paso, setPaso] = useState<"inicio" | "confirmar" | "rechazar">("inicio");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function mandar(accion: "aprobar" | "rechazar") {
    setEnviando(true);
    const estado = await pedir(token, accion === "aprobar" ? { accion, clave: f.clave } : { accion, clave: f.clave, motivo });
    setEnviando(false);
    alTerminar(estado);
  }

  if (paso === "confirmar") {
    return (
      <div className="mt-4 space-y-3 rounded-control bg-fondo p-3">
        <p className="text-sm">
          ¿Aprobás el pago de <strong className="tabular-nums">{pesos(f.monto)}</strong> a {f.proveedor}? Queda anotado con tu mail.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Boton onClick={() => mandar("aprobar")} cargando={enviando}>
            Sí, aprobar
          </Boton>
          <Boton variante="fantasma" onClick={() => setPaso("inicio")} disabled={enviando}>
            Volver
          </Boton>
        </div>
      </div>
    );
  }
  if (paso === "rechazar") {
    return (
      <div className="mt-4 space-y-3 rounded-control bg-fondo p-3">
        <Campo id={`${id}-motivo`} etiqueta="¿Por qué no se paga?" ayuda="Lo ve quien carga las facturas. Por ejemplo: el monto no coincide con lo pedido.">
          <AreaTexto
            id={`${id}-motivo`}
            aria-describedby={`${id}-motivo-ayuda`}
            rows={2}
            maxLength={300}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </Campo>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Boton variante="peligro" onClick={() => mandar("rechazar")} cargando={enviando} disabled={!motivo.trim()}>
            Rechazar el pago
          </Boton>
          <Boton variante="fantasma" onClick={() => setPaso("inicio")} disabled={enviando}>
            Volver
          </Boton>
        </div>
      </div>
    );
  }
  return (
    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
      <Boton onClick={() => setPaso("confirmar")} icono={<Stamp aria-hidden className="size-4" />}>
        Aprobar
      </Boton>
      <Boton variante="secundario" onClick={() => setPaso("rechazar")} icono={<CircleX aria-hidden className="size-4" />}>
        Rechazar
      </Boton>
    </div>
  );
}

/** Anotar el pago: fecha, medio y número de operación. */
function Pagar({ token, f, alTerminar }: { token: string; f: FacturaPago; alTerminar: (estado: string) => void }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [cuando, setCuando] = useState(hoy());
  const [medio, setMedio] = useState(MEDIOS[0]);
  const [operacion, setOperacion] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (!abierto) {
    return (
      <div className="mt-4">
        <Boton variante="suave" onClick={() => setAbierto(true)} icono={<HandCoins aria-hidden className="size-4" />}>
          Anotar el pago
        </Boton>
      </div>
    );
  }
  return (
    <form
      className="mt-4 space-y-3 rounded-control bg-fondo p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setEnviando(true);
        const estado = await pedir(token, { accion: "pagar", clave: f.clave, fecha: cuando, medio, operacion });
        setEnviando(false);
        alTerminar(estado);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id={`${id}-fecha`} etiqueta="Fecha del pago">
          <EntradaFecha id={`${id}-fecha`} required max={hoy()} value={cuando} onChange={setCuando} />
        </Campo>
        <Campo id={`${id}-medio`} etiqueta="Medio">
          <Selector id={`${id}-medio`} value={medio} onChange={(e) => setMedio(e.target.value)}>
            {MEDIOS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Selector>
        </Campo>
      </div>
      <Campo id={`${id}-operacion`} etiqueta="N° de operación o comprobante" opcional>
        <Entrada id={`${id}-operacion`} maxLength={60} value={operacion} onChange={(e) => setOperacion(e.target.value)} />
      </Campo>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Boton type="submit" cargando={enviando}>
          Marcar como pagada
        </Boton>
        <Boton variante="fantasma" onClick={() => setAbierto(false)} disabled={enviando}>
          Volver
        </Boton>
      </div>
    </form>
  );
}

const LISTO: Record<string, string> = {
  aprobada: "Listo: la aprobaste. Ya figura «Aprobada» en la planilla, con tu mail.",
  rechazada: "Listo: la rechazaste. El motivo quedó en la planilla.",
  pagada: "Listo: el pago quedó anotado en la planilla.",
};

export function PaginaDePagos({ token, pagina }: { token: string; pagina: PaginaPagos }) {
  const id = useId();
  const router = useRouter();
  const [aviso, setAviso] = useState<{ tono: "exito" | "alerta"; texto: string } | null>(null);
  const aprueba = pagina.rol !== "p";
  const paga = pagina.rol !== "a";
  const porAprobar = pagina.facturas.filter((f) => f.estado === "por-aprobar");
  const porPagar = pagina.facturas.filter((f) => f.estado === "por-pagar");
  const recientes = pagina.facturas.filter((f) => f.estado === "pagada" || f.estado === "rechazada" || (aprueba && !paga && f.estado === "por-pagar"));
  const total = (fs: FacturaPago[]) => pesos(fs.reduce((s, f) => s + f.monto, 0));

  const alTerminar = (estado: string) => {
    setAviso(LISTO[estado] ? { tono: "exito", texto: LISTO[estado] } : { tono: "alerta", texto: MENSAJES[estado] ?? MENSAJES.error });
    // La lista se vuelve a leer de la planilla.
    router.refresh();
  };

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-16 pt-8 sm:pt-12">
      <header className="mb-6 space-y-1">
        {pagina.empresa && <p className="text-sm font-semibold uppercase tracking-wide text-marca">{pagina.empresa}</p>}
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Pagos a proveedores</h1>
        <p className="text-texto-2">
          Entraste como {pagina.mail}: {aprueba && paga ? "aprobás los pagos y los anotás" : aprueba ? "aprobás los pagos" : "anotás los pagos"}.
        </p>
      </header>

      {aviso && (
        <Mensaje tono={aviso.tono} role={aviso.tono === "exito" ? "status" : "alert"} className="mb-6">
          {aviso.texto}
        </Mensaje>
      )}

      {aprueba && (
        <section aria-labelledby={`${id}-aprobar`} className="mb-10">
          <h2 id={`${id}-aprobar`} className="mb-1 text-xl font-semibold">
            Para aprobar
          </h2>
          <p className="mb-4 text-sm text-texto-2">
            {porAprobar.length
              ? `${porAprobar.length === 1 ? "1 factura" : `${porAprobar.length} facturas`} por ${total(porAprobar)}.`
              : "No hay facturas esperando tu aprobación."}
            {pagina.montoAprobacion > 0 && ` Las de menos de ${pesos(pagina.montoAprobacion)} no necesitan aprobación.`}
          </p>
          <ul className="space-y-3">
            {porAprobar.map((f) => (
              <Factura key={f.clave} f={f}>
                <Aprobar token={token} f={f} alTerminar={alTerminar} />
              </Factura>
            ))}
          </ul>
        </section>
      )}

      {paga && (
        <section aria-labelledby={`${id}-pagar`} className="mb-10">
          <h2 id={`${id}-pagar`} className="mb-1 text-xl font-semibold">
            Para pagar
          </h2>
          <p className="mb-4 text-sm text-texto-2">
            {porPagar.length
              ? `${porPagar.length === 1 ? "1 factura aprobada" : `${porPagar.length} facturas aprobadas`} (o que no necesitan aprobación) por ${total(porPagar)}. Cuando la pagues, anotalo acá.`
              : "No hay facturas para pagar."}
          </p>
          <ul className="space-y-3">
            {porPagar.map((f) => (
              <Factura key={f.clave} f={f}>
                <Pagar token={token} f={f} alTerminar={alTerminar} />
              </Factura>
            ))}
          </ul>
        </section>
      )}

      {recientes.length > 0 && (
        <section aria-labelledby={`${id}-recientes`}>
          <h2 id={`${id}-recientes`} className="mb-4 text-xl font-semibold">
            {aprueba && !paga ? "Lo que ya decidiste" : "Últimos movimientos"}
          </h2>
          <ul className="space-y-3">
            {recientes.map((f) => (
              <Factura key={f.clave} f={f} />
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-xs text-texto-2">
        Desde esta página no se paga nada: queda anotado en la planilla de gastos lo que decidís o lo que ya pagaste. El link es personal y sirve
        por unos días; cada aviso trae uno nuevo.
      </p>
    </main>
  );
}
