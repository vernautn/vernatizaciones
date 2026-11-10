// Lo que se anota en el Historial cuando alguien aprobó, rechazó o anotó un pago desde la página.
const { detalle } = $('Atender el pedido').first().json;
return [{ json: { resultado: 'ok', detalle: String(detalle ?? '').slice(0, 1900) } }];
