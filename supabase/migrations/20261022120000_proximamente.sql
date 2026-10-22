-- Etapa 5: las automatizaciones que estaban en «Próximamente».

-- Los tipos nuevos de automatización.
alter table public.automatizaciones_activas drop constraint automatizaciones_activas_tipo_check;
alter table public.automatizaciones_activas add constraint automatizaciones_activas_tipo_check check (
  tipo in (
    'seguimiento-clientes', 'facturas-a-planilla', 'recordatorio-cobros', 'resumen-diario',
    'pago-mercadopago-venta', 'alerta-stock-bajo', 'respuestas-ia-mensajes'
  )
);

-- Mercado Pago como cuenta conectable. Los tokens viven solo en n8n (una
-- credencial OAuth2 que se renueva sola); acá queda su id y el de la cuenta.
alter table public.conexiones drop constraint conexiones_proveedor_check;
alter table public.conexiones add constraint conexiones_proveedor_check check (proveedor in ('google', 'mercadopago'));
alter table public.conexiones
  add column n8n_credencial text,
  add column cuenta_id text;

comment on column public.conexiones.n8n_credencial is
  'Id de la credencial en n8n de los proveedores con una sola credencial (Mercado Pago).';
comment on column public.conexiones.cuenta_id is
  'Id de la cuenta en el proveedor (en Mercado Pago, el user_id).';

-- Lo que ya procesó cada automatización (mails de Facturas, pagos de Mercado
-- Pago…), para no repetirlo. Antes era solo para Facturas.
alter table public.facturas_vistas rename to elementos_vistos;
alter table public.elementos_vistos rename column mensaje_id to clave;
alter table public.elementos_vistos rename column vista_el to visto_el;
alter table public.elementos_vistos rename constraint facturas_vistas_pkey to elementos_vistos_pkey;
alter table public.elementos_vistos rename constraint facturas_vistas_mensaje_id_check to elementos_vistos_clave_check;
alter table public.elementos_vistos rename constraint facturas_vistas_automatizacion_id_fkey to elementos_vistos_automatizacion_id_fkey;
