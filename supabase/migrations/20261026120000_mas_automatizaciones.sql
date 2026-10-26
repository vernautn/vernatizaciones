-- Etapa 6: ocho automatizaciones más en el catálogo.

alter table public.automatizaciones_activas drop constraint automatizaciones_activas_tipo_check;
alter table public.automatizaciones_activas add constraint automatizaciones_activas_tipo_check check (
  tipo in (
    'seguimiento-clientes', 'facturas-a-planilla', 'recordatorio-cobros', 'resumen-diario',
    'pago-mercadopago-venta', 'alerta-stock-bajo', 'respuestas-ia-mensajes', 'respuestas-ia-instagram',
    'saludo-cumpleanos', 'pedido-resena', 'recordatorio-turnos', 'clientes-inactivos',
    'vencimientos-proveedores', 'reporte-semanal-ventas', 'resumen-mensual-mercadopago', 'aviso-venta-grande'
  )
);
