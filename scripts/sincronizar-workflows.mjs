// Vuelve a armar todos los workflows de n8n desde las plantillas actuales.
// Correrlo después de cambiar una plantilla (con la web levantada):
//   node --env-file=.env.local scripts/sincronizar-workflows.mjs
const app = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");
const r = await fetch(`${app}/api/n8n/sincronizar`, {
  method: "POST",
  headers: { "x-vz-secreto": process.env.N8N_CALLBACK_SECRET ?? "" },
});
const datos = await r.json().catch(() => ({}));
if (!r.ok && !datos.resultados) {
  console.error(`La web respondió ${r.status}: ${datos.error ?? ""}`);
  process.exit(1);
}
for (const x of datos.resultados) {
  console.log(`${x.resultado.padEnd(11)} ${x.tipo.padEnd(22)} ${x.id}${x.motivo ? `  (${x.motivo})` : ""}`);
}
if (!datos.ok) process.exit(1);
