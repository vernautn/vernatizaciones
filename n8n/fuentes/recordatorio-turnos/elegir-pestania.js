// @incluir planillas
// La pestaña de los turnos: la del link, una que se llame «Turnos», «Agenda» o «Reservas», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((h) => h.properties ?? {});
const hoja = elegirHoja(hojas, $('Datos de la configuración').first().json.gid, [/turno/, /agenda/, /reserva/]);
if (!hoja) throw new Error('vz: La planilla de turnos no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title), titulo: hoja.title } }];
