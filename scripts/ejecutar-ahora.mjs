// Dispara una automatización ya mismo, sin esperar a su horario (para probar).
// Uso: node --env-file=.env.local scripts/ejecutar-ahora.mjs <id de automatizaciones_activas>
// La ruta del webhook se arma igual que rutaEjecutarAhora() en lib/n8n/motor.ts.
import { createHmac } from "node:crypto";

const id = process.argv[2];
const { N8N_URL, N8N_CALLBACK_SECRET } = process.env;
if (!id || !N8N_URL || !N8N_CALLBACK_SECRET) {
  console.error("Uso: node --env-file=.env.local scripts/ejecutar-ahora.mjs <id de la automatización>");
  process.exit(1);
}

const firma = createHmac("sha256", N8N_CALLBACK_SECRET).update(id).digest("hex").slice(0, 32);
const url = `${N8N_URL.replace(/\/+$/, "")}/webhook/vz/${id}/${firma}`;
// Justo después de activarla, el webhook tarda un momento en registrarse (404).
let r;
for (let intento = 0; intento < 10; intento++) {
  r = await fetch(url, { method: "POST", headers: { "x-vz-secreto": N8N_CALLBACK_SECRET } });
  if (r.status !== 404) break;
  await new Promise((listo) => setTimeout(listo, 500));
}
if (r.ok) {
  console.log("Listo: se disparó. En unos segundos aparece en el Historial.");
} else {
  console.error(`n8n respondió ${r.status}. ¿Está activa (no en pausa) y n8n levantado?`);
  process.exit(1);
}
