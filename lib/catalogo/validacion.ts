import { z } from "zod";
import type { ConfigAutomatizacion } from "@/lib/datos/tipos";
import type { AutomatizacionCatalogo, CampoConfig } from "./tipos";

const RE_PLANILLA = /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/;
const RE_CARPETA = /drive\.google\.com\/(?:drive\/)?(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]{10,})/;
const RE_HORA = /^([01]\d|2[0-3]):00$/;

/** Saca el id de una planilla de Google Sheets a partir de su link. */
export function idDePlanilla(url: string) {
  return url.match(RE_PLANILLA)?.[1] ?? null;
}

/** Saca el id de una carpeta de Google Drive a partir de su link. */
export function idDeCarpeta(url: string) {
  return url.match(RE_CARPETA)?.[1] ?? null;
}

export function separarEmails(texto: string) {
  return texto
    .split(/[,;\s]+/)
    .map((e) => e.trim())
    .filter(Boolean);
}

const email = z.email();

function esquemaCampo(campo: CampoConfig) {
  const requerido = "Completá este campo.";
  switch (campo.tipo) {
    case "email":
      return z.string().trim().min(1, requerido).pipe(
        z.email("Revisá el mail: tiene que ser algo como nombre@empresa.com."),
      );
    case "emails":
      return z
        .string()
        .trim()
        .min(1, requerido)
        .refine(
          (v) => separarEmails(v).every((e) => email.safeParse(e).success),
          "Revisá los mails: separalos con comas, por ejemplo ana@empresa.com, juan@empresa.com.",
        );
    case "planilla":
      return z
        .string()
        .trim()
        .min(1, requerido)
        .refine(
          (v) => idDePlanilla(v) !== null,
          "Ese link no es de una planilla de Google Sheets. Tiene que empezar con https://docs.google.com/spreadsheets/…",
        );
    case "carpeta":
      return z
        .string()
        .trim()
        .min(1, requerido)
        .refine(
          (v) => idDeCarpeta(v) !== null,
          "Ese link no es de una carpeta de Google Drive. Tiene que empezar con https://drive.google.com/drive/folders/…",
        );
    case "hora":
      return z.string().regex(RE_HORA, "Elegí una hora.");
    case "numero": {
      const min = campo.min ?? 0;
      const max = campo.max ?? 365;
      return z.coerce
        .number({ error: "Escribí un número." })
        .int("Escribí un número entero.")
        .min(min, `Tiene que ser ${min} o más.`)
        .max(max, `Tiene que ser ${max} o menos.`);
    }
    case "opcion":
      return z.enum((campo.opciones ?? []).map((o) => o.valor), "Elegí una opción.");
    case "texto":
    case "textoLargo":
      return z
        .string()
        .trim()
        .min(1, requerido)
        .max(campo.tipo === "texto" ? 150 : 3000, "Es demasiado largo.");
  }
}

export type ErroresConfig = Record<string, string>;

/**
 * Valida la config de una automatización. Los campos opcionales vacíos
 * se aceptan y se guardan como texto vacío.
 */
export function validarConfig(
  auto: AutomatizacionCatalogo,
  valores: Record<string, string>,
): { ok: true; config: ConfigAutomatizacion } | { ok: false; errores: ErroresConfig } {
  const errores: ErroresConfig = {};
  const config: ConfigAutomatizacion = {};

  for (const campo of auto.campos) {
    const valor = (valores[campo.id] ?? "").trim();
    if (!campo.requerido && valor === "") {
      config[campo.id] = "";
      continue;
    }
    const r = esquemaCampo(campo).safeParse(valor);
    if (r.success) config[campo.id] = r.data as string | number;
    else errores[campo.id] = r.error.issues[0]?.message ?? "Revisá este campo.";
  }

  if (auto.alMenosUno) {
    const alguno = auto.alMenosUno.campos.some(
      (id) => String(config[id] ?? valores[id] ?? "").trim() !== "",
    );
    if (!alguno) errores[auto.alMenosUno.campos[0]] = auto.alMenosUno.mensaje;
  }

  return Object.keys(errores).length ? { ok: false, errores } : { ok: true, config };
}

/** Valores iniciales del formulario: los guardados o los por defecto. */
export function valoresIniciales(
  auto: AutomatizacionCatalogo,
  guardada?: ConfigAutomatizacion,
): Record<string, string> {
  return Object.fromEntries(
    auto.campos.map((c) => [c.id, String(guardada?.[c.id] ?? c.porDefecto ?? "")]),
  );
}
