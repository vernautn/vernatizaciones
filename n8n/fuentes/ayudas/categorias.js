// --- Categorías de gastos (n8n/fuentes/ayudas/categorias.js; no depende de otras ayudas) ---
// Las que usa Facturas para clasificar cada gasto si la empresa no eligió las suyas.
const CATEGORIAS_GASTOS = {
  'Mercadería': 'lo que se compra para vender',
  'Insumos': 'materiales y materia prima para producir o para el servicio',
  'Servicios': 'luz, gas, agua, internet y teléfono',
  'Alquiler': 'del local, la oficina o el depósito',
  'Impuestos': 'impuestos, tasas y contribuciones',
  'Sueldos y honorarios': 'sueldos, cargas sociales y honorarios de profesionales',
  'Logística': 'fletes, envíos, combustible y viáticos',
  'Publicidad': 'publicidad, marketing y diseño',
  'Mantenimiento': 'reparaciones, limpieza y mantenimiento',
  'Equipamiento': 'muebles, máquinas y herramientas',
  'Software': 'sistemas, aplicaciones y suscripciones',
  'Bancos y comisiones': 'gastos bancarios, comisiones y seguros',
  'Otros': 'lo que no entra en ninguna',
};

/** Las categorías de la configuración (separadas por comas, punto y coma o renglones), o las de siempre. Siempre termina en «Otros». */
function listaDeCategorias(texto) {
  const vistas = new Set();
  const lista = String(texto ?? '')
    .split(/[\n,;]+/)
    .map((c) => c.replace(/\s+/g, ' ').trim().slice(0, 40))
    .filter((c) => c && !vistas.has(c.toLowerCase()) && vistas.add(c.toLowerCase()))
    .slice(0, 30);
  const elegidas = lista.length ? lista : Object.keys(CATEGORIAS_GASTOS);
  return elegidas.some((c) => c.toLowerCase() === 'otros') ? elegidas : [...elegidas, 'Otros'];
}

/** Para la IA: la categoría con su explicación, si es una de las de siempre. */
const describirCategoria = (c) => (CATEGORIAS_GASTOS[c] ? `${c} (${CATEGORIAS_GASTOS[c]})` : c);

/** La categoría que devolvió la IA, si es una de la lista (si no, «Otros»). */
function categoriaDe(valor, lista) {
  const v = String(valor ?? '').trim().toLowerCase();
  return lista.find((c) => c.toLowerCase() === v) ?? lista.find((c) => c.toLowerCase() === 'otros') ?? 'Otros';
}
// --- Fin de las categorías ---
