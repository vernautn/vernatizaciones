-- Respuestas automáticas con IA por Facebook (Messenger): tercer canal de las
-- respuestas con IA. Solo amplía los checks: no borra ni cambia datos.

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
    'vencimientos-documentos', 'equipo', 'tareas-equipo', 'indicadores', 'respuestas-ia-messenger'
  )
);

alter table public.conexiones drop constraint conexiones_proveedor_check;
alter table public.conexiones add constraint conexiones_proveedor_check
  check (proveedor in ('google', 'mercadopago', 'whatsapp', 'instagram', 'messenger'));

alter table public.mensajes drop constraint mensajes_canal_check;
alter table public.mensajes add constraint mensajes_canal_check
  check (canal in ('whatsapp', 'instagram', 'messenger'));

alter table public.eventos_pendientes drop constraint eventos_pendientes_origen_check;
alter table public.eventos_pendientes add constraint eventos_pendientes_origen_check
  check (origen in ('formulario', 'whatsapp', 'instagram', 'messenger'));

-- En la conexión de Messenger, cuenta_id es el id de la página de Facebook (el
-- que llega en los avisos del webhook) y email, el nombre de la página. Una
-- página conectada pertenece a una sola empresa.
create unique index conexiones_messenger_cuenta_key on public.conexiones (cuenta_id)
  where proveedor = 'messenger' and conectada;
