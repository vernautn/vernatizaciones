-- Publicaciones programadas en Instagram y en Facebook (pedido del usuario,
-- 2026-11-14). Solo amplía el check: no borra datos.

alter table public.automatizaciones_activas drop constraint automatizaciones_activas_tipo_check;
alter table public.automatizaciones_activas add constraint automatizaciones_activas_tipo_check check (
  tipo in (
    'seguimiento-clientes', 'facturas-a-planilla', 'recordatorio-cobros', 'resumen-diario',
    'pago-mercadopago-venta', 'alerta-stock-bajo', 'respuestas-ia-mensajes', 'respuestas-ia-instagram',
    'saludo-cumpleanos', 'pedido-resena', 'recordatorio-turnos', 'clientes-inactivos',
    'vencimientos-proveedores', 'reporte-semanal-ventas', 'resumen-mensual-mercadopago', 'aviso-venta-grande',
    'consultas-sin-compra', 'lista-clientes', 'reserva-turnos', 'aviso-problemas', 'revision-planillas',
    'copia-planillas', 'conciliacion-mercadopago', 'pagos-no-completados', 'control-pagos',
    'devoluciones-mercadopago', 'suscripciones-mercadopago', 'recompra', 'venta-cruzada', 'presupuestos',
    'referidos', 'links-pago', 'pedidos', 'cambios-devoluciones', 'ordenes-compra', 'rentabilidad',
    'reclamos', 'servicios-periodicos', 'campanias', 'etapas-cliente', 'contenido-redes',
    'respuestas-resenas', 'programa-puntos', 'control-gastos', 'pagos-proveedores',
    'vencimientos-documentos', 'equipo', 'tareas-equipo', 'indicadores', 'respuestas-ia-messenger', 'precios-dolar',
    'preguntas-mercadolibre', 'ventas-mercadolibre',
    'publicar-instagram', 'publicar-facebook'
  )
);
