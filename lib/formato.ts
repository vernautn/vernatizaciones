const ZONA = "America/Argentina/Buenos_Aires";

const formatoFechaHora = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA,
  day: "numeric",
  month: "long",
  year: "numeric",
});

const relativo = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });

const lista = new Intl.ListFormat("es-AR", { type: "conjunction" });

/** "Gmail, Google Sheets y Google Drive" */
export function enumerar(textos: string[]) {
  return lista.format(textos);
}

export function fechaHora(iso: string) {
  return formatoFechaHora.format(new Date(iso));
}

export function fechaLarga(iso: string) {
  return formatoFecha.format(new Date(iso));
}

/** «$ 12.300» o «$ 12.300,50» (como en los mails de las automatizaciones). */
export function pesos(n: number) {
  return `$ ${n.toLocaleString("es-AR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** "hace 5 minutos", "ayer", "hace 3 días"… */
export function haceCuanto(iso: string, ahora = Date.now()) {
  const segundos = Math.round((new Date(iso).getTime() - ahora) / 1000);
  const abs = Math.abs(segundos);
  // La hora del panel se actualiza de a minuto: algo de recién puede parecer «en el futuro».
  if (abs < 45 || (segundos > 0 && segundos < 120)) return "recién";
  if (abs < 3600) return relativo.format(Math.round(segundos / 60), "minute");
  if (abs < 86400) return relativo.format(Math.round(segundos / 3600), "hour");
  if (abs < 86400 * 30) return relativo.format(Math.round(segundos / 86400), "day");
  return fechaLarga(iso);
}
