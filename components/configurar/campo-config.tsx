"use client";

import { Download } from "lucide-react";
import { AreaTexto, Campo, Entrada, Selector, describirCampo } from "@/components/ui/campo";
import type { CampoConfig } from "@/lib/catalogo";
import { ElegirPlanilla } from "./elegir-planilla";

const HORAS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

function listarVariables(variables: string[]) {
  const conLlaves = variables.map((v) => `{${v}}`);
  if (conLlaves.length === 1) return conLlaves[0];
  return `${conLlaves.slice(0, -1).join(", ")} y ${conLlaves.at(-1)}`;
}

/** Dibuja un campo de configuración según su tipo. */
export function CampoConfigurable({
  id,
  campo,
  valor,
  error,
  onCambio,
}: {
  /** Id del control. Tiene que ser único en todo el documento. */
  id: string;
  campo: CampoConfig;
  valor: string;
  error?: string;
  onCambio: (valor: string) => void;
}) {
  const ayuda =
    campo.ayuda || campo.variables || campo.modelo ? (
      <>
        {campo.ayuda}
        {campo.variables && (
          <>
            {campo.ayuda && " "}
            Podés usar {listarVariables(campo.variables)}: se reemplazan solos en cada mail.
          </>
        )}
        {campo.modelo && (
          <span className="mt-1 block">
            Columnas que tiene que tener: {campo.modelo.columnas.join(", ")}.{" "}
            <a
              href={`/planillas-modelo/${campo.modelo.archivo}`}
              download
              className="inline-flex min-h-11 items-center gap-1 font-semibold text-marca underline underline-offset-2 hover:text-marca-oscuro sm:min-h-0"
            >
              <Download aria-hidden className="size-3.5" />
              Descargar planilla modelo
            </a>
          </span>
        )}
      </>
    ) : undefined;

  const comunes = {
    id,
    name: campo.id,
    value: valor,
    required: campo.requerido,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describirCampo(id, ayuda, error),
  } as const;

  let control: React.ReactNode;
  switch (campo.tipo) {
    case "textoLargo":
      control = (
        <AreaTexto {...comunes} rows={6} onChange={(e) => onCambio(e.target.value)} />
      );
      break;
    case "hora":
      control = (
        <Selector {...comunes} className="max-w-40" onChange={(e) => onCambio(e.target.value)}>
          {HORAS.map((h) => (
            <option key={h} value={h}>
              {h} h
            </option>
          ))}
        </Selector>
      );
      break;
    case "opcion":
      control = (
        <Selector {...comunes} required={false} onChange={(e) => onCambio(e.target.value)}>
          {campo.opciones?.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </Selector>
      );
      break;
    case "numero":
      control = (
        <Entrada
          {...comunes}
          type="number"
          inputMode="numeric"
          min={campo.min}
          max={campo.max}
          className="max-w-32"
          onChange={(e) => onCambio(e.target.value)}
        />
      );
      break;
    case "planilla":
      control = (
        <div className="space-y-2">
          <Entrada
            {...comunes}
            aria-describedby={[comunes["aria-describedby"], `${id}-acceso`].filter(Boolean).join(" ")}
            type="url"
            autoComplete="off"
            placeholder={campo.placeholder}
            onChange={(e) => onCambio(e.target.value)}
          />
          <ElegirPlanilla valor={valor} descripcionId={`${id}-acceso`} onElegida={onCambio} />
        </div>
      );
      break;
    default:
      control = (
        <Entrada
          {...comunes}
          type={campo.tipo === "email" ? "email" : campo.tipo === "carpeta" ? "url" : "text"}
          inputMode={campo.tipo === "email" || campo.tipo === "emails" ? "email" : undefined}
          autoComplete={campo.tipo === "email" ? "email" : "off"}
          placeholder={campo.placeholder}
          onChange={(e) => onCambio(e.target.value)}
        />
      );
  }

  return (
    <Campo
      id={id}
      etiqueta={campo.etiqueta}
      ayuda={ayuda}
      error={error}
      // Una lista de opciones siempre tiene algo elegido (la de "" es «no»).
      opcional={!campo.requerido && campo.tipo !== "opcion"}
    >
      {control}
    </Campo>
  );
}
