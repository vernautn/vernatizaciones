// @incluir planillas
// @incluir celdas
// @incluir gastos
// @incluir comprobantes
// @incluir pagos
// Los avisos del día, uno por persona:
// - a quienes aprueban, las facturas que esperan aprobación (y las que
//   figuran «Aprobada» en la planilla sin que nadie las haya aprobado desde el
//   link, una sola vez cada una);
// - a quienes pagan, las que ya se pueden pagar y vencen en los próximos días
//   (o ya vencieron).
// Cada persona recibe a lo sumo un aviso por día, con su link personal.
const config = $('Datos de la configuración').first().json;
const hoy = hoyISO();
const montoAprobacion = Math.max(0, Number(config.montoAprobacion) || 0);
const diasAntes = Math.min(60, Math.max(0, Math.round(Number(config.diasAntes) || 7)));
const { facturas } = facturasParaPagar($('Leer las facturas').first().json.values ?? [], montoAprobacion, hoy);
const lista = (t) => String(t ?? '').split(',').map((m) => m.trim().toLowerCase()).filter(mailValido);
const aprobadores = lista(config.aprobadores);
const pagadores = lista(config.destinatarios);

const porAprobar = facturas.filter((f) => f.estado === 'por-aprobar');
const aMano = facturas.filter((f) => f.aprobadaEnLaPlanilla);
const porPagar = facturas.filter((f) => f.estado === 'por-pagar' && (!f.vencimiento || f.vencimiento <= sumarDias(hoy, diasAntes)));

const personas = [];
for (const mail of [...new Set([...aprobadores, ...pagadores])]) {
  const aprueba = aprobadores.includes(mail);
  const paga = pagadores.includes(mail);
  const rol = aprueba && paga ? 'ap' : aprueba ? 'a' : 'p';
  const p = {
    mail,
    rol,
    porAprobar: aprueba ? porAprobar.map((f) => f.clave) : [],
    aMano: aprueba ? aMano.map((f) => ({ clave: f.clave, aviso: clave('amano', f.huella) })) : [],
    porPagar: paga ? porPagar.map((f) => f.clave) : [],
  };
  if (!p.porAprobar.length && !p.aMano.length && !p.porPagar.length) continue;
  p.claveDelDia = clave('pagos', hoy, huellaTexto(mail));
  personas.push(p);
}

return [
  {
    json: {
      hoy,
      facturas: Object.fromEntries(facturas.map((f) => [f.clave, f])),
      personas,
      ids: [...new Set(personas.flatMap((p) => [p.claveDelDia, ...p.aMano.map((x) => x.aviso)]))].join(','),
      resumen: { porAprobar: porAprobar.length, porPagar: porPagar.length, aMano: aMano.length },
    },
  },
];
