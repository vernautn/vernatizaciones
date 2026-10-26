// Las planillas que se leen: la de la lista (siempre) y las de donde salen los
// clientes que la empresa configuró (contactos del formulario y ventas).
const config = $input.first().json;
return [
  { papel: 'lista', id: config.planillaLista },
  { papel: 'contactos', id: config.planillaContactos },
  { papel: 'ventas', id: config.planillaVentas },
]
  .filter((p) => p.id)
  .map((json) => ({ json }));
