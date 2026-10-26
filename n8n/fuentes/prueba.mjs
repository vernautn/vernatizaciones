// Ayudas para probar el código de los nodos Code fuera de n8n (n8n/fuentes/*/probar.mjs).
import { leerCodigo } from "./codigo.mjs";

/**
 * Devuelve correr(archivo, opciones), que corre el cuerpo de un nodo Code como
 * lo haría n8n. Opciones: entrada (items), nodos (salidas de otros nodos por
 * nombre), porItem (modo «una vez por item») y previo ($prevNode.name).
 */
export function corredor(carpeta) {
  return function correr(archivo, { entrada = [], nodos = {}, porItem = false, previo = "" } = {}) {
    const ref = (nombre, i = 0) => {
      const items = nodos[nombre];
      return {
        get isExecuted() {
          return Array.isArray(items);
        },
        first: () => items[0],
        all: () => items,
        itemMatching: (j) => items[j] ?? items[0],
        item: items?.[i] ?? items?.[0],
      };
    };
    const $input = { all: () => entrada, first: () => entrada[0] };
    const codigo = leerCodigo(carpeta, archivo);
    const fn = new Function("$input", "$", "$json", "$itemIndex", "$prevNode", codigo);
    if (!porItem) return fn($input, (n) => ref(n), undefined, 0, { name: previo });
    return entrada.map((item, i) => fn({ ...$input, item }, (n) => ref(n, i), item.json, i, { name: previo }));
  };
}

export const items = (...jsons) => jsons.map((json) => ({ json }));

/**
 * Una planilla como la devuelve «Leer las planillas» (includeGridData), a partir
 * de { "Nombre de la pestaña": [[fila], [fila]…] }. Los números van como número.
 */
export function grilla(pestanias) {
  return {
    sheets: Object.entries(pestanias).map(([title, filas], sheetId) => ({
      properties: { sheetId, title },
      data: [
        {
          rowData: filas.map((fila) => ({
            values: fila.map((v) =>
              typeof v === "number"
                ? { formattedValue: String(v), effectiveValue: { numberValue: v } }
                : v === ""
                  ? {}
                  : { formattedValue: v, effectiveValue: { stringValue: v } },
            ),
          })),
        },
      ],
    })),
  };
}

let cantidad = 0;
export function prueba(nombre, fn) {
  fn();
  cantidad++;
  console.log(`OK  ${nombre}`);
}
export const terminar = () => console.log(`\nTodo bien: ${cantidad} pruebas.`);
