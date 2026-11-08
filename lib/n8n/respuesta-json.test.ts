// Pruebas de lib/n8n/respuesta-json.ts (npm test). Usan las plantillas reales.
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { conRespuestaJson } from "./respuesta-json.ts";

test("los nodos HTTP pasan a «JSON» sin tocar lo demás", () => {
  const plantilla = {
    name: "x",
    nodes: [
      { type: "n8n-nodes-base.httpRequest", parameters: { url: "a", options: { timeout: 5 } } },
      { type: "n8n-nodes-base.httpRequest", parameters: { url: "b", options: { response: { response: { responseFormat: "file" } } } } },
      { type: "n8n-nodes-base.code", parameters: { jsCode: "return []" } },
    ],
  };
  const r = conRespuestaJson(plantilla);
  assert.deepEqual(r.nodes[0], { type: "n8n-nodes-base.httpRequest", parameters: { url: "a", options: { timeout: 5, response: { response: { responseFormat: "json" } } } } });
  assert.deepEqual(r.nodes[1], plantilla.nodes[1]);
  assert.deepEqual(r.nodes[2], plantilla.nodes[2]);
  const original = plantilla.nodes[0] as { parameters: { options: Record<string, unknown> } };
  assert.equal(original.parameters.options.timeout, 5);
  assert.equal("response" in original.parameters.options, false, "no cambia la original");
});

test("en las plantillas reales, todos los nodos HTTP quedan en JSON", () => {
  const carpeta = join(import.meta.dirname, "..", "..", "n8n", "templates");
  for (const archivo of readdirSync(carpeta).filter((f) => f.endsWith(".json"))) {
    const plantilla = conRespuestaJson(JSON.parse(readFileSync(join(carpeta, archivo), "utf8")));
    for (const n of plantilla.nodes as { type: string; name: string; parameters: { options?: { response?: { response?: { responseFormat?: string } } } } }[]) {
      if (n.type !== "n8n-nodes-base.httpRequest") continue;
      assert.equal(n.parameters.options?.response?.response?.responseFormat, "json", `${archivo} · ${n.name}`);
    }
  }
});
