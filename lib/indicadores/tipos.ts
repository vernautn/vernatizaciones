/*
  Los números del negocio que calcula «Indicadores del negocio» (n8n,
  n8n/fuentes/indicadores/calcular.js) una vez por día y que muestra la
  pantalla «Indicadores». Todo es hasta `corte`, el último día cerrado.
*/

export interface Indicadores {
  version: 1;
  /** AAAA-MM-DD: el último día que incluyen los números (ayer, cuando se calcularon). */
  corte: string;
  mes: {
    /** AAAA-MM */
    clave: string;
    ventas: number;
    cantidad: number;
    ticket: number | null;
    /** Día del mes del corte y días que tiene el mes. */
    dia: number;
    dias: number;
    /** Lo vendido el mes anterior hasta el mismo día, y en todo ese mes. */
    anteriorMismaAltura: number;
    anteriorCompleto: number;
    /** % contra el mes anterior a la misma altura (null si no hubo ventas). */
    variacion: number | null;
    /** Cómo cerraría el mes (null con menos de 4 semanas de ventas). */
    proyeccion: number | null;
  };
  objetivo: {
    monto: number;
    /** % del objetivo ya vendido. */
    avance: number | null;
    /** % arriba o abajo del ritmo que hace falta para llegar. */
    ritmo: number | null;
    falta: number;
    /** Lo que hay que vender por día en lo que queda del mes (null el último día). */
    porDia: number | null;
  } | null;
  ayer: {
    fecha: string;
    ventas: number;
    cantidad: number;
    /** Lo que se suele vender ese día de la semana (promedio de las últimas 8). */
    habitual: number | null;
    anomalia: "" | "baja" | "alta";
  };
  /** Los últimos 30 días, del más viejo al corte. */
  porDia: { fecha: string; ventas: number }[];
  /** Los últimos 12 meses, del más viejo al mes del corte. */
  porMes: { mes: string; ventas: number; gastos: number | null }[];
  resultado: {
    gastos: number | null;
    resultado: number | null;
    margen: number | null;
    costoVendido: number | null;
    gananciaBruta: number | null;
    /** % de las ventas del mes en las que se reconocieron los productos (para el costo). */
    cobertura: number | null;
  } | null;
  clientes: {
    /** % de lo vendido en 12 meses que tiene cliente (el resto es mostrador). */
    identificadas: number | null;
    /** Clientes que compraron en los últimos 90 días. */
    activos: number;
    nuevos: number;
    recurrentes: number;
    retencion: number | null;
    baseRetencion: number;
    recompra: number | null;
    top: { nombre: string; ventas: number; compras: number; margen: number | null }[];
  };
}

/** Lo que guarda la web de cada cálculo. */
export interface IndicadoresGuardados {
  automatizacionId: string;
  /** Cuándo se calcularon (ISO). */
  calculadosEl: string;
  datos: Indicadores;
}
