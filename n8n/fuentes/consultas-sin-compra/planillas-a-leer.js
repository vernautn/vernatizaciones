// Las dos planillas que se cruzan: la de contactos (la del Seguimiento de
// clientes nuevos) y la de ventas. Puede ser la misma, en dos pestañas.
const config = $input.first().json;
return [
  { papel: 'contactos', id: config.planillaContactos },
  { papel: 'ventas', id: config.planillaVentas },
].map((json) => ({ json }));
