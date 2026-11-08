// Las planillas que se cruzan: la de ventas y, si la configuraste, la de
// contactos del formulario (la del Seguimiento de clientes nuevos, con
// «Recomendado por»). Puede ser la misma, en dos pestañas.
const config = $input.first().json;
return [
  { papel: 'ventas', id: config.planillaVentas },
  ...(config.planillaContactos ? [{ papel: 'contactos', id: config.planillaContactos }] : []),
].map((json) => ({ json }));
