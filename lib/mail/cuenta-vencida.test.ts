// Pruebas de lib/mail/cuenta-vencida.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mailCuentaVencida } from "./cuenta-vencida.ts";

const base = { empresa: "Logistica", urlApp: "https://vernatizaciones.com" };

test("Google: asunto, link a Conexiones y texto sin Meta", () => {
  const m = mailCuentaVencida({ ...base, cuenta: "Google", esMeta: false });
  assert.equal(m.asunto, "Tu cuenta de Google se desconectó");
  assert.match(m.texto, /Google dejó de darnos permiso en Logistica/);
  assert.match(m.texto, /https:\/\/vernatizaciones\.com\/conexiones/);
  assert.match(m.html, /href="https:\/\/vernatizaciones\.com\/conexiones"/);
  assert.doesNotMatch(m.texto, /Meta/);
});

test("Meta: dice que fue Meta quien rechazó el permiso", () => {
  const m = mailCuentaVencida({ ...base, cuenta: "WhatsApp", esMeta: true });
  assert.match(m.texto, /Meta dejó de aceptar el permiso de tu cuenta de WhatsApp/);
});

test("el nombre de la empresa no se interpreta como HTML", () => {
  const m = mailCuentaVencida({ ...base, empresa: '<b>"Mía" & Cía</b>', cuenta: "Google", esMeta: false });
  assert.match(m.html, /&lt;b&gt;&quot;Mía&quot; &amp; Cía&lt;\/b&gt;/);
  assert.doesNotMatch(m.html, /<b>"Mía"/);
});
