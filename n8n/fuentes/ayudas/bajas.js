// --- Baja de los mails promocionales (n8n/fuentes/ayudas/bajas.js) ---
// Antes de mandar, «Pedir las bajas» le pregunta a la web (/api/n8n/suscripciones)
// el link de baja de cada destinatario y quiénes ya se dieron de baja.
const SUSCRIPCIONES = $('Pedir las bajas').isExecuted ? $('Pedir las bajas').first().json : null;
const LINEA_BAJA = 'Si no querés recibir más mails como este, podés darte de baja acá:';

/** El mail con el link de baja al final, o null si esa persona se dio de baja. Sin «Pedir las bajas», tal cual. */
function conBaja(m) {
  if (!SUSCRIPCIONES) return m;
  const mail = String(m.para ?? '').trim().toLowerCase();
  if ((SUSCRIPCIONES.bajas ?? []).includes(mail)) return null;
  const link = SUSCRIPCIONES.links?.[mail];
  return link ? { ...m, texto: `${String(m.texto ?? '').trimEnd()}\n\n—\n${LINEA_BAJA}\n${link}` } : m;
}
// --- Fin de las bajas ---
