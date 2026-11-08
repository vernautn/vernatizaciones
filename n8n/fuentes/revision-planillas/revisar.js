// @incluir planillas
// Lo que encontramos en cada planilla. Solo se avisa lo que seguro está mal:
// - no se puede abrir (sin permiso, borrada, link roto);
// - la pestaña del link ya no existe;
// - tiene títulos, pero ninguna de las columnas que esperamos (¿es la
//   planilla o la pestaña correcta?). Una pestaña vacía no es un problema:
//   varias automatizaciones arman los títulos solas.
const elegidas = $('Elegir las pestañas').all();
const empresa = $('Datos de la configuración').first().json.empresa;

function porQueNoAbre(mensaje) {
  if (/\b403\b|permission|forbidden/i.test(mensaje)) {
    return 'No tenemos permiso para abrirla: compartila con la cuenta de Google que conectaste (o volvé a conectarla).';
  }
  if (/\b404\b|not found|could not be found/i.test(mensaje)) return 'No la encontramos: puede que la hayan borrado o que el link esté mal.';
  return `No pudimos abrirla (${mensaje.slice(0, 120)}).`;
}

const problemas = [];
$input.all().forEach((item, i) => {
  const p = elegidas[i].json;
  const nombre = p.titulo ? `«${p.titulo}»` : 'Una planilla';
  const donde = (u) => `${u.campo} de «${u.automatizacion}»`;
  if (p.error) {
    const usos = [...new Set(p.usos.map(donde))].join('; ');
    problemas.push({ planilla: nombre, texto: `${porQueNoAbre(p.error)} La usa: ${usos}.` });
    return;
  }
  // Los títulos de cada pestaña leída (values:batchGet, en el mismo orden que los rangos).
  const titulosDe = {};
  const rangos = item.json.valueRanges ?? [];
  p.rangos.forEach((rango, j) => {
    const hoja = rango.replace(/!1:1$/, '').replace(/^'|'$/g, '').replace(/''/g, "'");
    titulosDe[hoja] = (rangos[j]?.values?.[0] ?? []).map(normalizar).filter(Boolean);
  });
  for (const u of p.usos) {
    if (u.falta) {
      problemas.push({ planilla: nombre, texto: `La pestaña del link de ${donde(u)} ya no existe: pegá de nuevo el link en la configuración.` });
      continue;
    }
    if (!item.json.error && u.columnas.length) {
      const titulos = u.hojas.flatMap((h) => titulosDe[h] ?? []);
      const esperadas = u.columnas.map(normalizar);
      if (titulos.length && !esperadas.some((c) => titulos.includes(c))) {
        problemas.push({
          planilla: nombre,
          texto: `En ${donde(u)} no encontramos ninguna de las columnas que esperamos (${u.columnas.join(', ')}): fijate si es la planilla o la pestaña correcta.`,
        });
      }
    }
  }
});

const revisadas = elegidas.length;
const lineas = problemas.map((x) => `• ${x.planilla}: ${x.texto}`);
return [{
  json: {
    revisadas,
    cantidad: problemas.length,
    asunto: `${plural(problemas.length, 'problema', 'problemas')} en las planillas de tus automatizaciones`,
    texto:
      `Hola:\n\nRevisamos las ${plural(revisadas, 'planilla', 'planillas')} que usan las automatizaciones de ${empresa} y encontramos esto:\n\n` +
      `${lineas.join('\n')}\n\nMientras no se arregle, la automatización que la usa va a fallar cuando le toque correr.`,
  },
}];
