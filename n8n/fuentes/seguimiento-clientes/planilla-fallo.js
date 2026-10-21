// No se pudo leer o escribir la planilla de clientes. Se sigue igual: el
// vendedor ya tiene el contacto y la persona igual recibe la bienvenida.
return [{ json: { planillaFallo: true, paso: $prevNode.name } }];
