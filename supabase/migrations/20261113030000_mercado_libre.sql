-- Mercado Libre (pedido del usuario, 2026-11-13): la conexión de la cuenta de
-- vendedor y dos automatizaciones. Solo amplía los checks: no borra datos.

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
    'preguntas-mercadolibre', 'ventas-mercadolibre'
  )
);

alter table public.conexiones drop constraint conexiones_proveedor_check;
alter table public.conexiones add constraint conexiones_proveedor_check
  check (proveedor in ('google', 'mercadopago', 'mercadolibre', 'whatsapp', 'instagram', 'messenger'));

-- cuenta_id es el id de vendedor de Mercado Libre; una cuenta conectada pertenece a una sola empresa.
create unique index conexiones_mercadolibre_cuenta_key on public.conexiones (cuenta_id)
  where proveedor = 'mercadolibre' and conectada;
