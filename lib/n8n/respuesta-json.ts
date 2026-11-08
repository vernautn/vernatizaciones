/*
  Los nodos HTTP de n8n, en «autodetectar», vuelven a decodificar la
  respuesta con otra codificación si el texto tiene tres caracteres seguidos
  entre \x80 y \xFF (por ejemplo, tildes, eñes o «°» juntos). Con las
  respuestas grandes de Google Sheets (includeGridData) adivinaba GBK y las
  tildes llegaban rotas («Mínimo» → «M铆nimo»). Todas nuestras plantillas
  esperan JSON: se lo decimos a cada nodo HTTP que no diga otra cosa, y n8n
  decodifica UTF-8 como corresponde. Sin dependencias: lo prueba
  lib/n8n/respuesta-json.test.ts.
*/

interface NodoConParametros {
  type?: string;
  parameters?: Record<string, unknown>;
}

/** La misma plantilla, con «Response Format: JSON» en los nodos HTTP que no lo dicen. */
export function conRespuestaJson<T extends { nodes: unknown[] }>(plantilla: T): T {
  return {
    ...plantilla,
    nodes: plantilla.nodes.map((n) => {
      const nodo = n as NodoConParametros;
      if (nodo.type !== "n8n-nodes-base.httpRequest") return n;
      const opciones = (nodo.parameters?.options ?? {}) as Record<string, unknown>;
      const respuesta = (opciones.response ?? {}) as { response?: Record<string, unknown> };
      if (respuesta.response?.responseFormat) return n;
      return {
        ...nodo,
        parameters: {
          ...nodo.parameters,
          options: { ...opciones, response: { ...respuesta, response: { ...respuesta.response, responseFormat: "json" } } },
        },
      };
    }),
  };
}
