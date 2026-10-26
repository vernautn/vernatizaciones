// Lee el código de un nodo Code. Una línea «// @incluir <nombre>» se reemplaza
// por n8n/fuentes/ayudas/<nombre>.js: así varias plantillas comparten las
// mismas ayudas (fechas, montos, columnas…) sin copiarlas a mano. Lo usan el
// generador de plantillas (comun.mjs) y las pruebas (prueba.mjs).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AYUDAS = join(dirname(fileURLToPath(import.meta.url)), "ayudas");

export function leerCodigo(carpeta, archivo) {
  return readFileSync(join(carpeta, archivo), "utf8")
    .replace(/^\/\/ @incluir ([\w-]+)\s*$/gm, (_, nombre) => readFileSync(join(AYUDAS, `${nombre}.js`), "utf8").trim())
    .trim();
}
