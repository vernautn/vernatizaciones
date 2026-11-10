-- Etapa 6b, módulo 6 (#73, interesados desde redes): el puntaje de la IA (de 0
-- a 100, qué tan probable es que la consulta termine en una venta) queda en
-- cada mensaje que llega, para la bandeja. Solo se agrega una columna.
alter table public.mensajes add column puntaje smallint check (puntaje between 0 and 100);
