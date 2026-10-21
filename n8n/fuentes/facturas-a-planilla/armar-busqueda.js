// La búsqueda de Gmail: mails con PDF que llegaron desde que se activó la
// automatización, con la etiqueta o de los remitentes elegidos.
const config = $input.first().json;

// En las búsquedas de Gmail, los espacios y las barras de una etiqueta se escriben con guiones.
const etiqueta = String(config.etiqueta ?? '')
  .trim()
  .toLowerCase()
  .replace(/["(){}]/g, '')
  .replace(/[\s/]+/g, '-');
const remitentes = String(config.remitentes ?? '')
  .split(',')
  .map((mail) => mail.trim())
  .filter((mail) => /^[^\s@"(){}]+@[^\s@"(){}]+$/.test(mail));

const filtros = [];
if (etiqueta) filtros.push(`label:${etiqueta}`);
if (remitentes.length > 0) filtros.push(`from:(${remitentes.join(' OR ')})`);
if (filtros.length === 0) {
  throw new Error('vz: Falta la etiqueta de Gmail o los remitentes. Completalos en la configuración.');
}

const desde = Math.floor(Number(config.desde) || 0);
return [{ json: { q: `has:attachment filename:pdf after:${desde} (${filtros.join(' OR ')})` } }];
