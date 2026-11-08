// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// Qué hacer en esta vuelta con cada presupuesto de la planilla, según su «Estado»:
// - «Enviar» (o «Reenviar»): si está completo (mail, detalle y total, o los
//   precios de la lista), se le manda al cliente con su link para aceptarlo o
//   rechazarlo. Le ponemos N°, fecha y vencimiento si no tiene. Si le falta
//   algo, queda en «Revisar» con el motivo en «Comentario» (no se manda).
// - «Armar»: con la lista de precios, calculamos el total; si alguna línea no
//   está en la lista y elegiste la IA, ella arma el borrador. Queda en
//   «Revisar»: nunca sale al cliente sin que vos lo mires.
// - «Enviado»: si venció, pasa a «Vencido»; si pasaron los días del
//   recordatorio, se le recuerda una sola vez.
// Lo que ya se mandó tiene su clave (por si la planilla falló después del
// mail: no se vuelve a mandar, solo se anota).
const MAX_MAILS = 20;
const MAX_BORRADORES = 5;
const config = $('Datos de la configuración').first().json;
const hoja = $('Elegir la pestaña').first().json.hoja;
const precios = $('Leer la lista de precios').isExecuted
  ? listaDePrecios($('Leer la lista de precios').first().json, config.preciosGid)
  : [];
const { col, nuevas, filas } = leerPresupuestos($('Leer los presupuestos').first().json.values ?? []);
const hoy = hoyISO();
const diasValidez = Math.min(365, Math.max(1, Math.round(Number(config.diasValidez) || 15)));
const diasRecordatorio = Math.min(60, Math.max(0, Math.round(Number(config.diasRecordatorio) || 0)));
const conIA = config.armarConIA === 'si';

const cambios = [];
const anotar = (f, campo, valor) => cambios.push(celda(hoja, f.fila, col[campo], valor));
const quien = (f) => `${f.numero ? `N° ${f.numero}` : `fila ${f.fila}`}${f.cliente ? ` (${f.cliente})` : ''}`;
const aRevisar = [];
const revisar = (f, motivo) => {
  anotar(f, 'estado', 'Revisar');
  anotar(f, 'comentario', motivo);
  aRevisar.push(`${quien(f)}: ${motivo}`);
};

// Los N° nuevos siguen al más alto que haya (los que no son números no cuentan).
const veces = new Map();
for (const f of filas) if (f.numero) veces.set(f.numero, (veces.get(f.numero) ?? 0) + 1);
let ultimo = Math.max(0, ...filas.map((f) => (/^\d+$/.test(f.numero) ? Number(f.numero) : 0)));
const siguienteNumero = () => {
  do ultimo++;
  while (veces.has(String(ultimo)));
  return String(ultimo);
};

const envios = [];
const recordatorios = [];
const borradores = [];
const armados = [];
const vencidos = [];
let pendientes = 0;
for (const f of filas) {
  if (f.estado === 'enviar' || f.estado === 'reenviar') {
    if (envios.length >= MAX_MAILS) {
      pendientes++;
      continue;
    }
    const lineas = lineasDe(f.detalle, f.total, precios);
    const total = f.total ?? lineas.suma;
    if (!mailValido(f.mail)) revisar(f, 'No lo mandamos: falta el mail del cliente (o no es válido).');
    else if (!f.detalle) revisar(f, 'No lo mandamos: falta el detalle.');
    else if (f.numero && !NUMERO_VALIDO.test(f.numero)) revisar(f, 'No lo mandamos: el N° solo puede tener letras, números y guiones.');
    else if (f.numero && veces.get(f.numero) > 1) revisar(f, `No lo mandamos: hay otro presupuesto con el N° ${f.numero}.`);
    else if (total === null) {
      revisar(f, lineas.sinPrecio.length && precios.length
        ? `No lo mandamos: falta el total (no encontramos en la lista el precio de ${enumerar(lineas.sinPrecio)}).`
        : 'No lo mandamos: falta el total.');
    } else if (total <= 0) revisar(f, 'No lo mandamos: el total tiene que ser mayor que cero.');
    else if (f.vence && f.vence < hoy) revisar(f, 'No lo mandamos: la fecha de «Vence» ya pasó.');
    else {
      const numero = f.numero || siguienteNumero();
      const reenvio = f.estado === 'reenviar';
      envios.push({
        fila: f.fila,
        numero,
        cliente: f.cliente,
        mail: f.mail,
        items: lineas.items,
        total,
        vence: f.vence || sumarDias(hoy, diasValidez),
        anotar: {
          numero: f.numero ? null : numero,
          fecha: f.fecha ? null : hoy,
          total: f.total === null ? total : null,
          vence: f.vence ? null : sumarDias(hoy, diasValidez),
        },
        reenvio,
        // El motivo de una vuelta anterior en que no se pudo mandar ya no corre.
        limpiarComentario: /^No lo mandamos/.test(f.comentario),
        clave: reenvio
          ? clave('presu', numero, 'reenvio', hoy)
          : clave('presu', numero, huellaTexto(`${f.mail}|${f.detalle}|${total}`)),
      });
    }
  } else if (f.estado === 'armar') {
    if (!f.detalle) {
      revisar(f, 'Falta el detalle: escribí qué te pidió el cliente.');
      continue;
    }
    const lineas = lineasDe(f.detalle, null, precios);
    if (lineas.suma !== null) {
      // Todo está en la lista: el total sale de los precios.
      anotar(f, 'total', lineas.suma);
      anotar(f, 'estado', 'Revisar');
      anotar(f, 'comentario', 'Lo calculamos con tu lista de precios: revisalo y poné «Enviar».');
      armados.push(quien(f));
    } else if (conIA && borradores.length < MAX_BORRADORES) {
      borradores.push({ fila: f.fila, cliente: f.cliente, pedido: f.detalle.slice(0, 2000), quien: quien(f) });
    } else if (conIA) {
      pendientes++;
    } else {
      revisar(f, precios.length
        ? `No encontramos en la lista el precio de ${enumerar(lineas.sinPrecio)}: completá el total y poné «Enviar».`
        : 'Para armarlo hace falta la lista de precios (o la opción de la IA): completá el total y poné «Enviar».');
    }
  } else if (f.estado === 'enviado') {
    if (f.vence && f.vence < hoy) {
      anotar(f, 'estado', 'Vencido');
      vencidos.push(quien(f));
    } else if (
      diasRecordatorio > 0 &&
      f.enviado &&
      diasEntre(f.enviado, hoy) >= diasRecordatorio &&
      NUMERO_VALIDO.test(f.numero) &&
      veces.get(f.numero) === 1 &&
      mailValido(f.mail) &&
      recordatorios.length < MAX_MAILS
    ) {
      const lineas = lineasDe(f.detalle, f.total, precios);
      recordatorios.push({
        fila: f.fila,
        numero: f.numero,
        cliente: f.cliente,
        mail: f.mail,
        items: lineas.items,
        total: f.total ?? lineas.suma,
        vence: f.vence,
        clave: clave('presu-rec', f.numero, f.enviado),
      });
    }
  }
}

const conMail = [...envios, ...recordatorios];
return [
  {
    json: {
      hoja,
      columnas: col,
      nuevas: nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)),
      envios,
      recordatorios,
      borradores,
      cambios,
      aRevisar,
      armados,
      vencidos,
      pendientes,
      precios: precios.slice(0, 300).map((p) => ({ producto: p.producto, precio: p.precio })),
      ids: conMail.map((p) => p.clave).join(','),
      links: conMail.map((p) => ({ numero: p.numero, mail: p.mail })),
    },
  },
];
