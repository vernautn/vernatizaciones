// Manda al webhook de la web un mensaje entrante como los de Meta, firmado con
// META_APP_SECRET, para probar las Respuestas con IA sin escribir desde un celular.
// Uso: node --env-file=.env.local scripts/mensaje-simulado.mjs <whatsapp|instagram|messenger> <cuenta_id> "texto" [de]
//   cuenta_id: el identificador del número (WhatsApp), el id de la cuenta de Instagram o el de la página de Facebook,
//   tal como figura en conexiones.cuenta_id de la empresa.
//   de: quién escribe (un número de WhatsApp o un id de Instagram); por defecto, uno de prueba.
// La web tiene que estar levantada. El envío de la respuesta va a la API real de Meta.
import { createHmac } from "node:crypto";

const [canal, cuentaId, texto, de] = process.argv.slice(2);
if (!["whatsapp", "instagram", "messenger"].includes(canal) || !cuentaId || !texto) {
  console.error('Uso: node --env-file=.env.local scripts/mensaje-simulado.mjs <whatsapp|instagram|messenger> <cuenta_id> "texto" [de]');
  process.exit(1);
}
const secreto = process.env.META_APP_SECRET || process.env.INSTAGRAM_APP_SECRET;
if (!secreto) {
  console.error("Falta META_APP_SECRET en .env.local.");
  process.exit(1);
}

const ahora = Date.now();
const aviso =
  canal === "whatsapp"
    ? {
        object: "whatsapp_business_account",
        entry: [{
          id: "SIMULADO",
          changes: [{
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { phone_number_id: cuentaId },
              contacts: [{ profile: { name: "Cliente de prueba" }, wa_id: de ?? "5491155550000" }],
              messages: [{ from: de ?? "5491155550000", id: `wamid.SIMULADO.${ahora}`, timestamp: String(Math.floor(ahora / 1000)), type: "text", text: { body: texto } }],
            },
          }],
        }],
      }
    : {
        // Instagram y las páginas de Facebook (Messenger) mandan la misma forma.
        object: canal === "messenger" ? "page" : "instagram",
        entry: [{
          id: cuentaId,
          time: ahora,
          messaging: [{ sender: { id: de ?? "6400000000000042" }, recipient: { id: cuentaId }, timestamp: ahora, message: { mid: `SIMULADO.${ahora}`, text: texto } }],
        }],
      };

const cuerpo = JSON.stringify(aviso);
const url = `${(process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "")}/api/meta/webhook`;
const r = await fetch(url, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-hub-signature-256": "sha256=" + createHmac("sha256", secreto).update(cuerpo, "utf8").digest("hex"),
  },
  body: cuerpo,
});
console.log(r.ok ? "Listo: el mensaje llegó al webhook. La respuesta aparece en el Historial." : `El webhook respondió ${r.status}.`);
