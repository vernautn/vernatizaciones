/*
  El mail que avisa que una cuenta conectada (Google, Mercado Pago, Meta…)
  dejó de dar permiso. Lo manda la web por Resend una sola vez, cuando se
  detecta (lib/n8n/registro.ts): justo la cuenta que falló puede ser el Gmail
  de la empresa, así que no sale por n8n.

  Puro (sin imports en tiempo de ejecución) para poder probarlo con npm test.
*/

export interface DatosAvisoCuenta {
  /** «Google», «Mercado Pago», «WhatsApp»… */
  cuenta: string;
  /** Si el permiso lo rechazó Meta (WhatsApp, Instagram, Facebook). */
  esMeta: boolean;
  empresa: string;
  /** La dirección de la web, sin barra al final. */
  urlApp: string;
}

export interface Mail {
  asunto: string;
  texto: string;
  html: string;
}

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function mailCuentaVencida({ cuenta, esMeta, empresa, urlApp }: DatosAvisoCuenta): Mail {
  const link = `${urlApp}/conexiones`;
  const quien = esMeta ? `Meta dejó de aceptar el permiso de tu cuenta de ${cuenta}` : `${cuenta} dejó de darnos permiso`;
  const asunto = `Tu cuenta de ${cuenta} se desconectó`;
  const parrafos = [
    `${quien} en ${empresa}. Mientras tanto, las automatizaciones que la usan no pueden hacer su trabajo.`,
    `Para arreglarlo, entrá a Conexiones y tocá «Volver a conectar». Las automatizaciones siguen como estaban: no hace falta configurarlas de nuevo.`,
  ];
  const texto = [
    "Hola:",
    "",
    ...parrafos.flatMap((p) => [p, ""]),
    `Volver a conectar: ${link}`,
    "",
    "Te escribimos una sola vez por cada desconexión.",
    "vernatizaciones",
  ].join("\n");

  const html = `<div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2a27; line-height: 1.5;">
  <h2 style="color: #0e6e58; margin-bottom: 8px;">${escapar(asunto)}</h2>
  ${parrafos.map((p) => `<p>${escapar(p)}</p>`).join("\n  ")}
  <p style="margin: 24px 0;">
    <a href="${escapar(link)}" style="background: #0e6e58; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">Volver a conectar</a>
  </p>
  <p style="font-size: 14px; color: #5b6763;">Te escribimos una sola vez por cada desconexión.</p>
</div>`;

  return { asunto, texto, html };
}
