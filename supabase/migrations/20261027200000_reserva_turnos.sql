-- Etapa 6: «Reserva de turnos» deja de estar en Próximamente.
-- Usa una cuarta credencial de Google en n8n (Google Calendar), con el mismo
-- token que las otras tres.

alter table public.automatizaciones_activas drop constraint automatizaciones_activas_tipo_check;
alter table public.automatizaciones_activas add constraint automatizaciones_activas_tipo_check check (
  tipo in (
    'seguimiento-clientes', 'facturas-a-planilla', 'recordatorio-cobros', 'resumen-diario',
    'pago-mercadopago-venta', 'alerta-stock-bajo', 'respuestas-ia-mensajes', 'respuestas-ia-instagram',
    'saludo-cumpleanos', 'pedido-resena', 'recordatorio-turnos', 'clientes-inactivos',
    'vencimientos-proveedores', 'reporte-semanal-ventas', 'resumen-mensual-mercadopago', 'aviso-venta-grande',
    'consultas-sin-compra', 'lista-clientes', 'reserva-turnos'
  )
);

alter table public.conexiones add column n8n_credencial_calendar text;
