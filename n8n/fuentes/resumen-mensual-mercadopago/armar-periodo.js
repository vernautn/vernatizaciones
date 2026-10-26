// @incluir planillas
// El mes pasado, de punta a punta, en hora de Argentina (que no cambia de horario: -03:00).
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const [anio, mes] = hoyISO().split('-').map(Number);
const mesAnterior = mes === 1 ? 12 : mes - 1;
const anioAnterior = mes === 1 ? anio - 1 : anio;
const primero = `${anioAnterior}-${String(mesAnterior).padStart(2, '0')}-01`;
const ultimo = sumarDias(`${anio}-${String(mes).padStart(2, '0')}-01`, -1);
return [
  {
    json: {
      desde: `${primero}T00:00:00.000-03:00`,
      hasta: `${ultimo}T23:59:59.999-03:00`,
      mes: `${MESES[mesAnterior - 1]} de ${anioAnterior}`,
    },
  },
];
