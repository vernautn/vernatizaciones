// @incluir planillas
// @incluir mercadopago
// Un aviso por cada venta grande que todavía no se avisó (hasta 10 por vuelta).
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const config = $('Datos de la configuración').first().json;
return $('Ventas grandes')
  .first()
  .json.pagos.filter((p) => nuevas.has(p.id))
  .slice(0, 10)
  .map((p) => {
    const { fecha, hora } = enArgentina(p.aprobado);
    const monto = pesos(p.monto);
    const cliente = p.cliente || p.mail || 'un cliente';
    const detalle = p.descripcion || p.items.join(', ');
    const quien = cliente[0].toUpperCase() + cliente.slice(1);
    const lineas = [`${quien} te pagó ${monto} por Mercado Pago el ${fechaTexto(fecha)} a las ${hora}.`, '', `Medio de pago: ${medioDePago(p.tipo, p.cuotas)}.`];
    if (detalle) lineas.push(`Detalle: ${detalle}.`);
    if (p.mail) lineas.push(`Mail del cliente: ${p.mail}.`);
    lineas.push(`Operación de Mercado Pago: ${p.id}.`, '', `Te avisamos porque supera ${pesos(Number(config.montoMinimo) || 0)}.`);
    return {
      json: { clave: p.id, monto, cliente, asunto: `Entró un pago de ${monto} por Mercado Pago`, texto: lineas.join('\n') },
    };
  });
