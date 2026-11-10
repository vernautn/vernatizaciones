# Etapa 6b: ampliación del catálogo

Pedido del usuario (2026-11-07): ampliar el catálogo con un roadmap de 99 funcionalidades, organizado en nueve áreas y desarrollado en siete módulos, sin rehacer nada de lo que ya funciona. Cada módulo se cierra con su versión (`version-6.1` … `version-6.7`) y espera la autorización del usuario antes del siguiente.

| Módulo | Área | Versión |
|---|---|---|
| 1 | Seguridad y monitoreo | 6.1 |
| 2 | Finanzas y pagos (Mercado Pago) | 6.2 |
| 3 | Ventas y CRM | 6.3 |
| 4 | Pedidos, logística y stock | 6.4 |
| 5 | Atención al cliente y turnos | 6.5 |
| 6 | Marketing y adquisición de clientes | 6.6 |
| 7 | Administración, dirección y personal | 6.7 |

## Cómo está armado lo que ya existe

- **Catálogo**: `lib/catalogo/automatizaciones.ts` (una entrada por automatización: área, textos, campos de configuración, simulación de «Probar», permisos que necesita). La configuración, la simulación y las tarjetas se arman solas desde ahí.
- **Ejecución**: cada automatización activa es un workflow de n8n armado desde su plantilla (`n8n/templates`, generada desde `n8n/fuentes/<automatización>/`, con pruebas en `probar.mjs`). La web los crea, publica y despublica por la API de n8n.
- **Datos**: Supabase con RLS (`automatizaciones_activas`, `ejecuciones`, `conexiones`, `elementos_vistos`, `mensajes`, `avisos`; desde la 6.1 también `actividad`, `eventos_pendientes`, `mantenimiento` y `copias_planillas`; después `devoluciones` (6.2), `suscripciones` (6.6) e `indicadores` (6.7)). Lo que procesan las automatizaciones queda en las planillas de la empresa.
- **Errores**: un workflow compartido avisa cada falla a `/api/n8n/ejecuciones`, que la traduce a un mensaje claro (`lib/n8n/errores.ts`); lo ya procesado se marca en `elementos_vistos` para no repetir.
- **Integraciones**: Google (Sheets, Gmail, Drive, Calendar), Mercado Pago (OAuth, búsqueda de pagos), WhatsApp Cloud API e Instagram (webhook de Meta), Gemini (IA), formulario web y página de reservas propios.

## Las 19 automatizaciones que ya existen

Área nueva = cómo quedan ordenadas en las nueve áreas. «De punta a punta» = probada con cuentas y planillas reales.

| Automatización | Área nueva | Estado |
|---|---|---|
| Seguimiento de clientes nuevos (con IA y tarea) | Ventas y CRM | De punta a punta |
| Consultas que no terminaron en compra | Ventas y CRM | De punta a punta |
| Clientes que dejaron de comprar | Ventas y CRM | De punta a punta |
| Lista de clientes al día | Ventas y CRM | De punta a punta |
| Pago de Mercado Pago → venta registrada | Finanzas y pagos | De punta a punta (cuentas de prueba de MP); tareas sin probar con un pago real |
| Recordatorio de cobros | Finanzas y pagos | De punta a punta |
| Resumen mensual de Mercado Pago | Finanzas y pagos | De punta a punta |
| Aviso de venta grande | Finanzas y pagos | Probada automáticamente (falta un pago de prueba) |
| Facturas recibidas a planilla | Administración y proveedores | De punta a punta |
| Vencimientos a proveedores | Administración y proveedores | De punta a punta |
| Alerta de stock bajo | Pedidos, logística y stock | De punta a punta |
| Respuestas automáticas con IA por WhatsApp | Atención al cliente y turnos | Probada con mensajes simulados (falta Meta) |
| Respuestas automáticas con IA por Instagram | Atención al cliente y turnos | Probada con mensajes simulados (falta Meta) |
| Reserva de turnos | Atención al cliente y turnos | De punta a punta |
| Recordatorio de turnos | Atención al cliente y turnos | De punta a punta |
| Saludo de cumpleaños | Marketing y adquisición | De punta a punta |
| Pedido de reseña | Marketing y adquisición | De punta a punta |
| Resumen diario del negocio | Dirección y análisis | De punta a punta |
| Reporte semanal de ventas con IA | Dirección y análisis | De punta a punta |

## Matriz de las 99 funcionalidades

Estados: **Funcional** (existente y funcional) · **Incompleta** (existe una parte) · **Pendiente** (por desarrollar) · **Credenciales** (necesita una cuenta o un acceso que hoy no tenemos) · **Validación externa** (necesita la aprobación o la configuración de un tercero, como Meta o Google) · **No va sola** (no corresponde como automatización independiente: es parte de otra o de la plataforma).

### Ventas y CRM (módulo 3)

Cerrado en la Versión 6.3 (detalle abajo, en «Módulo 3»).

| # | Funcionalidad | Antes | Al cerrar 6.3 | Qué hay |
|---|---|---|---|---|
| 1 | Clasificación de prospectos con IA | Incompleta | **Funcional** (de punta a punta en el formulario; WhatsApp e Instagram probadas automáticamente) | Seguimiento con IA suma un puntaje de 0 a 100 (qué tan probable es la venta), en el aviso y en la planilla. Las Respuestas con IA por WhatsApp e Instagram clasifican cada consulta (tipo y puntaje) para el aviso y la tarea; el cliente no lo ve. |
| 2 | Asignación inteligente de vendedores | Pendiente | **Funcional** (probada automáticamente) | Seguimiento: campo «Repartir entre vendedores» (por tipo de consulta o por turnos; el mismo cliente, siempre al mismo vendedor). Sin vendedores cargados, como siempre. En la empresa B no hay vendedores cargados. |
| 3 | Centralización de prospectos de todos los canales | Incompleta | **Funcional** (de punta a punta) | Lista de clientes completa «Tipo»: Cliente (compró) o Prospecto (todavía no). Solo cambia lo que ella misma escribió. |
| 4 | Detección y unificación de duplicados | Incompleta | **Funcional** (de punta a punta) | Lista de clientes marca en «Posible duplicado» las filas repetidas que ya estaban (mismo mail, teléfono o Instagram) y lo dice en el Historial. No borra ni junta nada sola. |
| 5 | Recuperación de formularios incompletos | Pendiente | **No se hace** (privacidad) | Habría que guardar lo que una persona escribió y no mandó. Queda descartado: va contra lo que esa persona decidió. |
| 6 | Generación automática de presupuestos | Pendiente | **Funcional** (de punta a punta, con IA real) | «Presupuestos con aceptación online»: «Armar» calcula el total con la lista de precios; si no alcanza y se eligió, la IA arma las líneas (los precios los pone la lista, nunca la IA). Todo queda en «Revisar». |
| 7 | Seguimiento de presupuestos enviados | Pendiente | **Funcional** (de punta a punta) | La misma: recordatorio único a los días elegidos y «Vencido» pasada la fecha. |
| 8 | Aprobación y firma de presupuestos | Pendiente / Credenciales | **Aprobación funcional** (de punta a punta) · **Firma: credenciales** | Link propio y firmado para aceptar o rechazar, con comentario; queda en la planilla y avisa a la empresa. La firma con validez legal sigue necesitando un proveedor de firma electrónica. |
| 9 | Recuperación de carritos abandonados | Credenciales | **Credenciales** (sin cambios) | Necesita la tienda online (Tiendanube, WooCommerce, Shopify). |
| 10 | Recuperación de links de pago abandonados | Pendiente | **Funcional** (con Mercado Pago real; el pago de un link nuestro no se puede probar con cuentas de prueba) | «Links de pago con seguimiento»: crea el link desde la planilla, lo manda, detecta el pago por su referencia, recuerda una vez y vence. |
| 11 | Venta cruzada inteligente | Pendiente | **Funcional** (de punta a punta) | «Ideas de venta cruzada»: los lunes, qué ofrecerle a cada cliente según lo que compran juntos los demás (sin IA: cuentas sobre las ventas). |
| 12 | Recordatorios de recompra | Incompleta | **Funcional** (de punta a punta) | «Recordatorio de recompra»: por el ciclo de cada producto (fijo o aprendido de las ventas), una vez por compra. |
| 13 | Clientes con riesgo de abandono | Incompleta | **Funcional** (de punta a punta) | Clientes que dejaron de comprar: criterio nuevo «según la frecuencia de cada cliente» (más del doble de lo que suele tardar). |
| 14 | Programa de referidos | Pendiente | **Funcional** (de punta a punta) | «Programa de referidos» y el campo «¿Quién te recomendó?» del formulario web. |

### Finanzas y pagos (módulo 2)

Cerrado en la Versión 6.2 (detalle abajo, en «Módulo 2»).

| # | Funcionalidad | Antes | Al cerrar 6.2 | Qué hay |
|---|---|---|---|---|
| 15 | Recuperación de pagos rechazados | Pendiente | **Funcional** (con integración real) | «Pagos que no se completaron»: rechazados que el cliente no volvió a pagar; aviso a la empresa y, si se elige, mail al cliente con el link de pago. |
| 16 | Seguimiento de pagos pendientes | Pendiente | **Funcional** (con integración real) | La misma: pendientes y en revisión; recordatorio al cliente el día antes de que venza. |
| 17 | Detección de pagos duplicados | Pendiente | **Funcional** (con integración real) | «Control de pagos»: mismo cliente y monto, por la misma compra o con menos de una hora. |
| 18 | Conciliación de Mercado Pago | Incompleta | **Funcional** (de punta a punta) | «Conciliación semanal de Mercado Pago»: cobros que no están en la planilla (por N° de operación o por fecha y monto) y ventas devueltas o con contracargo. |
| 19 | Solicitudes de devolución | Pendiente | **Funcional** (de punta a punta) | «Devoluciones de Mercado Pago»: se pide desde Activas y alguien la aprueba; idempotente y con doble control. Devolución real de $ 100 en la cuenta de prueba (con el OK del usuario). |
| 20 | Seguimiento de reembolsos | Pendiente | **Funcional** (de punta a punta) | La misma: cada hora avisa las devoluciones que salieron (también las hechas en Mercado Pago). |
| 21 | Contracargos | Pendiente / Validación externa | **Funcional** (con integración real) | «Control de pagos»: contracargos y reclamos por consulta cada 30 minutos (sin webhooks: los avisos al instante quedan para la etapa 7). |
| 22 | Alertas de posibles fraudes | Pendiente | **Funcional** (con integración real) | «Control de pagos»: aprobado después de varios rechazos, rechazos por seguridad, muchas tarjetas en un día. Son señales para revisar, no certezas. |
| 23 | Gestión de suscripciones | Pendiente | **Funcional** (con integración real) | «Suscripciones de Mercado Pago»: altas, pausas y bajas. |
| 24 | Suscripciones con problemas de cobro | Pendiente | **Funcional** (con integración real) | La misma: cobros rechazados, con mail opcional al suscriptor. |
| 25 | Facturación automática después del pago | Credenciales | **Credenciales** (sin cambios) | Necesita el certificado de ARCA (factura electrónica) o la cuenta de un sistema de facturación con API. |
| 26 | Control de comisiones | Incompleta | **Funcional** (de punta a punta) | El Resumen mensual suma la comisión de cada medio de pago; la conciliación, la de la semana. |
| 27 | Proyección de dinero por cobrar | Pendiente | **Funcional** (de punta a punta) | La conciliación muestra la plata por acreditar por día y los pagos en espera. |

«Con integración real» = corrida contra la API de Mercado Pago de la cuenta de prueba de B, que no tiene rechazos, contracargos ni suscripciones: la lógica de esos casos está cubierta por pruebas automáticas.

### Administración y proveedores (módulo 7)

Cerrado en la Versión 6.7 (detalle abajo, en «Módulo 7»).

| # | Funcionalidad | Antes | Al cerrar 6.7 | Qué hay |
|---|---|---|---|---|
| 28 | Clasificación automática de gastos | Incompleta | **Funcional** (con integración real: Gemini y Sheets; falta la corrida con Gmail) | Facturas recibidas: la IA pone cada gasto en una categoría (las de la empresa o las de siempre) y la planilla suma «Categoría» si no la tiene. |
| 29 | Facturas duplicadas | Incompleta | **Funcional** (de punta a punta en Control de gastos y Pagos; en Facturas, con integración real) | Facturas no carga dos veces la misma factura (emisor, tipo, letra y número, aunque esté escrita distinto o llegue dos veces en la misma vuelta). «Control de gastos» avisa las repetidas que ya están en la planilla y «Pagos a proveedores» las marca antes de pagar. |
| 30 | Facturas contra órdenes de compra | Pendiente | **Funcional** (de punta a punta) | «Control de gastos»: cada factura queda anotada en su orden («Factura») y avisa si el monto difiere más que la tolerancia o si no tiene orden. |
| 31 | Aprobación de pagos a proveedores | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Pagos a proveedores con aprobación»: link personal para quien aprueba (aprobar o rechazar con motivo); queda quién y cuándo. Nada se paga solo. |
| 32 | Registro de comprobantes de pago | Pendiente | **Funcional** (de punta a punta) | La misma: quien paga anota fecha, medio y número de operación desde su link. No guarda el PDF del comprobante (se puede pegar el link en la planilla). |
| 33 | Seguimiento de cuentas por cobrar | Funcional | **Funcional** (sin cambios) | Recordatorio de cobros. |
| 34 | Presupuestos por departamento | Pendiente | **Funcional** (de punta a punta) | «Control de gastos»: presupuesto mensual por categoría o por área, con gastado, disponible y % usado en la planilla, y aviso antes de pasarse. |
| 35 | Contratos y documentación | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Vencimientos de documentos y capacitaciones». |
| 36 | Cambios de precios de proveedores | Pendiente | **Funcional** (de punta a punta el aviso; la carga de productos, con integración real) | Facturas guarda cada producto con su precio en una planilla de precios (opcional) y «Control de gastos» avisa las subas. |

### Pedidos, logística y stock (módulo 4)

Cerrado en la Versión 6.4 (detalle abajo, en «Módulo 4»).

| # | Funcionalidad | Antes | Al cerrar 6.4 | Qué hay |
|---|---|---|---|---|
| 37 | Gestión de pedidos después de una compra | Incompleta | **Funcional** (de punta a punta) | «Seguimiento de pedidos»: un aviso al cliente por cada cambio de estado. Sirve la planilla de ventas de Pago de Mercado Pago con una columna «Estado» (cada pago nuevo entra como pedido «Nuevo»). |
| 38 | Preparación de pedidos | Incompleta | **Funcional** (de punta a punta) | La misma: hoja del día con qué preparar y cuánto de cada producto. |
| 39 | Etiquetas de envío | Credenciales | **Credenciales** (sin cambios) | Mercado Envíos, Andreani, OCA o Correo Argentino. |
| 40 | Seguimiento de envíos | Credenciales | **Parcial** (de punta a punta con la planilla) · **Credenciales** con el transportista | El aviso «en camino» lleva el link de seguimiento que cargues. Seguir el envío solo necesita la cuenta del transportista. |
| 41 | Entregas demoradas | Credenciales | **Funcional con la planilla** (de punta a punta) | Envíos que tardan más de los días elegidos y pedidos listos sin retirar, en la hoja del día. Sin el transportista, cuenta desde que el pedido pasó a «Enviado». |
| 42 | Entregas fallidas | Credenciales | **Funcional con la planilla** (probada automáticamente) | «No entregado» avisa al cliente para coordinar y queda en la hoja del día. Detectarlo solo necesita el transportista. |
| 43 | Cambios y devoluciones | Pendiente | **Funcional** (de punta a punta) | «Cambios, devoluciones y garantías»: aviso a la empresa por cada pedido nuevo (sirve un Formulario de Google), avisos al cliente en cada paso y recordatorio de los que esperan respuesta. |
| 44 | Garantías | Pendiente | **Funcional** (de punta a punta) | La misma: control del plazo por tipo (cambio, devolución, garantía). No rechaza nada solo. |
| 45 | Inventario multicanal | Credenciales | **Credenciales** (sin cambios) | Tienda online o Mercado Libre. |
| 46 | Predicción de demanda | Pendiente | **Funcional** (de punta a punta) | «Órdenes de compra»: ritmo de venta de las últimas 8 semanas por producto y cuántos días alcanza el stock. Sin IA: cuentas sobre las ventas. |
| 47 | Órdenes de compra automáticas | Incompleta | **Funcional** (de punta a punta) | «Órdenes de compra a proveedores»: borradores por proveedor que la empresa aprueba con «Enviar» (nada sale solo). |
| 48 | Seguimiento de órdenes a proveedores | Pendiente | **Funcional** (de punta a punta) | La misma: «Enviada» con la fecha de llegada esperada y aviso si se atrasa. |
| 49 | Vencimientos de productos | Pendiente | **Funcional** (de punta a punta) | Alerta de stock bajo: con la columna «Vence», lo que vence pronto o ya venció y tiene stock. |
| 50 | Diferencias de inventario | Pendiente | **Funcional** (de punta a punta) | Alerta de stock bajo: con la columna «Contado», las diferencias con «Stock», valorizadas con «Costo». |
| 51 | Rentabilidad por producto | Pendiente | **Funcional** (de punta a punta) | «Rentabilidad por producto»: reporte mensual de ganancia por producto (se completa con la 83 en el módulo 7). |

### Atención al cliente y turnos (módulo 5)

Cerrado en la Versión 6.5 (detalle abajo, en «Módulo 5»).

| # | Funcionalidad | Antes | Al cerrar 6.5 | Qué hay |
|---|---|---|---|---|
| 52 | Bandeja de entrada unificada | Incompleta / Validación externa | **Funcional** (con integración real) · **Validación externa** con cuentas de Meta | Pantalla «Mensajes» del panel: las conversaciones de WhatsApp e Instagram, lo que respondió la IA, las que esperan a una persona y «marcar como atendida». Probada con la base, Gemini y Google reales y mensajes de prueba; falta Meta para mensajes reales. Responder desde el panel queda para cuando esté Meta (no se puede probar el envío). |
| 53 | Clasificación de consultas | Incompleta | **Funcional** (con integración real) | Cada mensaje queda clasificado en la base (presupuesto, pedido, turno, reclamo, consulta u otra), también si no se le pudo responder; se ve en la bandeja. |
| 54 | Respuestas con información actualizada | Incompleta / Validación externa | **Funcional** (con integración real) · **Validación externa** para el envío | Planilla opcional «con información al día» (precios, stock, horarios) que la IA lee en cada mensaje; si falla, responde con lo de la configuración y el Historial lo dice. Probada con Gemini y Google reales: respondió precio y stock de la planilla. |
| 55 | Derivación a un humano | Validación externa | **Funcional** (con integración real) · **Validación externa** para el envío | Además del mail, la conversación queda «esperando a una persona» en la bandeja hasta que alguien la marca atendida. |
| 56 | Clientes insatisfechos | Incompleta | **Funcional** (con integración real) | La IA marca al cliente disconforme: siempre se deriva, el mail dice «está disconforme», la tarea lo anota y la bandeja lo filtra. Probada con Gemini real (reclamo de una mesa rayada). |
| 57 | Tiempos de respuesta | Pendiente | **Funcional** (de punta a punta en el panel) | En la bandeja: lo que tarda la IA en responder y lo que tarda la empresa en atender lo que esperaba a una persona (medianas de 30 días), y la que más espera. |
| 58 | Reclamos abiertos | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Reclamos de clientes»: planilla con N° y estado; suma sola los reclamos de WhatsApp e Instagram y los del formulario; aviso al cliente en cada paso y resumen diario de abiertos y fuera de plazo. |
| 59 | Confirmación de turnos | Funcional | **Funcional** (de punta a punta) | La confirmación de Reserva de turnos ahora lleva el link del turno. |
| 60 | Reprogramación de turnos | Pendiente | **Funcional** (de punta a punta) | Página `/turno/<token>` (link firmado con el mail del cliente): cambiar el día o la hora (planilla, Google Calendar y mails) o cancelar. |
| 61 | Lista de espera | Pendiente | **Funcional** (de punta a punta) | En la página de reservas: «Anotarme en la lista de espera» para un día; si alguien cancela un turno de ese día desde su link, les avisamos (una vez por horario). |
| 62 | Prevención de ausencias | Incompleta | **Funcional** (de punta a punta) | El recordatorio lleva el link para confirmar que viene (queda «Confirmado» en la planilla), cambiar o cancelar. |
| 63 | Seguimiento posterior al servicio | Incompleta | **Funcional** (de punta a punta) | Recordatorio de turnos: opción de escribirle el día después a los que vinieron (no a los cancelados ni «Ausente»), con el link de la reseña. |
| 64 | Servicios periódicos | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Servicios periódicos»: cada cuántos días vuelve cada servicio; les escribe a los que les toca, con el link de la página de reservas. |

### Marketing y adquisición de clientes (módulo 6)

Cerrado en la Versión 6.6 (detalle abajo, en «Módulo 6»).

| # | Funcionalidad | Antes | Al cerrar 6.6 | Qué hay |
|---|---|---|---|---|
| 65 | Atribución de campañas | Credenciales | **Funcional sin anuncios** (de punta a punta) · **Credenciales** con Meta Ads o Google Ads | El formulario web guarda de qué anuncio (utm_) o sitio llegó cada contacto en «Campaña», y la Lista de clientes lo lleva a cada cliente (con sus compras). Los números de los anuncios (costo, clics) necesitan las cuentas de publicidad. |
| 66 | Segmentación de clientes | Incompleta | **Funcional** (de punta a punta) | Lista de clientes: «Segmento» (Nuevo, Frecuente, VIP, En riesgo, Inactivo, Ocasional, Prospecto), respetando lo que escriba la empresa. |
| 67 | Campañas por comportamiento | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Campañas por mail»: por segmento, con prueba, borrador con IA y envío de a tandas con tope por día; nada sale sin «Enviar». Baja de los mails promocionales en todas las que escriben a clientes. |
| 68 | Marketing por etapas del ciclo de vida | Incompleta | **Funcional** (de punta a punta) | Automatización nueva «Etapas del cliente»: primera compra, cliente frecuente y VIP; se completa con Seguimiento, Pedido de reseña, Recompra, Cumpleaños y Clientes que dejaron de comprar. |
| 69 | Reseñas negativas | Credenciales / Validación externa | **Funcional con planilla** (de punta a punta) · **Credenciales** para traerlas solas | «Respuestas sugeridas para tus reseñas»: las negativas (por estrellas o porque se quejan) llegan por mail. Leerlas solas de Google necesita el acceso a Business Profile. |
| 70 | Respuestas sugeridas a reseñas | Credenciales / Validación externa | **Funcional con planilla** (de punta a punta) · **Credenciales** para publicarlas solas | La misma: la IA sugiere cada respuesta (sin prometer nada) y la empresa la publica. |
| 71 | Contenido para redes con IA | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Contenido para redes con IA»: ideas de la semana con el negocio y los productos con stock, en «Borrador». |
| 72 | Calendario de publicaciones | Validación externa | **Funcional con recordatorio** (de punta a punta) · **Validación externa** para publicar solo | La planilla es el calendario: las «Aprobada» llegan por mail el día que tocan, listas para copiar. Publicar solo en Instagram o Facebook necesita Meta. |
| 73 | Interesados desde redes | Incompleta / Credenciales | **Funcional con mensajes de prueba** · **Validación externa** (Meta) | Cada mensaje guarda el puntaje de la IA (ganas de comprar); en Mensajes, «Interés alto» y «Interesados en comprar». La Lista de clientes ya suma a quienes escriben por WhatsApp e Instagram. Los anuncios de clientes potenciales de Meta necesitan acceso. |
| 74 | Resultados publicitarios | Credenciales | **Credenciales** (sin cambios) | Meta Ads o Google Ads. Mientras, «Campaña» en la Lista de clientes dice de qué anuncio vino cada cliente y cuánto compró. |
| 75 | Fidelización y recompensas | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Programa de puntos»: puntos por compra, canjes que anota la empresa y aviso del premio. |

### Dirección y análisis del negocio (módulo 7)

Cerrado en la Versión 6.7 (detalle abajo, en «Módulo 7»).

| # | Funcionalidad | Antes | Al cerrar 6.7 | Qué hay |
|---|---|---|---|---|
| 76 | Panel de indicadores | Incompleta | **Funcional** (de punta a punta) | Pantalla «Indicadores» del panel, con los números que calcula todos los días la automatización nueva «Indicadores del negocio». |
| 77 | Anomalías en ventas | Pendiente | **Funcional** (de punta a punta) | Ayer contra un día igual de las últimas 8 semanas: aviso por mail y en la pantalla si fue menos de la mitad o más del doble. |
| 78 | Objetivos contra resultados | Pendiente | **Funcional** (de punta a punta; el aviso de objetivo cumplido, probado automáticamente) | Objetivo de ventas del mes: avance, ritmo y cuánto hay que vender por día. |
| 79 | Predicción de ventas | Pendiente | **Funcional** (de punta a punta) | Cómo cerraría el mes, según lo que se vende cada día de la semana (sin IA: cuentas sobre las ventas). |
| 80 | Rentabilidad real | Pendiente | **Funcional** (de punta a punta) | Resultado del mes: ventas menos los gastos de la planilla de gastos; con costos, lo que deja lo vendido. No resta las comisiones de Mercado Pago (están en el Resumen mensual de Mercado Pago). |
| 81 | Clientes por rentabilidad | Pendiente | **Funcional** (de punta a punta) | Los que más compraron en el año y cuánto dejó cada uno (venta menos costo). |
| 82 | Retención | Pendiente | **Funcional** (probada automáticamente; en la empresa B no había clientes suficientes para calcularla) | De quienes compraron hace 3 a 6 meses, cuántos volvieron; clientes nuevos, los que vuelven y cuántos compraron más de una vez. |
| 83 | Productos poco rentables | No va sola | **No va sola** (sin cambios) | Es parte de 51 (Rentabilidad por producto). |
| 84 | Necesidades de personal | No va sola | **No va sola** (sin cambios) | Sale de la demanda (46) y los turnos; queda para después. |

### Personal y organización interna (módulo 7)

Cerrado en la Versión 6.7 (detalle abajo, en «Módulo 7»).

| # | Funcionalidad | Antes | Al cerrar 6.7 | Qué hay |
|---|---|---|---|---|
| 85 | Incorporación de empleados | Pendiente / Credenciales | **Funcional** (de punta a punta) · **Credenciales** para crear las cuentas solas | Automatización nueva «Equipo: ingresos, egresos y ausencias»: aviso, los pasos de ingreso como tareas y mail de bienvenida. Crear cuentas de Google Workspace necesita un administrador: queda como un paso de la lista. |
| 86 | Bajas de empleados | Pendiente / Credenciales | **Funcional** (de punta a punta) · **Credenciales** para quitar los accesos solos | La misma: aviso y los pasos de egreso como tareas. |
| 87 | Asignación de tareas | Incompleta | **Funcional** (de punta a punta) | Automatización nueva «Tareas del equipo»: reparte las tareas sin responsable según las reglas de la empresa y le avisa a cada persona. Las tareas que anotan las automatizaciones pueden llevar responsable. |
| 88 | Tareas vencidas | Incompleta | **Funcional** (de punta a punta) | La misma: resumen diario para cada persona y las vencidas para la empresa. |
| 89 | Disponibilidad del personal | Pendiente | **Funcional** (de punta a punta) | «Equipo»: ausencias de la próxima semana, con las tareas que esa persona tiene para esos días. |
| 90 | Recordatorios de capacitaciones | Pendiente | **Funcional** (de punta a punta) | «Vencimientos de documentos y capacitaciones»: aviso a la empresa y a la persona antes del día. |

### Seguridad y monitoreo (módulo 1)

Cerrado en la Versión 6.1 (detalle abajo, en «Módulo 1»).

| # | Funcionalidad | Antes | Al cerrar 6.1 | Qué hay |
|---|---|---|---|---|
| 91 | Monitor general | Incompleta | **Funcional** (de punta a punta) | «Cómo vienen tus automatizaciones» en Inicio y la salud en cada tarjeta de Activas: funciona, atrasada, falló, se va a reintentar, la última vuelta se cortó, hay pedidos esperando, falta una cuenta. |
| 92 | Alertas de automatizaciones fallidas | Incompleta | **Funcional** (de punta a punta) | Automatización nueva «Aviso de problemas en tus automatizaciones»: un mail diario solo si hay algo. |
| 93 | Reintentos automáticos | Incompleta | **Funcional** (con integración real) | Las diarias, semanales y mensuales que fallan por un problema pasajero se vuelven a correr solas (hasta 3 veces), solo si no habían mandado ni escrito nada. |
| 94 | Eventos no procesados | Pendiente | **Funcional** (con integración real) | Formularios y mensajes que llegan con n8n caído quedan en espera y se entregan cuando vuelve; lo que n8n no pudo anotar con la web caída se recupera (con sus claves, sin duplicar). |
| 95 | Registro de actividad | Pendiente | **Funcional** (de punta a punta) | Historial → «Cambios en tu cuenta»: quién activó, cambió, pausó, probó, conectó o desconectó, y lo que hizo el sistema solo (reintentos, recuperaciones, cuentas vencidas). |
| 96 | Credenciales y conexiones | Incompleta | **Funcional** (de punta a punta) | En Conexiones, quién usa cada cuenta y cuándo anduvo bien por última vez; las cuentas vencidas entran en el monitor y en el aviso diario. |
| 97 | Calidad de datos | Incompleta | **Funcional** (de punta a punta) | Automatización nueva «Revisión de tus planillas»: avisa si una planilla no se abre, perdió la pestaña del link o no tiene las columnas esperadas. |
| 98 | Copias de seguridad | Pendiente | **Funcional** (de punta a punta) | Automatización nueva «Copia de seguridad de tus planillas» y `scripts/respaldo-plataforma.mjs` (Supabase y n8n). En producción, el respaldo de la plataforma se programa en el servidor (etapa 7). |
| 99 | Pruebas de recuperación | Pendiente | **Funcional** (con integración real) | Cada copia de planilla se verifica al hacerla (cantidad de celdas y huella del contenido por pestaña); el respaldo de la plataforma también. Las recuperaciones del mantenimiento se probaron con la web y n8n apagados. |

## Dependencias entre módulos

- Las alertas, los reintentos y el monitor (módulo 1) los usan todas las demás: van primero.
- Finanzas (módulo 2) reutiliza la búsqueda de pagos de Mercado Pago; contracargos y avisos al instante necesitan webhooks de Mercado Pago con dominio público (etapa 7).
- Ventas (módulo 3) y Marketing (módulo 6) usan Lista de clientes y Seguimiento con IA.
- Atención (módulo 5) con cuentas reales depende de Meta (etapa 7).
- Logística (módulo 4): etiquetas y seguimiento de envíos necesitan la cuenta del transportista.

## Módulo 1: Seguridad y monitoreo (Versión 6.1, 2026-11-07)

### Automatizaciones incorporadas (el catálogo pasa de 19 a 22)

| Automatización | Qué hace | Estado |
|---|---|---|
| Aviso de problemas en tus automatizaciones | Todos los días a la hora elegida revisa las demás (fallas de las últimas 24 horas y lo que pide atención en el monitor) y, solo si hay algo, manda un mail. | De punta a punta (empresa B: mail real con una falla real de las últimas 24 horas) |
| Revisión de tus planillas | Todos los días abre las planillas de las automatizaciones funcionando y avisa solo lo que seguro está mal. | De punta a punta (empresa B: sin problemas, y con dos links rotos a propósito, que detectó y avisó) |
| Copia de seguridad de tus planillas | Todos los días deja una copia de cada planilla (datos y fórmulas de todas las pestañas) en el Drive de la empresa y la verifica. Las versiones de días anteriores quedan en el historial de versiones de cada copia. En Activas se ven las copias con su link. | De punta a punta (empresa B: 6 planillas, tres vueltas: crear, reemplazar y verificar por huella) |

Las tres están en el área nueva «Seguridad y monitoreo». En la empresa B quedaron **en pausa** después de probarlas (como las demás de prueba).

### Lo que se amplió (sin cambiar cómo se usan las 19)

- **Mantenimiento automático** (`lib/n8n/mantenimiento.ts`, workflow compartido «vernatizaciones · mantenimiento», cada 5 minutos): recupera lo que quedó sin anotar, actualiza cuándo corrió cada automatización, corre los reintentos y entrega lo que quedó esperando. Vale para las 19.
- **Registro compartido** (`lib/n8n/registro.ts`): `/api/n8n/ejecuciones` y el mantenimiento anotan igual. Si falla un paso que le habla a la web, el problema es nuestro: no se anota como error de la empresa; si era «Registrar en el historial», se arma lo que quería anotar desde los datos de la ejecución.
- **Seguimiento de clientes y las Respuestas con IA**: si n8n no responde, el contacto o el mensaje queda en espera (`eventos_pendientes`) y se entrega después (formularios hasta 7 días, mensajes hasta 1 día; si no, queda en el Historial para que se ocupe la empresa). A quien completa el formulario se le dice que lo recibimos, porque es así.
- **Las diarias, semanales y mensuales** se reintentan solas ante problemas pasajeros.
- **Registro de actividad** en el Historial, **monitor** en Inicio y Activas, **control de conexiones** en Conexiones.

### Pruebas realizadas y resultados

- **Automáticas**: `npm test` (19 pruebas de las reglas de recuperación, reintentos y salud, con las plantillas reales); las pruebas de los nodos de las 22 plantillas (todas pasan; las 19 originales sin cambios: regenerarlas no cambia nada); `scripts/probar-rls.mjs` (32 controles, con las tablas nuevas); `tsc`, ESLint y `next build`.
- **Con integración real** (n8n y Supabase reales, empresa B):
  - Web apagada y una automatización que falla al consultar la web: no ensucia el Historial ni se reintenta (era una prueba a mano de una que corre cada hora).
  - Reintento programado: el mantenimiento la volvió a correr, anotó el resultado y quedó en «Cambios en tu cuenta».
  - Web apagada justo en «Registrar en el historial»: al volver, se recuperó tal cual (mismo detalle y número de ejecución), disparado por `/api/n8n/nuevos`.
  - n8n apagado y un contacto por el formulario: quedó en espera, se respondió «recibido» y se entregó al volver n8n; uno vencido quedó avisado en el Historial. El mantenimiento no se rompe con n8n caído.
  - El mantenimiento programado en n8n llama a la web solo y el monitor se actualiza.
- **De punta a punta**: las tres automatizaciones nuevas (arriba), el monitor, el control de conexiones y el registro de actividad.
- **Respaldo de la plataforma**: 12 tablas, usuarios y 24 workflows guardados y verificados.

### Errores encontrados y corregidos

- La base tiene una lista fija de tipos de automatización (`automatizaciones_activas_tipo_check`): la primera activación del aviso falló («No pudimos guardar») y la web deshizo bien el workflow en n8n. Se amplió la lista con una migración por automatización nueva.
- Turbopack se quedó con la plantilla vieja de la copia de seguridad (pasa a veces, está anotado en CLAUDE.md): se reinició la web y se volvió a sincronizar.

### Lo que no se probó con integraciones reales

- El paso del contacto en espera a «Seguimiento de clientes» con sus mails reales (para no mandar mails de prueba se entregó a «Lista de clientes»).
- Mensajes de WhatsApp e Instagram en espera: dependen de Meta (etapa 7).
- La recuperación con claves de un pago de Mercado Pago o un mail de Facturas reales (probada con pruebas automáticas sobre las plantillas reales).
- El respaldo de la plataforma en producción (etapa 7: programarlo en el servidor y sumar las credenciales cifradas de n8n).

### Pendiente para producción (etapa 7)

- Programar `scripts/respaldo-plataforma.mjs` en el servidor (o usar las copias de Supabase Pro) y guardar `N8N_ENCRYPTION_KEY` aparte.
- El aviso de problemas sale por el Gmail de la empresa: si lo que falla es justamente Gmail, no llega. Con el SMTP propio de producción se puede mandar desde la plataforma.

## Módulo 2: Finanzas y Mercado Pago (Versión 6.2, 2026-11-08)

### Automatizaciones incorporadas (el catálogo pasa de 22 a 27)

| Automatización | Qué hace | Estado |
|---|---|---|
| Conciliación semanal de Mercado Pago | Cada lunes cruza los cobros de los últimos 30 días con la planilla de ventas (por N° de operación o, si no está esa columna, por fecha y monto), avisa ventas devueltas o con contracargo, resume la semana y muestra la plata por acreditar por día. | De punta a punta (empresa B: cruzó el cobro real de $ 2.500 con su fila y calculó bien los $ 2.397,50 a acreditar el 09/11) |
| Pagos que no se completaron | Cada 30 minutos: rechazados (agrupados, solo si el cliente no volvió a pagar) y pendientes. Aviso a la empresa y, si se elige, mail al cliente (nunca a los rechazados por seguridad). | Con integración real (sin casos en la cuenta de prueba) + 9 pruebas automáticas |
| Control de pagos: duplicados, contracargos y posibles fraudes | Cada 30 minutos: pagos duplicados, contracargos y reclamos (también de pagos viejos) y señales de posible fraude. | Con integración real + 6 pruebas automáticas |
| Devoluciones de Mercado Pago | Pedidos de devolución desde Activas que alguien tiene que aprobar; seguimiento de las devoluciones cada hora. | De punta a punta (2026-11-08, con el OK del usuario): pedido y aprobación desde el panel, Mercado Pago devolvió $ 100 de la operación 184549317391 (devolución 3495581633; quedan $ 2.400 devolvibles), Historial y actividad con quién pidió y quién aprobó, aviso por mail de la devolución y la segunda vuelta no lo repitió. También: monto mayor al permitido frenado por n8n y webhook sin el secreto rechazado (403). |
| Suscripciones de Mercado Pago | Cada hora: altas, pausas, bajas y cobros rechazados de suscripciones. | Con integración real (la cuenta de prueba no tiene suscripciones) + 4 pruebas automáticas |

Ampliada: **Resumen mensual de Mercado Pago** suma «Comisiones por medio de pago» (probado con los cobros reales de octubre: tarjeta de crédito $ 102,50, 4,1%).

### Seguridad de las devoluciones

- Nada se devuelve solo: pedido y aprobación separados, con un diálogo que muestra monto, cliente y operación y avisa que no se puede deshacer.
- La web y n8n revisan, cada uno, que el pago sea de la cuenta conectada, esté aprobado y que el monto no pase lo que queda por devolver.
- El id del pedido va como clave de idempotencia a Mercado Pago: si se corta y se reintenta, no se devuelve dos veces. Si no se sabe cómo terminó, el pedido queda «en curso» y se puede volver a aprobar.
- El webhook exige el secreto de la web (credencial compartida «vernatizaciones · llamadas de la web»): sin él, n8n contesta 403.
- Si dos personas aprueban a la vez, sigue una sola. Todo queda en «Cambios en tu cuenta» y en el Historial.
- Por ahora cualquier persona de la empresa puede aprobar (las empresas tienen una sola persona); los roles quedan para el módulo 7.

### Pruebas realizadas y resultados

- **Automáticas**: 45 pruebas nuevas en las plantillas (todas pasan; las 22 anteriores sin cambios), `npm test`, RLS (con la tabla `devoluciones`: nadie puede pedir ni aprobar salteando al servidor), tipos, ESLint y `next build`.
- **Con Mercado Pago y Google reales** (empresa B): las cinco nuevas activadas desde el panel y corridas contra la cuenta de prueba; conciliación y resumen mensual con datos reales; devoluciones hasta el pedido y los controles de seguridad.

### Errores encontrados y corregidos

- La planilla de ventas de prueba no tenía la columna «N° de operación» (Pago de Mercado Pago respeta las columnas que hay): la conciliación ahora cruza por fecha y monto y lo aclara.
- Un control de RLS nuevo estaba mal escrito y pasaba siempre: se corrigió antes de darlo por bueno.
- «dentro de 1 minuto» en lo recién hecho (la hora del panel se actualiza de a minuto): ahora dice «recién».

### Lo que falta o necesita al usuario

- Reintentar una devolución ya hecha con la misma clave (idempotencia) no se probó con Mercado Pago real: hubiera sido una segunda devolución si fallaba. Está cubierto por el diseño (la clave es el id del pedido) y por las pruebas automáticas.
- Pagos rechazados, pendientes, contracargos y suscripciones reales para probar esos casos de punta a punta: hacen falta pagos de prueba con las cuentas de prueba (los hace el usuario, ver CLAUDE.md).
- Facturación automática (#25): el certificado de ARCA o la cuenta de un sistema de facturación.
- Avisos al instante de contracargos y pagos (webhooks de Mercado Pago): etapa 7, con dominio público.

## Módulo 3: Ventas y CRM (Versión 6.3, 2026-11-08)

### Automatizaciones incorporadas (el catálogo pasa de 27 a 32)

| Automatización | Qué hace | Estado |
|---|---|---|
| Recordatorio de recompra | Todos los días: a quién le toca volver a comprar qué (ciclo fijo por producto o aprendido de sus compras o de las de los demás) y un mail por cliente, una vez por compra. | De punta a punta (empresa B: le recordó solo a la clienta a la que le tocaba; la segunda vuelta no repitió) |
| Ideas de venta cruzada | Los lunes: productos que se compran juntos (al menos 2 clientes en común) y, cliente por cliente, qué le podrías ofrecer. | De punta a punta (empresa B: «Pipeta» para los dos clientes que compran alimento y no pipeta) |
| Presupuestos con aceptación online | Cada 15 minutos lee la planilla de presupuestos: «Enviar» (o «Reenviar») manda el detalle y un link propio para aceptarlo o rechazarlo; «Armar» calcula el total o arma un borrador con IA; recordatorio y vencimiento. La respuesta del cliente queda en la planilla y le llega un aviso a la empresa. | De punta a punta (empresa B: envío, recordatorio, vencido, «Revisar» con el motivo, borrador de la IA, aceptación desde la página con comentario, link alterado rechazado, no se puede responder dos veces) |
| Programa de referidos | Todos los días cruza «Recomendado por» (ventas o contactos del formulario) con las ventas: avisa cada recomendación que terminó en compra, con el beneficio y el ranking, y opcionalmente agradece por mail a quien recomendó. | De punta a punta (empresa B: dos recomendaciones, una por nombre y otra por el formulario; agradecimiento solo a la que tenía mail; la segunda vuelta no repitió) |
| Links de pago con seguimiento | Cada 30 minutos: «Generar» crea el link de Checkout Pro en la cuenta de Mercado Pago de la empresa (con referencia propia y vencimiento), lo anota y se lo manda al cliente; busca el pago por la referencia, marca «Pagado» con la fecha y el N° de operación, recuerda una vez y vence. | Con Mercado Pago real (empresa B: link creado de verdad en la cuenta de prueba, mail enviado, y un pago aprobado real detectado por su referencia) |

En la empresa B quedaron **en pausa** después de probarlas (como las demás de prueba).

### Lo que se amplió (sin cambiar cómo se usan las que había)

- **Seguimiento de clientes nuevos**: puntaje de la IA (0 a 100), reparto entre vendedores (por tipo de consulta o por turnos) y el campo opcional `recomendado_por` del formulario (va al aviso y a la columna «Recomendado por», si la planilla la tiene).
- **Respuestas con IA por WhatsApp e Instagram**: tipo de consulta y puntaje en el aviso y en la tarea.
- **Lista de clientes al día**: «Tipo» (Cliente o Prospecto) y «Posible duplicado».
- **Clientes que dejaron de comprar**: criterio «según la frecuencia de cada cliente» (los que compraron al menos 3 veces; el resto, con los días fijos).
- **Planillas modelo**: `presupuestos.csv`, `precios.csv`, `links-de-pago.csv`; «Recomendado por» en `ventas.csv` y `clientes.csv`.

### Cómo funciona el link de cada presupuesto

- n8n no puede firmar (no tiene `crypto`): pide los links a `/api/n8n/presupuestos`, que los firma con el secreto de la web. El token es «id de la automatización . N° . firma», y la firma incluye el mail del cliente: nadie puede armar el link de otro presupuesto, y si cambia el mail en la planilla, el link viejo deja de andar. El link no lleva datos personales.
- La página `/presupuesto/<token>` le pide el presupuesto a n8n («ver»), comprueba la firma con el mail de la planilla y recién ahí lo muestra (sin el mail). Responder vuelve a leerlo, de a una respuesta por empresa, y n8n revisa que siga pendiente antes de anotar.
- Límites en memoria por IP (`lib/limites.ts`, compartido con Reserva de turnos). Si la automatización está en pausa, el link dice que no está disponible.

### Pruebas realizadas y resultados

- **Automáticas**: 31 pruebas nuevas en las plantillas (Presupuestos 12, Links de pago 7, Recompra 5, Referidos 4, Venta cruzada 3) y las ampliadas (Seguimiento 13, Respuestas con IA 8, Lista de clientes 8, Clientes que dejaron de comprar 4). Las 32 plantillas pasan sus pruebas y regenerarlas no cambia nada. `npm test` (21, con la firma de los links), RLS, tipos, ESLint y `next build`.
- **Con Google, Gmail, Gemini y Mercado Pago reales** (empresa B, planilla de pruebas con pestañas propias para cada una): las cinco nuevas y las cuatro ampliadas, activadas desde el panel, corridas dos veces (la segunda, para ver que no repiten) y pausadas. El formulario web con «¿Quién te recomendó?» guardó la recomendación en la planilla del Seguimiento.

### Errores encontrados y corregidos

- La búsqueda de precios tomaba una frase entera («…y que les den una mano de lustre») como el producto «Lustre» y calculaba $ 8.500: ahora un parecido solo cuenta con una o dos palabras de más (prueba incluida).
- El pedido a la IA pisaba el texto que había pedido el cliente (lo encontró la prueba automática).
- «(opcional)» aparecía dos veces en cinco campos del catálogo (dos venían de antes).
- El Historial de Clientes que dejaron de comprar decía «más de 60 días» con el criterio por frecuencia.
- La pantalla de configuración listaba como obligatorias columnas que la automatización agrega sola.
- El armado compartido de mails termina la vuelta si todos ya salieron: en Links de pago se habría salteado el Historial de un pago recién detectado; usa nodos propios que siempre llegan al Historial.

### Lo que no se hace o necesita algo de afuera

- **Formularios incompletos (#5)**: no se hace, por privacidad.
- **Carritos abandonados (#9)**: necesita la tienda online.
- **Firma con validez legal (#8)**: necesita un proveedor de firma electrónica (la aceptación por link sí está).
- **Pagar un link creado por la app**: con las cuentas de prueba, Mercado Pago no deja pagar una preferencia creada por nuestra aplicación (es de una cuenta real; ver CLAUDE.md). La creación y la detección del pago sí se probaron con datos reales.
- **WhatsApp e Instagram**: la clasificación de las consultas espera la cuenta de Meta (etapa 7).
- Los links de presupuestos y la página de reservas usan `NEXT_PUBLIC_URL_APP`: en producción tiene que ser el dominio (etapa 7).

## Módulo 4: Pedidos, logística y stock (Versión 6.4, 2026-11-08)

### Automatizaciones incorporadas (el catálogo pasa de 32 a 36)

| Automatización | Qué hace | Estado |
|---|---|---|
| Seguimiento de pedidos | Cada 15 minutos lee la planilla de pedidos: un aviso al cliente por cada cambio de «Estado» (recibido, en preparación, listo, en camino con el link de seguimiento, entregado, no entregado), anotado en «Último aviso» recién cuando el mail salió. Una vez por día, la hoja de preparación para la empresa: qué preparar y cuánto de cada producto, envíos demorados, pedidos sin retirar y entregas fallidas. | De punta a punta (empresa B: aviso «en preparación», hoja del día con 2 pedidos y 1 envío demorado, pedido sin estado numerado como «Nuevo»; después «en camino» con el link, sin repetir la hoja) |
| Cambios, devoluciones y garantías | Cada 15 minutos: aviso a la empresa por cada pedido nuevo, con el control del plazo según el tipo; avisos al cliente en cada paso (con las instrucciones y la respuesta); recordatorio diario de los que esperan respuesta. | De punta a punta (empresa B, planilla con columnas de Formulario de Google: devolución fuera de plazo avisada a la empresa, acuse al cliente y, al aprobarla, aviso con la respuesta y las instrucciones) |
| Órdenes de compra a proveedores | Cada 30 minutos; los borradores, una vez por día: lo que llegó al mínimo o se termina antes de que llegue (según las ventas), agrupado por proveedor, con la cantidad para los días elegidos (respetando «Pedir de a»); «Enviar» manda la orden al proveedor; aviso de las atrasadas. | De punta a punta (empresa B: borradores con las cantidades correctas, aviso de una orden atrasada, la orden aprobada salió al proveedor y quedó «Enviada»; la que no tenía mail volvió a «Revisar») |
| Rentabilidad por producto | El 1 de cada mes: ventas del mes anterior contra el costo de cada producto; ganancia por producto, los que más dejan, los vendidos por debajo del costo, los de margen bajo y lo que no tiene costo. | De punta a punta (empresa B: octubre, 3 ventas, ganancia $ 9.000 = 30%) |

Ampliada: **Alerta de stock bajo** suma vencimientos (columna «Vence») y diferencias de inventario (columna «Contado», valorizadas con «Costo»). Sin esas columnas, el aviso es el de siempre. Probada de punta a punta en B.

En la empresa B quedaron **en pausa** después de probarlas.

### Cómo se evita mandar avisos de más

- La primera vez (sin «Último aviso» en la planilla), Pedidos y Cambios anotan el estado de cada fila sin avisar a nadie.
- Las filas sin estado solo cuentan si son de los últimos 3 días: por eso Seguimiento de pedidos puede usar la planilla de ventas de Pago de Mercado Pago sin que las ventas viejas se vuelvan pedidos.
- Cada aviso tiene su clave (pedido, estado anterior y nuevo): si la planilla falla después del mail, la vuelta siguiente solo lo anota.
- Las órdenes de compra solo salen al proveedor con «Enviar»; los borradores se arman una vez por día y no repiten lo que ya está en una orden abierta.

### Error encontrado y corregido en todo el proyecto: acentos rotos

Probando Órdenes de compra con Google real, n8n leía «Mínimo» como «M铆nimo». Causa: el nodo HTTP de n8n, en «autodetectar», vuelve a decodificar la respuesta si ve tres caracteres seguidos entre \x80 y \xFF, y en las lecturas grandes de Google Sheets (`includeGridData`) adivinaba GBK. Afectaba desde los módulos anteriores a todas las que usan «Leer las planillas»: Lista de clientes, Consultas sin compra, Referidos, Revisión de planillas y Copia de seguridad. Lo que se encontró:

- Una de las 6 copias de seguridad de B tenía 12 textos rotos (la verificación por huella no lo vio: comparaba dos lecturas rotas de la misma forma). Se reparó corriendo la copia de nuevo; ahora tiene 33 textos con acentos, todos bien.
- El nombre roto «Cliente Rese帽a» de la lista de clientes de prueba (corregido a mano en el módulo 3) venía de esto.
- La planilla original de pruebas no tiene ningún texto roto.

Arreglo: la web arma cada nodo HTTP de cualquier plantilla con «Response Format: JSON» (`lib/n8n/respuesta-json.ts`, con una prueba sobre las 38 plantillas). Quedaron así 149 nodos; los workflows que la sincronización saltea por falta de una cuenta (Facturas de B, el Resumen de la empresa A, WhatsApp e Instagram) lo reciben al volver a armarse.

### Pruebas realizadas y resultados

- **Automáticas**: 17 pruebas nuevas (Pedidos 6, Cambios 5, Órdenes de compra 4, Rentabilidad 2), 2 casos nuevos en la Alerta de stock y 2 de `npm test` (23 en total, con el arreglo de los acentos). Las 36 plantillas pasan sus pruebas y regenerarlas no cambia nada. RLS, tipos, ESLint y `next build`.
- **Con Google y Gmail reales** (empresa B, pestañas propias en la planilla de pruebas): las cuatro nuevas y la Alerta ampliada, activadas desde el panel, corridas (dos veces cuando había un segundo paso) y pausadas.

### Errores encontrados y corregidos

- Los acentos rotos (arriba).
- En las pruebas: los datos de prueba de Órdenes de compra tenían un producto en una orden abierta (el código hacía bien en no repetirlo); un aviso de Cambios juntaba varias solicitudes en una sola clave que la web no acepta (ahora es uno por solicitud).
- Redacción: «faltan 1» → «falta 1», «1 producto vence pronto o ya venció», y «pérdida» en vez de «ganancia» negativa en Rentabilidad.

### Lo que necesita algo de afuera

- **Etiquetas, seguimiento con el transportista e inventario multicanal (#39, #40, #45)**: la cuenta de Mercado Envíos, Andreani, OCA, Correo Argentino, la tienda online o Mercado Libre.
- **Entregas fallidas (#42)** detectadas solas: el transportista. Hoy se marcan a mano con «No entregado».

## Módulo 5: Atención al cliente y turnos (Versión 6.5, 2026-11-09)

### Automatizaciones incorporadas (el catálogo pasa de 36 a 38)

| Automatización | Qué hace | Estado |
|---|---|---|
| Reclamos de clientes | Cada 15 minutos: suma a la planilla de reclamos (con N°) los de WhatsApp e Instagram (la IA los marcó como reclamo o al cliente disconforme; varios mensajes seguidos son un reclamo) y los del formulario (Seguimiento con IA les pone «Reclamo» en «Categoría»); aviso al cliente en cada cambio de «Estado» (recibido, en revisión, resuelto o no corresponde, con la respuesta); una vez por día, los abiertos y los fuera de plazo. | De punta a punta (empresa B: el reclamo de WhatsApp de prueba y uno real del formulario, clasificado por Seguimiento con IA, entraron solos; acuse al cliente, resumen y aviso de «resuelto» con la respuesta) |
| Servicios periódicos | Todos los días: por cliente y servicio, el último turno que pasó; si pasaron los días de ese servicio y no tiene otro reservado, un mail para reservar el próximo con el link de la página de reservas. Solo si le tocó en el último mes, una vez por turno. | De punta a punta (empresa B: un mail con el link; la segunda vuelta no repitió) |

### Lo que se amplió (sin cambiar cómo se usan las que había)

- **Respuestas con IA por WhatsApp e Instagram**: las dos plantillas salen del mismo armado (`n8n/fuentes/respuestas-ia-mensajes/plantilla.mjs`). Planilla opcional con información al día, detección de clientes disconformes y la clasificación de cada mensaje guardada en la base (también cuando no se le pudo responder, en un nodo aparte).
- **Bandeja de mensajes** (`/mensajes` en el panel, con contador en la barra lateral): conversaciones, estado (espera a una persona, sin responder, al día), filtros, «Responder por WhatsApp» (wa.me) y «marcar como atendida»; tiempos de respuesta. La lógica está en `lib/mensajes/bandeja.ts` (con pruebas).
- **Reserva de turnos**: la confirmación lleva el link del turno (`/turno/<token>`, `lib/turnos/token.ts`, firmado con el mail del cliente como los presupuestos). Desde ahí: confirmar, cambiar (revisa que el horario nuevo esté libre, mueve la fila y el evento, nueva confirmación con el link nuevo y aviso a la empresa) o cancelar (fila «Cancelado», saca el evento, avisa al cliente, a la empresa y a la lista de espera de ese día). Lista de espera en la página de reservas. Los eventos nuevos guardan el mail del cliente (`extendedProperties`); los viejos se reconocen por el mail en la descripción.
- **Recordatorio de turnos**: el link para confirmar, cambiar o cancelar (lo firma la web en `/api/n8n/turnos`, solo si la empresa tiene Reserva de turnos con la misma planilla) y la opción de escribirle el día después.

### Cómo se cuida al cliente y a la empresa

- Los links de los turnos no llevan datos personales y no se pueden armar sin el secreto; si el turno cambia, el link viejo deja de andar. Límites por IP y por link. Los cambios de turnos de una empresa van de a uno (como las reservas) y n8n vuelve a revisar todo antes de anotar.
- La lista de espera va en la misma planilla de turnos (filas sin hora con «Lista de espera»): la empresa ve quién espera y nada la cuenta como turno (horarios, recordatorios, servicios periódicos).
- Nada se manda dos veces: cada aviso tiene su clave (reclamos, lista de espera por horario, mensaje de después, servicio periódico por último turno).
- La IA no promete soluciones a un cliente disconforme: pide disculpas y deriva a una persona.

### Pruebas realizadas y resultados

- **Automáticas**: 18 pruebas nuevas en las plantillas (Respuestas con IA 2, Reclamos 5, Reserva de turnos 7, Recordatorio 2, Servicios periódicos 2) y 9 en `npm test` (bandeja, reclamos por mensajes y token de turnos: 32 en total). Las 38 plantillas pasan sus pruebas y regenerarlas no cambia nada. RLS (con dos pruebas nuevas de la bandeja), tipos, ESLint y `next build`.
- **Con integraciones reales** (empresa B): Respuestas con IA con la plantilla real (sin el paso que le escribe a Meta) contra Gemini y Google: respondió con precio y stock de la planilla y detectó el reclamo; la clasificación quedó en la base. Bandeja probada en el panel. Reclamos, Reserva de turnos (confirmar, cambiar, cancelar, lista de espera), Recordatorio (con link y mensaje de después) y Servicios periódicos, de punta a punta con Google Sheets, Calendar y Gmail reales. Todo quedó en pausa en B salvo las tres de siempre.

### Errores encontrados y corregidos

- Reclamos: la fecha de los reclamos de WhatsApp salía en UTC (un día después de noche); «de el formulario».
- Reserva de turnos: borrar el evento del calendario responde vacío y, leído como JSON, daba error y se reintentaba (el segundo intento decía «ya borrado»): ese nodo lee la respuesta como texto y un 410 al borrar cuenta como hecho.
- Las páginas de turno y presupuesto usaban la hora (límites por IP) antes de marcarse dinámicas: `connection()`.
- «(opcional)» repetido en un campo nuevo; la lista de espera ofrecía el día de hoy cuando ya no quedaban turnos.

### Lo que necesita algo de afuera

- **WhatsApp e Instagram reales** (etapa 7, Meta): la bandeja, la clasificación, la planilla de información y los clientes disconformes están probados con la base, Gemini y Google reales y mensajes de prueba; falta probar el envío real. Responder desde el panel se hace cuando esté Meta.
- La lista de espera avisa cuando el turno se cancela desde el link; si la empresa lo cancela a mano en la planilla, no se entera (habría que revisar la planilla seguido).

## Módulo 6: Marketing y adquisición de clientes (Versión 6.6, 2026-11-09)

### Automatizaciones incorporadas (el catálogo pasa de 38 a 43)

| Automatización | Qué hace | Estado |
|---|---|---|
| Campañas por mail | Cada 15 minutos lee la planilla de campañas: «Probar» manda una muestra a la empresa, «Armar» deja un borrador de la IA en «Revisar» y «Enviar» la manda a los clientes de «Para» (segmentos, clientes, prospectos o todos de la Lista de clientes), de a tandas y con tope por día, una campaña a la vez, con el nombre de cada uno y el link de baja. | De punta a punta (empresa B: prueba, borrador con Gemini, envío a 2 clientes VIP —uno se había dado de baja desde la página y no recibió nada— y «Enviada»; volver a poner «Enviar» no repitió ningún mail) |
| Etapas del cliente | Todos los días, con la planilla de ventas: bienvenida unos días después de la primera compra, agradecimiento al llegar a las compras de cliente frecuente y al pasar el monto de VIP. Una vez por etapa. | De punta a punta (empresa B: primera compra y cliente frecuente) |
| Contenido para redes con IA | Todos los días: la primera vez de la semana, la IA propone publicaciones (texto, hashtags e idea de imagen) con el negocio y los productos con stock, en «Borrador»; las «Aprobada» del día llegan por mail listas para copiar. | De punta a punta (empresa B: 2 ideas con los precios de la planilla, el aviso y el recordatorio del día) |
| Respuestas sugeridas para tus reseñas | Cada 30 minutos: la IA sugiere la respuesta de cada reseña pegada en la planilla (sin prometer nada; en las negativas, el contacto para seguir por privado) y avisa las negativas por mail, una vez. | De punta a punta (empresa B: una positiva y una negativa con su aviso) |
| Programa de puntos | Todos los días: puntos por compra (pesos por punto) en la planilla de puntos, con los canjes que anota la empresa, y un mail cuando el cliente llega al premio. | De punta a punta (empresa B: 2 clientes, puntos y avisos) |

En la empresa B quedaron **en pausa** después de probarlas.

### Lo que se amplió (sin cambiar cómo se usan las que había)

- **Baja de los mails promocionales**: tabla `suscripciones` (un id al azar por mail), página pública `/baja/<id>` (hay que tocar un botón: abrir el link no da de baja) y `/api/n8n/suscripciones`. Cumpleaños, Pedido de reseña, Servicios periódicos, Clientes que dejaron de comprar, Referidos, Recompra, Consultas sin compra y las cinco nuevas no les escriben a los que se dieron de baja y suman el link al final. Los mails de lo que la persona pidió (turnos, pedidos, presupuestos, pagos) siguen saliendo.
- **Formulario web**: campos ocultos con los utm_ del anuncio y el sitio del que llegó la persona; la web arma la campaña y Seguimiento la guarda en «Campaña».
- **Lista de clientes al día**: «Segmento» y «Campaña».
- **Respuestas con IA y bandeja**: el puntaje de la IA (ganas de comprar) queda en cada mensaje; en Mensajes, «Interés alto» y la pestaña «Interesados en comprar».

### Cómo se evita mandar mails de más

- Nada promocional sale sin que la empresa lo pida: las campañas, solo con «Enviar» (y antes se puede probar); los borradores de la IA quedan en «Revisar».
- Cada mail tiene su clave (campaña y mail, etapa y mail, premio y mail): no llega dos veces.
- Las campañas salen de a tandas cada 15 minutos con un tope por día (Gmail deja unos 500 por día con una cuenta común).
- Quien se da de baja no recibe más mails promocionales de esa empresa, desde ninguna automatización.

### Pruebas realizadas y resultados

- **Automáticas**: 19 pruebas nuevas en las plantillas (Campañas 6, Etapas 3, Contenido 4, Reseñas 2, Puntos 4) y casos nuevos en las ampliadas (baja en Cumpleaños, Recompra y Consultas sin compra; campaña en Seguimiento; segmentos en Lista de clientes); 1 nueva en `npm test` (33 en total). Las 43 plantillas pasan sus pruebas y regenerarlas no cambia nada. RLS (con dos pruebas nuevas de las suscripciones), tipos, ESLint y `next build`.
- **Con integraciones reales** (empresa B): las cinco nuevas de punta a punta con Google Sheets, Gmail y Gemini; la página de baja; la campaña del formulario (un contacto «desde un anuncio de Instagram» quedó con su campaña) y los segmentos de la Lista de clientes; el puntaje de la IA con la plantilla real de Respuestas con IA (sin el paso que le escribe a Meta).

### Errores encontrados y corregidos

- Campañas: una campaña sin texto quedaba «en cola» en vez de ir a «Revisar» con el motivo; «Probar» no revisaba «Para»; la IA escribía el asunto todo en minúsculas (la instrucción decía «sin mayúsculas»); redacción («salieron 1 mail»).
- Consultas sin compra: con la baja, si todos se habían dado de baja la vuelta se cortaba antes de las tareas (ahora sigue).
- Contenido para redes: redacción con plural.

### Lo que necesita algo de afuera

- **Meta**: publicar solo en Instagram o Facebook (#72), los anuncios de clientes potenciales (#73) y los resultados de Meta Ads (#74).
- **Google**: leer y publicar reseñas de Google Maps (Business Profile, #69 y #70) y los resultados de Google Ads (#74).
- La página de baja se probó llamando a su API (con el panel de la app oculto, React no termina de cargar la página): falta tocar el botón con el panel a la vista.

## Módulo 7: Administración, dirección y personal (Versión 6.7, 2026-11-10)

### Automatizaciones incorporadas (el catálogo pasa de 43 a 49)

| Automatización | Qué hace | Estado |
|---|---|---|
| Control de gastos | Todos los días revisa la planilla de gastos: facturas repetidas, facturas contra órdenes de compra (anota el comprobante en la orden), subas de precio de los proveedores y el presupuesto del mes por categoría o área. Un mail con lo nuevo; cada cosa, una vez. | De punta a punta (empresa B: una repetida, una factura 20% arriba de su orden, una suba de 12% y dos categorías del presupuesto; la segunda vuelta no repitió nada) |
| Pagos a proveedores con aprobación | Aviso diario a quienes aprueban y a quienes pagan, cada uno con su link personal (`/pagos/<token>`): aprobar o rechazar con motivo, y anotar cada pago (fecha, medio, n° de operación). Todo queda en la planilla y en el Historial. | De punta a punta (empresa B: avisos, páginas con clics reales, aprobar, rechazar, pagar y los controles de cada rol) |
| Vencimientos de documentos y capacitaciones | Contratos, habilitaciones, seguros, licencias y cursos: aviso con anticipación, una semana antes, el día anterior y el mismo día; lo vencido, una vez por semana. A la empresa y a cada persona, lo suyo. | De punta a punta (empresa B: 3 mails; la segunda vuelta no repitió) |
| Tareas del equipo | Cada 30 minutos reparte las tareas sin responsable según las reglas, le avisa a cada persona sus tareas nuevas y, una vez por día, sus vencidas y las de hoy; a la empresa, todas las vencidas. | De punta a punta (empresa B: 3 tareas repartidas, avisos y resúmenes) |
| Equipo: ingresos, egresos y ausencias | Quién entra, quién se va y quién va a faltar (con sus tareas de esos días); los pasos de cada ingreso y egreso como tareas, y el mail de bienvenida. | De punta a punta (empresa B: un ingreso, un egreso y una ausencia; 5 tareas anotadas; bienvenida) |
| Indicadores del negocio | Todos los días calcula ventas del mes, cierre estimado, objetivo, resultado, lo que deja lo vendido y los clientes; avisa los días raros y el objetivo cumplido. Los números se ven en la pantalla «Indicadores». | De punta a punta (empresa B: ~100 días de ventas de prueba, pantalla y aviso de un día flojo) |

En la empresa B quedaron **en pausa** después de probarlas.

### Lo que se amplió (sin cambiar cómo se usan las que había)

- **Facturas recibidas a planilla**: categoría del gasto con IA (categorías propias o las de siempre; agrega la columna «Categoría»), no carga dos veces la misma factura y, si se elige una planilla de precios, guarda cada producto con su precio unitario.
- **Vencimientos a proveedores**: no avisa las «Rechazada» (ni anuladas).
- **Tareas**: las que anotan las automatizaciones pueden llevar «Responsable» (si la planilla tiene esa columna).
- **Panel**: pantalla nueva «Indicadores» (gráficos de columnas con el detalle al pasar el mouse o con el teclado, y la misma información como tabla).

### Controles de la aprobación de pagos

- Nada se paga desde la plataforma: se anota lo que se decide y lo que ya se pagó.
- Cada link es personal (firmado con el mail de la persona y su rol), vence a los 14 días y deja de andar si la sacan de la configuración o si la automatización se pausa. Hay que tocar un botón: abrir el link no aprueba nada.
- Quien aprueba no puede anotar pagos con su link y quien paga no puede aprobar (si la misma persona está en las dos listas, puede las dos cosas).
- n8n vuelve a leer la planilla antes de anotar: una factura sin aprobar no se puede pagar, ni aprobar dos veces, y si la fila cambió (monto, proveedor), el pedido no se anota.
- Si una factura figura «Aprobada» en la planilla sin que nadie la haya aprobado desde el link, quienes aprueban reciben un aviso (una vez).
- Las facturas repetidas llevan una advertencia en el mail y en la página.
- Por ahora la plataforma tiene una persona por empresa: los roles dentro del panel (invitar personas con permisos distintos) siguen pendientes; la aprobación se resolvió con los links personales.

### Pruebas realizadas y resultados

- **Automáticas**: 55 pruebas nuevas en las plantillas (Control de gastos 11, Pagos 12, Documentos 7, Tareas 9, Equipo 7, Indicadores 9) y Facturas pasa de 20 a 26; 3 nuevas en `npm test` (36 en total: el link firmado de pagos). Las 49 plantillas pasan sus pruebas (323) y regenerarlas no cambia nada. RLS (con la tabla `indicadores`), tipos, ESLint y `next build`.
- **Con integraciones reales** (empresa B): las seis nuevas de punta a punta con Google Sheets y Gmail; las páginas de pagos con clics reales (y en ancho de celular); la pantalla «Indicadores» con datos reales.
- **Facturas ampliada**: probada con la plantilla real en n8n, Google Sheets real y Gemini real (carga con categoría, la misma factura dos veces en la vuelta, la que ya estaba en la planilla, un catálogo salteado, los productos en la planilla de precios y la columna «Categoría» agregada). **No** se probó la entrada por Gmail ni el guardado en Drive (la empresa B perdió el permiso de leer mails), y la IA se probó con `gemini-3.5-flash-lite` porque el modelo de la plantilla (`gemini-3.1-flash-lite`) respondía 503 «alta demanda» ese día.

### Errores encontrados y corregidos

- Facturas: Gemini rechazaba (400) el pedido con la lista de categorías y el tope de productos juntos (esquema «demasiado complejo»): el tope se aplica al leer la respuesta. Además, la IA a veces decía «no es un comprobante» después de leer una factura entera: ahora decide al final, con temperatura 0, y si leyó tipo, emisor y total se carga igual.
- Tareas del equipo: a quien le tocaban tareas nuevas y el resumen en la misma vuelta le llegaban dos mails (ahora uno).
- Equipo: sugería reasignar tareas que vencían antes de la ausencia.
- Pagos a proveedores: la página decía «venció» en facturas ya pagadas.
- Pantalla «Indicadores»: la columna del mes en curso no se pintaba (un comentario dentro de `@theme` en `globals.css` hacía que Tailwind descartara el color siguiente) y las etiquetas de los meses se encimaban en el celular.

### Lo que necesita algo de afuera

- **Google**: «Dar permisos» en Facturas de la empresa B (leer mails) para probarla de punta a punta con Gmail y Drive.
- **Gemini**: el modelo de las plantillas respondió 503 durante el cierre; si se repite, cambiar `MODELO_IA` (una línea en `comun.mjs` y en el generador de Facturas) y regenerar.
- **Google Workspace**: crear o quitar cuentas de empleados solo (#85, #86) necesita un administrador del dominio.
- **Roles en el panel**: invitar a más personas de la empresa con permisos distintos (queda para después de la etapa 7).

