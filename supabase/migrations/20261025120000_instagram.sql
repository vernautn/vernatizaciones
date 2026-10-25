-- Etapa 5: Respuestas automáticas con IA por Instagram.

alter table public.automatizaciones_activas drop constraint automatizaciones_activas_tipo_check;
alter table public.automatizaciones_activas add constraint automatizaciones_activas_tipo_check check (
  tipo in (
    'seguimiento-clientes', 'facturas-a-planilla', 'recordatorio-cobros', 'resumen-diario',
    'pago-mercadopago-venta', 'alerta-stock-bajo', 'respuestas-ia-mensajes', 'respuestas-ia-instagram'
  )
);

-- En la conexión de Instagram, cuenta_id es el id de la cuenta profesional
-- (el que llega en los avisos del webhook) y email, el @usuario para mostrar.
-- Igual que con WhatsApp, una cuenta conectada pertenece a una sola empresa.
create unique index conexiones_instagram_cuenta_key on public.conexiones (cuenta_id)
  where proveedor = 'instagram' and conectada;
