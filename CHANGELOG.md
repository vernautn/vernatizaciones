# Cambios

## Demo publicada en Vercel — 2026-12-28 · DESKTOP-0NBAGJ1

- vernatizaciones.com vuelve a estar en línea como demo para el CV: la web en Vercel (gratis) en modo demostración, sin backend. Se puede crear una cuenta con cualquier contraseña, probar el catálogo y recorrer todo el panel con datos de ejemplo.

## Producción apagada — 2026-12-28 · DESKTOP-0NBAGJ1

- Se canceló el plan de Railway: vernatizaciones.com quedó sin web ni n8n. Los datos de Supabase siguen intactos; los workflows y credenciales de n8n se rearman al volver a publicar.

## Las automatizaciones de Meta, deshabilitadas — 2026-12-28 · DESKTOP-0NBAGJ1

- Meta no aprobó la cuenta del negocio y el proyecto sigue sin Meta. Las respuestas con IA por WhatsApp, Instagram y Facebook y las publicaciones programadas en Instagram y Facebook siguen en el catálogo con «No disponible» (se pueden probar con datos de ejemplo, pero no activar).
- Conexiones muestra WhatsApp, Instagram y Facebook en una tarjeta apagada; el asistente no las recomienda y la portada habla de 50 automatizaciones.
- No se borró nada: se vuelven a habilitar con `META_HABILITADO` en `lib/catalogo/index.ts`.

## Diseño nuevo publicado — 2026-12-28 · DESKTOP-0NBAGJ1

- Se unió la rama `diseno-nuevo` a `main`: letra Figtree, paleta verde, portada con el interruptor y la luz, animaciones al bajar, logo nuevo y catálogo de a 10 con «Ver más».
- Trae también Next 16.4.6 y las dependencias de desarrollo sin vulnerabilidades.
- «Pago de Mercado Pago → venta registrada» ahora se llama «Venta registrada de Mercado Pago».

## El nombre legal en el pie de la web — 2026-12-20 · PC escritorio

- Meta devolvió la verificación del negocio porque el nombre legal no aparecía en el sitio. Ahora el pie de la portada, Privacidad y Términos dice quién presta el servicio.

## Verificación del negocio en Meta, ahora sí enviada — 2026-12-19 · PC escritorio

- La del 10/12 había quedado sin terminar. Se completó y Meta confirmó que la recibió (unos dos días laborables). Hasta que la apruebe, WhatsApp sigue bloqueado.

## Google aprobó la verificación — 2026-12-19 · PC escritorio

- Aprobados los permisos para enviar mails (Gmail) y para los turnos (Google Calendar). Las planillas usan `drive.file`, que no necesita aprobación.
- Sigue pendiente la auditoría paga para leer mails («Facturas recibidas a planilla»).

## Planillas solo con las que elegís (drive.file) — 2026-12-14 · PC escritorio

- Pedido de Google en la verificación: la app ya no pide permiso sobre todas las planillas. Cada campo de planilla tiene «Elegir en Google Drive» (el selector de Google); solo se pueden usar las planillas elegidas ahí, y no se puede activar ni guardar una automatización con una planilla sin elegir.
- Las empresas ya conectadas con el permiso viejo siguen igual. Al conectar Google, ahora siempre se elige la cuenta.
- Si una automatización no puede abrir una planilla, el Historial explica que hay que elegirla.
- Privacidad, Conexiones y la portada lo dicen. Tabla nueva `planillas_elegidas` (agrega, no borra nada) en desarrollo y producción.
- Probado de punta a punta en desarrollo con una cuenta de Google sin el permiso viejo; publicado en vernatizaciones.com. Falta sacar el permiso viejo en Google Cloud y responderle a Google.

## Eliminar automatizaciones y Historial por fecha — 2026-12-10 · PC escritorio

- En Activas, cada automatización tiene «Eliminar» (con confirmación): deja de funcionar, se borra de n8n y sale de la lista. Su Historial se conserva y se puede volver a activar desde el catálogo. Migración `20261210010000_eliminar_automatizaciones` (agrega, no borra nada) en desarrollo y producción.
- El Historial se puede filtrar por fecha («Desde» y «Hasta»): busca en la base, así aparecen también las ejecuciones más viejas que las últimas 200.

## Verificación del negocio en Meta enviada — 2026-12-10 — PC escritorio

- Dominio vernatizaciones.com verificado en el portfolio de Meta (etiqueta meta en la página).
- Verificación del negocio enviada con documentos; Meta tarda unos días. Hasta que la apruebe, WhatsApp sigue bloqueado.

## Aviso por mail cuando se desconecta una cuenta — 2026-12-10 — PC escritorio

- Cuando Google, Mercado Pago, Mercado Libre, WhatsApp, Instagram o Facebook dejan de dar permiso, además del aviso en el panel les llega un mail a las personas de la empresa («Tu cuenta de … se desconectó», con el botón «Volver a conectar»). Sale una sola vez por desconexión, desde avisos@vernatizaciones.com (Resend).
- Probado en desarrollo con una empresa de prueba: dos errores seguidos y llegó un solo mail. En producción la clave está cargada; falta ver uno real (cuando se desconecte una cuenta).

## Verificación de Google enviada — 2026-12-10 — PC escritorio

- La app de Google se publicó (los permisos ya no vencen a los 7 días) y se mandó a verificar con los permisos sensibles: planillas, enviar mails y Calendar. Leer mails (Facturas) queda afuera hasta la auditoría paga.
- Privacidad: qué se hace con cada permiso de Google, qué se guarda, con quién se comparte y cómo se borra, con un resumen en inglés; Railway y Resend en lugar de ngrok.
- Portada: el nombre de la app en el título, qué es la plataforma desde la primera línea y la sección «Qué hacemos con tu cuenta de Google» (también en inglés).
- Términos: la IA solo trabaja con texto y no genera imágenes; prohibido usar el servicio para imágenes íntimas sin consentimiento o contenido sexual.
- Reserva de turnos: cuando un mail llega al tope de 3 turnos por día, la página lo dice (antes mostraba «muchos pedidos seguidos»).
- Guía y textos para la verificación en `docs/verificacion-google.md`. Falta la respuesta de Google.

## Mail propio para las cuentas — 2026-12-09 — PC escritorio

- Los mails de las cuentas (confirmar la cuenta, contraseña nueva, cambio de mail) salen por Resend desde `no-responder@vernatizaciones.com`, en castellano. Antes, el mail gratis de Supabase solo les llegaba a los miembros de la organización.
- Dominio verificado en Resend (DKIM y los CNAME de envío en Cloudflare). Textos de los mails en `docs/mails-supabase.md`.
- Probado en la publicada: el usuario creó una cuenta con otro mail y pidió «¿Olvidaste tu contraseña?»; los dos mails llegaron.

## «¿Olvidaste tu contraseña?» — 2026-12-09 — PC escritorio

- En Ingresar, «¿Olvidaste tu contraseña?» manda un mail con un link para elegir una contraseña nueva; al guardarla se entra directo. No dice si el mail tiene cuenta. Si el link venció, ya se usó o se abre en otro navegador, Ingresar lo explica.
- Probado en desarrollo con un usuario de prueba (link generado sin mandar mail): la contraseña vieja deja de andar y la nueva entra; el link usado avisa el error. En la publicada: las pantallas y las redirecciones responden bien; el usuario pidió el link y el mail le llegó.

## Producción en Railway con vernatizaciones.com — 2026-12-09 — PC escritorio

- La web y n8n de producción se mudaron de esta PC (túnel de ngrok) a Railway, con el dominio propio https://vernatizaciones.com (https con certificado de Railway). Ya no hace falta dejar la PC prendida.
- n8n arrancó con los datos copiados de la PC (credenciales, conexiones y workflows); la web rearmó los 8 workflows y n8n le habla a la web por la red privada (el mantenimiento anota cada 5 minutos).
- Desde internet, `/api/n8n/*` responde 404; la web manda HSTS.
- Meta: dominio, Privacidad, Términos, direcciones de regreso de Facebook e Instagram y los webhooks de WhatsApp, Instagram y páginas pasan al dominio nuevo.
- Google, Mercado Pago y Supabase (direcciones de regreso y del mail de confirmación) también apuntan al dominio nuevo.
- La empresa «Logistica» pasó a la cuenta brunovernautn@gmail.com y se borró la cuenta bvipx31 (pedido del usuario). Probado: el usuario entró en vernatizaciones.com y ve su empresa.
- La publicada de la PC quedó detenida (no se borró nada).

## WhatsApp no entregado y cuentas de Meta desconectadas — 2026-12-08 — PC escritorio

- Mensajes: si Meta acepta una respuesta de WhatsApp pero después avisa que no la entregó, la respuesta queda marcada «No le llegó al cliente» con el motivo, y la conversación vuelve a esperar a una persona (cuenta en el contador del menú). Probado en desarrollo con un aviso firmado como el de Meta.
- Si Meta deja de aceptar el permiso de WhatsApp, Instagram o Facebook (error 190), la cuenta queda marcada como desconectada: aviso arriba del panel y «Hay que volver a conectarla» en Conexiones, como con Google. Probado: la detección en n8n con un pedido real a Meta con un token inventado, y la marca y el aviso en la web de desarrollo. Sin probar con una cuenta conectada de verdad.
- Meta: se sacó el permiso de borrar publicaciones de Instagram, que se había sumado solo para la prueba del 18/11. Se comprobó que la publicación de prueba ya no existe.
- Publicado en la web y en n8n de producción (8 workflows rearmados, todos siguen en pausa).
- Base: dos columnas nuevas en `mensajes` (`no_entregado`, `no_entregado_el`), en los dos proyectos. No se borra nada.

## Clave interna nueva — 2026-12-08 — PC escritorio

- Se cambió la clave interna entre la web publicada y n8n (la anterior había quedado a la vista) y se rearmaron los workflows de producción. Los links enviados antes por mail (turnos, presupuestos, pagos a proveedores) ya no funcionan.

## Seguridad: Next 16.4.6 — 2026-12-08 — PC escritorio

- Next.js y eslint-config-next pasan de 16.4.2 a 16.4.6, que corrige fallas de seguridad moderadas (caché de Cache Components, imágenes SVG y webs alojadas por cuenta propia). `npm audit` queda sin vulnerabilidades.

## Diseño nuevo guardado aparte — 2026-12-08 — PC escritorio

## Seguridad: Next 16.4.6 — 2026-12-08 — PC escritorio

- Next.js y eslint-config-next pasan de 16.4.2 a 16.4.6, que corrige fallas de seguridad moderadas (caché de Cache Components, imágenes SVG y webs alojadas por cuenta propia). `npm audit` queda sin vulnerabilidades.

## Paleta verde — 2026-12-06 — PC escritorio

- Los colores pasan a una paleta verde (elegida entre cinco): botones verdes, fondo verde muy claro y degradés verdes. Sin el sol amarillo ni el tono crema.
- Detrás de la planilla de la portada, del saludo del panel y del cierre, un círculo de luz blanco suave.
- Logo e ícono en verde.

## Diseño nuevo — 2026-11-30 — PC escritorio

- Rediseño de toda la web a partir de una maqueta aprobada (referencias: Zapier y Naaloo): letra Figtree, celeste y azul marino, botones amarillos, tarjetas sin borde y logo e ícono nuevos.
- Página de inicio nueva: el sol detrás de la planilla, secciones con desplegables, áreas destacadas y el catálogo completo plegado.
- Panel: Inicio con el saludo y lo que se hizo hoy, las conversaciones que esperan y lo que está funcionando; Automatizaciones con el buscador con IA en un renglón, la recomendada primero y tarjetas más cortas.
- El verde queda solo para lo que funciona o salió bien.
- Arreglado: en el celular, el panel se corría unos píxeles de costado.
- Anotado: publicaciones programadas en Instagram probadas con Meta real (18/11); la de Facebook espera reconectar la página.

## Instagram real — 2026-11-18 — PC escritorio

- La conexión de Instagram pasó al inicio de sesión de Facebook (las apps nuevas de Meta no tienen el de Instagram): «Conectar Instagram» entra con Facebook, busca la página con la cuenta de Instagram vinculada (se elige si hay varias) y usa el token de la página, que no vence. Se quitó la renovación semanal del permiso.
- Respuestas con IA y Publicaciones programadas en Instagram usan ahora la Graph API de Facebook.
- En Meta: configuración de inicio de sesión «Conectar Instagram», URL de vuelta y webhook de Instagram.
- **Respuestas con IA por Instagram probadas de punta a punta con Meta real** en la web publicada (@vernatizaciones_).
- Mientras la app de Meta esté en desarrollo, solo responde a cuentas de Instagram vinculadas a un Facebook con rol en la app. Para clientes: revisión de la app y verificación del negocio.

## WhatsApp real — 2026-11-18 — PC escritorio

- **Respuestas con IA por WhatsApp probadas de punta a punta con Meta real** en la web publicada, con el número de prueba de Meta y el celular del usuario.
- Corregido: con números de Argentina (549…) Meta rechazaba la respuesta (#131030); ahora se responde sin el 9.
- WhatsApp con token permanente (usuario del sistema del portfolio).
- Nuevo: «Cambiar datos» en la tarjeta de WhatsApp, para cambiar el token o el número sin desconectar ni pausar las respuestas. Probado en la publicada.
- El webhook anota en el registro las respuestas de WhatsApp que Meta no pudo entregar.
- Pendiente del usuario: Meta bloqueó el envío de WhatsApp hasta verificar el negocio del portfolio (#131031). Queda para más adelante.

## App de Meta y Messenger real — 2026-11-16 — PC escritorio

- Creada la app de Meta «vernatizaciones» (modo desarrollo) con su portfolio comercial y una página de Facebook de prueba.
- **Respuestas con IA por Facebook probadas de punta a punta con Meta real** en la web publicada: el mensaje llegó, Gemini respondió y la respuesta salió por Messenger.
- Encontrado: la suscripción del webhook quedaba sin campos (se suscribió «messages»), y las apps nuevas de Meta ya no permiten el inicio de sesión con Instagram (hay que adaptar la conexión de Instagram).

## Privacidad y Términos al día — 2026-11-16 — PC escritorio

- Revisados con el usuario: suman Mercado Libre, Facebook, las publicaciones programadas, el asistente y los pedidos, las bajas de los mails promocionales, DolarApi y ngrok.
- Gemini: se aclara que, mientras la plataforma está en prueba, se usa el plan gratuito (Google puede usar lo que se le manda) y que se pasa al plan pago antes de abrirla a clientes.
- Precio: gratis, con planes pagos más adelante (más funciones o más uso), avisados con 30 días y sin perder el plan gratis.
- Contacto: sigue brunovernautn@gmail.com hasta que haya un mail del dominio.

## Pruebas pendientes antes de la etapa 7 — 2026-11-15 — PC escritorio

- Google de la empresa B reconectado (con leer mails y Drive para Facturas; Calendar se mantuvo).
- **Facturas recibidas a planilla probada de punta a punta** con Gmail, Gemini, Sheets y Drive reales: una factura repetida no se cargó dos veces y una nueva quedó cargada (categoría «Mercadería») con su PDF en Drive.
- **Pago de Mercado Pago con tareas y Aviso de venta grande probados de punta a punta** con un pago de prueba de $ 500: venta en la planilla, tarea en la planilla de pendientes y aviso por mail.
- Corregido: «Pago de Mercado Pago → venta registrada» fallaba en «Un item por pago» cuando la empresa configuraba la planilla de pendientes (leía la salida de error de «Elegir la pestaña de pendientes», que está vacía). Ninguna otra plantilla tiene el mismo caso.
- **Web publicada actualizada** con la corrección y probada en la empresa «Logistica»: «Reporte semanal de ventas con IA» (Gemini en producción, mail enviado) y «Pago de Mercado Pago» con la cuenta real (consulta a Mercado Pago correcta, sin pagos nuevos). Las dos quedaron en pausa.

## Publicaciones programadas en Instagram y en Facebook — 2026-11-14 — PC escritorio

Pedido del usuario: que lo aprobado en la planilla de publicaciones salga solo (55 en el catálogo).

- Dos automatizaciones nuevas, **«Publicaciones programadas en Instagram»** y **«… en Facebook»**, con el mismo código. Leen la planilla de «Contenido para redes con IA»: sale lo que está «Aprobada», en su fecha y hora, en la red que dice. Queda anotado «Publicada en …».
- Imagen por link (cualquier link público; los de Drive compartidos se convierten solos). Un día antes se revisa que el link abra una foto y, si no, avisa por mail con tiempo.
- «Contenido para redes» ya no recuerda copiar a mano lo que salió solo. La planilla modelo suma «Hora» y «Link de la imagen».
- Al conectar Instagram y Facebook se pide también el permiso de publicar.
- **Probadas sin Meta**: pruebas del código (5) y la plantilla real en n8n (revisión de imágenes y pedidos a Instagram y Facebook, que rechazaron el token de prueba). Falta probarlas con la app de Meta y una planilla real.

## Asistente y pedidos de automatizaciones — 2026-11-14 — PC escritorio

Pedido del usuario, inspirado en el armador de Zapier pero adaptado a vernatizaciones (sin editor libre: todo lo que se activa sigue siendo del catálogo probado).

- **«Contanos qué querés automatizar»**, arriba del catálogo: la empresa escribe con sus palabras y la IA le propone hasta 3 automatizaciones del catálogo, con el porqué y un botón para configurarlas. No puede inventar automatizaciones (solo elige de la lista).
- Si el catálogo no alcanza, lo dice y ofrece **«Pedir esta automatización»**.
- **«Pedí una automatización»**, pantalla propia, la última del menú (el asistente la enlaza): pedidos escritos a mano y la lista «Lo que nos pediste», con el estado y la respuesta del equipo. Cada empresa ve solo los suyos; el equipo los ve todos y los contesta desde Supabase.
- Tabla nueva `pedidos_automatizacion` en los dos proyectos (con RLS y límites). Probado con la IA real y con la prueba de RLS.

## Mercado Libre — 2026-11-13 — PC escritorio

Pedido del usuario: conexión con **Mercado Libre** y dos automatizaciones nuevas (53 en el catálogo).

- **Conectar Mercado Libre** en Conexiones (OAuth de la cuenta de vendedor, con renovación automática del permiso, aviso si se desconecta y «Desconectar» que pausa lo que la usa).
- **Respuestas con IA a preguntas de Mercado Libre**: cada 10 minutos lee las preguntas sin responder, la IA piensa la respuesta con los datos de la publicación y del negocio, y según lo que elija la empresa la manda sugerida por mail (de entrada) o responde sola cuando está segura. Nunca pasa datos de contacto ni links.
- **Ventas de Mercado Libre a tu planilla**: cada 15 minutos carga las ventas pagadas en la planilla de ventas (con sus títulos) y avisa las publicaciones que quedaron con pocas unidades.
- Migración en los dos proyectos (proveedor y tipos nuevos; no borra datos).
- **Probadas sin cuenta real**: pruebas automáticas del código (8) y en la empresa B con una conexión de prueba: se activan, llaman a la API de Mercado Libre y, con el token rechazado, el Historial lo explica. Falta crear la aplicación en Mercado Libre Developers y probarlas con una cuenta real (`docs/produccion.md`).

## Precios al día con el dólar — 2026-11-13 — PC escritorio

Pedido del usuario: automatización nueva **«Precios al día con el dólar»** (51 en el catálogo). Todos los días mira la cotización elegida (oficial, blue, MEP, CCL, mayorista o tarjeta) y actualiza los precios en pesos de la planilla según el precio en dólares de cada producto, con margen y redondeo. Solo cambia los precios cuando el dólar se movió más que el umbral elegido; si la cotización salta de golpe, no toca nada y avisa. Planilla modelo `precios-dolar.csv`. **Probada de punta a punta** en la empresa B con una planilla real (primera vuelta: 3 precios; segunda: sin cambios) y en pausa.

## Messenger — 2026-11-13 — PC escritorio

Pedido del usuario: **«Respuestas automáticas con IA por Facebook»** (Messenger), tercer canal de las respuestas con IA. El catálogo pasa de 49 a 50 automatizaciones.

- **Conectar Facebook** en Conexiones: la empresa entra con Facebook, se elige la página (si administra varias) y la página queda suscripta a los avisos de mensajes. Desconectar pausa lo que la usa y borra la credencial.
- Los mensajes entran por el mismo webhook de Meta, la IA responde con la información del negocio y deriva cuando hace falta, igual que en WhatsApp e Instagram; todo aparece en Mensajes, el Historial y las tareas.
- Migración (en los dos proyectos de Supabase): «messenger» en los canales, las conexiones y los eventos pendientes. No borra datos.
- **Probada sin Meta**: con una conexión de prueba (token inventado) en la empresa B de desarrollo, todo el recorrido salvo el envío real (Facebook rechazó el token, como se esperaba). Falta probarla con la app de Meta y una página real. Plan y pendientes en `docs/plan-messenger.md`.
- Planes: Google Business Profile queda para la etapa 7 (falta un perfil de negocio verificado: `docs/plan-google-business.md`).

## Etapa 7 (en curso) — 2026-11-13 — PC escritorio

Puesta en producción, primera parte: **vernatizaciones publicada** en `https://nimbly-casino-zipfile.ngrok-free.dev`, desde la PC escritorio, gratis y sin dominio propio (decisión del usuario; se cambia a un servidor y un dominio más adelante).

- **Despliegue**: `Dockerfile` de la web, `produccion/docker-compose.yml` (servidor con dominio: web, n8n sin publicar y Caddy con https) y `produccion/docker-compose.tunel.yml` (esta PC: web, n8n, Caddy y el túnel de ngrok). Encabezados de seguridad, `/api/salud` y los endpoints de n8n cerrados desde internet. Guía y trámites en `docs/produccion.md`.
- **Base aparte para producción**: proyecto de Supabase `vernatizaciones-produccion`, con las mismas tablas y permisos que el de pruebas (más una migración que cierra los permisos que los proyectos nuevos abren por defecto).
- **Direcciones actualizadas** en Supabase (ingreso), Google (cliente OAuth) y Mercado Pago (aplicación).
- **Probada de punta a punta**: cuenta nueva, Google conectado e «Indicadores del negocio» corrido con «Probar ahora» (planilla real, mail y Historial).
- **Arreglo**: detrás de un proxy, las redirecciones (conectar cuentas, confirmar la cuenta, formulario web) iban a una dirección interna; ahora usan la pública.
- Falta (del usuario): dominio y servidor, servicio de mails propio, verificación de la app de Google, Meta. No es «Versión 7» todavía.

## Versión 6.7 — 2026-11-10 — PC escritorio

Etapa 6b, módulo 7: **Administración, dirección y personal** (funcionalidades 28 a 36 y 76 a 90). El catálogo pasa de 43 a 49 automatizaciones. Con este módulo queda completa la etapa 6b.

- **Facturas recibidas a planilla**: la IA pone cada gasto en una categoría (las tuyas o las de siempre), no carga dos veces la misma factura (aunque esté escrita distinto o llegue dos veces) y, si elegís una planilla de precios, guarda cada producto con su precio.
- **Control de gastos** (nueva): facturas repetidas, facturas contra órdenes de compra, subas de precio de los proveedores y presupuesto del mes por categoría o área. Cada aviso, una vez.
- **Pagos a proveedores con aprobación** (nueva): link personal para quien aprueba (aprobar o rechazar con motivo) y para quien paga (anotar fecha, medio y n° de operación), en la página `/pagos/<token>`. Todo queda en la planilla y en el Historial; nada se paga solo.
- **Vencimientos de documentos y capacitaciones** (nueva): contratos, habilitaciones, seguros, licencias y cursos, con aviso a la empresa y a cada persona.
- **Tareas del equipo** (nueva): reparte las tareas sin responsable según tus reglas, le avisa a cada persona las nuevas y manda el resumen del día y las vencidas.
- **Equipo: ingresos, egresos y ausencias** (nueva): los pasos de cada ingreso y egreso como tareas, el mail de bienvenida y quién va a faltar (con sus tareas de esos días).
- **Indicadores del negocio** (nueva) y pantalla **«Indicadores»** en el panel: ventas del mes, cierre estimado, objetivo, resultado, lo que deja lo vendido, clientes (los que más compran, nuevos, retención) y aviso de los días muy distintos de lo habitual. Sin IA: son cuentas sobre las planillas.
- Ampliadas: Vencimientos a proveedores no avisa las «Rechazada»; las tareas que anotan las automatizaciones pueden llevar «Responsable».
- Probadas con Google Sheets y Gmail reales en la empresa B (y pausadas después). Facturas se probó con Sheets y Gemini reales, pero sin Gmail ni Drive (la empresa B no tiene ese permiso) y con otro modelo de Gemini (`gemini-3.5-flash-lite`), porque el de la plantilla respondía 503 ese día.
- Errores corregidos en las pruebas: Gemini rechazaba el pedido de Facturas con la lista de categorías y el tope de productos juntos; la IA a veces decía «no es un comprobante» de una factura entera; dos mails en vez de uno en Tareas del equipo; la columna del mes en curso no se pintaba en «Indicadores».
- Base: tabla `indicadores` con RLS, y la lista de tipos suma `control-gastos`, `pagos-proveedores`, `vencimientos-documentos`, `equipo`, `tareas-equipo` e `indicadores` (sin tocar datos).

## Versión 6.6 — 2026-11-09 — PC escritorio

Etapa 6b, módulo 6: **Marketing y adquisición de clientes** (funcionalidades 65 a 75). El catálogo pasa de 38 a 43 automatizaciones.

- **Baja de los mails promocionales**: cada mail promocional lleva un link para darse de baja (`/baja/<id>`, sin el mail en la URL; hay que tocar un botón). Cumpleaños, Pedido de reseña, Servicios periódicos, Clientes que dejaron de comprar, Referidos, Recompra, Consultas sin compra y las nuevas no les escriben a los que se dieron de baja.
- **Campañas por mail** (nueva): por segmento, con «Probar», borrador con IA («Armar») y envío de a tandas con tope por día; nada sale sin «Enviar».
- **Etapas del cliente** (nueva): primera compra, cliente frecuente y VIP.
- **Contenido para redes con IA** (nueva): ideas de publicaciones de la semana en «Borrador» y recordatorio de las aprobadas el día que tocan.
- **Respuestas sugeridas para tus reseñas** (nueva): la IA sugiere cada respuesta y avisa las negativas.
- **Programa de puntos** (nueva): puntos por compra, canjes y aviso del premio.
- Ampliadas: el formulario web guarda la campaña de cada contacto (utm_), la Lista de clientes suma «Segmento» y «Campaña», y la bandeja de Mensajes muestra a los interesados en comprar (puntaje de la IA).
- Probadas con Google, Gmail y Gemini reales en la empresa B (y pausadas después). Publicar en redes, las reseñas de Google y los resultados de anuncios siguen necesitando credenciales de Meta y Google.
- Base: tabla `suscripciones` con RLS, columna `puntaje` en `mensajes` y la lista de tipos suma `campanias`, `etapas-cliente`, `contenido-redes`, `respuestas-resenas` y `programa-puntos` (sin tocar datos).

## Versión 6.5 — 2026-11-09 — PC escritorio

Etapa 6b, módulo 5: **Atención al cliente y turnos** (funcionalidades 52 a 64). El catálogo pasa de 36 a 38 automatizaciones.

- **Bandeja de mensajes** (pantalla «Mensajes» del panel): las conversaciones de WhatsApp e Instagram, las que esperan a una persona, «marcar como atendida» y los tiempos de respuesta de la IA y de la empresa.
- **Respuestas con IA** (WhatsApp e Instagram): planilla opcional con información al día (precios, stock, horarios) que la IA lee en cada mensaje, detección de clientes disconformes (siempre se derivan) y la clasificación de cada mensaje guardada en la base. Las dos plantillas salen del mismo armado.
- **Reclamos de clientes** (nueva): planilla con N° y estado, que suma sola los reclamos de WhatsApp, Instagram y el formulario; aviso al cliente en cada paso y resumen diario de abiertos y fuera de plazo.
- **Reserva de turnos**: link de cada turno en la confirmación (`/turno/<token>`) para confirmar, cambiar o cancelar (planilla, Google Calendar y mails), y lista de espera en la página de reservas (se le avisa si se cancela un turno de ese día).
- **Recordatorio de turnos**: el link para confirmar, cambiar o cancelar, y la opción de escribirle el día después del turno con el link de la reseña.
- **Servicios periódicos** (nueva): les escribe a los clientes a los que les toca volver, con el link de la página de reservas.
- Probadas con Google, Gmail y Gemini reales en la empresa B (y pausadas después). WhatsApp e Instagram reales siguen esperando a Meta (etapa 7). Errores corregidos en las pruebas: fecha en UTC de los reclamos de WhatsApp, el borrado del evento del calendario que se reintentaba, la hora usada antes de tiempo en las páginas de turno y presupuesto.
- Base: columnas nuevas en `mensajes` (clasificación y atendido) y la lista de tipos suma `reclamos` y `servicios-periodicos` (sin tocar datos).

## Versión 6.4 — 2026-11-08 — PC escritorio

Etapa 6b, módulo 4: **Pedidos, logística y stock** (funcionalidades 37 a 51). El catálogo pasa de 32 a 36 automatizaciones.

- **Seguimiento de pedidos**: aviso al cliente por cada cambio de estado (con el link de seguimiento) y hoja del día para la empresa (qué preparar, envíos demorados, pedidos sin retirar, entregas fallidas). Sirve la planilla de ventas de Pago de Mercado Pago con una columna «Estado».
- **Cambios, devoluciones y garantías**: aviso por cada pedido nuevo con el control del plazo, avisos al cliente en cada paso y recordatorio de los que esperan respuesta.
- **Órdenes de compra a proveedores**: borradores por proveedor según el stock y las ventas de las últimas 8 semanas, que se mandan recién con «Enviar»; aviso de las atrasadas.
- **Rentabilidad por producto**: reporte mensual de ganancia por producto.
- **Alerta de stock bajo**: vencimientos (columna «Vence») y diferencias de inventario (columna «Contado»).
- **Arreglo en todo el proyecto**: los nodos HTTP de n8n leían con los acentos rotos las planillas grandes (`includeGridData`); ahora se arman con respuesta JSON. Se reparó la copia de seguridad de prueba que había quedado con 12 textos rotos.
- Probadas con Google y Gmail reales en la empresa B (y pausadas después). Etiquetas, seguimiento con el transportista e inventario multicanal siguen necesitando credenciales.
- Base: la lista de tipos suma `pedidos`, `cambios-devoluciones`, `ordenes-compra` y `rentabilidad` (sin tocar datos).

## Versión 6.3 — 2026-11-08 — PC escritorio

Etapa 6b, módulo 3: **Ventas y CRM** (funcionalidades 1 a 14). El catálogo pasa de 27 a 32 automatizaciones.

- **Presupuestos con aceptación online**: desde una planilla, «Enviar» manda el detalle con un link propio (firmado por la web) para aceptarlo o rechazarlo; recordatorio, vencimiento y aviso a la empresa cuando el cliente responde. «Armar» calcula el total con la lista de precios o arma un borrador con IA que queda en «Revisar». Página pública `/presupuesto/<token>`.
- **Links de pago con seguimiento**: crea links de Mercado Pago desde la planilla, los manda, detecta el pago por su referencia, recuerda una vez y vence.
- **Recordatorio de recompra**, **Ideas de venta cruzada** y **Programa de referidos** (con «¿Quién te recomendó?» en el formulario web).
- Ampliadas: Seguimiento (puntaje de la IA y reparto entre vendedores), Respuestas con IA por WhatsApp e Instagram (tipo de consulta y puntaje), Lista de clientes (Cliente o Prospecto y posibles duplicados) y Clientes que dejaron de comprar (según la frecuencia de cada cliente).
- Probadas con Google, Gmail, Gemini y Mercado Pago reales en la empresa B (y pausadas después). Errores corregidos en las pruebas: la búsqueda de precios tomaba una frase entera como un producto, el pedido a la IA pisaba el texto del cliente, «(opcional)» repetido en cinco campos y el detalle por frecuencia de Clientes que dejaron de comprar.
- Formularios incompletos (#5) no se hace por privacidad; carritos (#9) y firma con validez legal (#8) necesitan credenciales de afuera.
- Base: la lista de tipos suma `recompra`, `venta-cruzada`, `presupuestos`, `referidos` y `links-pago` (sin tocar datos).

## Versión 6.2 — 2026-11-08 — PC escritorio

Etapa 6b, módulo 2: **Finanzas y Mercado Pago** (funcionalidades 15 a 27). El catálogo pasa de 22 a 27 automatizaciones.

- **Conciliación semanal de Mercado Pago**: cobros que no están en la planilla de ventas (por N° de operación, o por fecha y monto si no hay esa columna), ventas devueltas o con contracargo, la semana y la plata por acreditar por día. Probada de punta a punta con datos reales.
- **Pagos que no se completaron**: rechazados (solo si el cliente no volvió a pagar) y pendientes, con aviso a la empresa y mail opcional al cliente.
- **Control de pagos**: duplicados, contracargos, reclamos y señales de posible fraude.
- **Devoluciones de Mercado Pago**: se piden desde Activas y alguien las aprueba; idempotentes, con doble control y un webhook que exige el secreto de la web. Seguimiento de todas las devoluciones.
- **Suscripciones de Mercado Pago**: altas, pausas, bajas y cobros rechazados.
- **Resumen mensual**: comisión por medio de pago.
- La web manda su secreto en todas las llamadas a n8n; tabla `devoluciones` con RLS.
- La facturación automática (#25) queda pendiente de credenciales de ARCA.

## Versión 6.1 — 2026-11-07 — PC escritorio

Etapa 6b, módulo 1: **Seguridad y monitoreo** (funcionalidades 91 a 99 del roadmap, ver `docs/ampliacion-catalogo.md`). El catálogo pasa de 19 a 22 automatizaciones, en nueve áreas.

- **Catálogo en nueve áreas** (Ventas y CRM, Finanzas y pagos, Administración y proveedores, Pedidos, logística y stock, Atención al cliente y turnos, Marketing, Dirección y análisis, Personal y organización, Seguridad y monitoreo), con la auditoría de las 19 y la matriz de las 99 funcionalidades.
- **Tres automatizaciones nuevas**, probadas de punta a punta con Google real en la empresa B: **Aviso de problemas en tus automatizaciones** (un mail diario solo si algo falló o pide atención), **Revisión de tus planillas** (avisa si una planilla no se abre, perdió la pestaña del link o no tiene las columnas esperadas) y **Copia de seguridad de tus planillas** (copia diaria de cada planilla en el Drive de la empresa, verificada pestaña por pestaña; las versiones anteriores quedan en el historial de versiones de la copia).
- **Mantenimiento automático** cada 5 minutos: recupera lo que n8n no pudo anotar con la web caída (también las claves, para no procesar dos veces un pago o un mail), vuelve a correr las diarias, semanales y mensuales que fallaron por un problema pasajero (solo si no habían mandado ni escrito nada) y entrega los formularios y mensajes que llegaron con n8n caído (antes se perdían).
- **Monitor**: «Cómo vienen tus automatizaciones» en Inicio y la salud de cada una en Activas (atrasada, falló, se va a reintentar, esperando al motor, falta una cuenta).
- **Registro de actividad**: Historial → «Cambios en tu cuenta» (quién hizo qué y lo que hizo el sistema solo).
- **Conexiones**: quién usa cada cuenta y cuándo anduvo bien por última vez.
- **Respaldo de la plataforma**: `scripts/respaldo-plataforma.mjs` guarda las tablas, los usuarios y los workflows, y lo verifica.
- Pruebas: `npm test` (reglas de recuperación, reintentos y salud), las de los nodos de las 22 plantillas (las 19 originales sin cambios), RLS con las tablas nuevas y `next build`. Probado con la web y n8n apagados a propósito.
- Base: tablas `actividad`, `eventos_pendientes`, `mantenimiento` y `copias_planillas`, columnas de última vuelta y reintentos en `automatizaciones_activas`, y la lista de tipos ampliada.

## Versión 6 — 2026-11-07 — PC escritorio

Etapa 6: lista para clientes. Nombre definitivo: **vernatizaciones**.

- **Más automatizaciones** (pedido del usuario): el catálogo pasó de 8 a 19. Nuevas: Saludo de cumpleaños, Pedido de reseña, Recordatorio de turnos, Clientes que dejaron de comprar, Vencimientos a proveedores, Reporte semanal de ventas con IA, Resumen mensual de Mercado Pago, Aviso de venta grande, Consultas que no terminaron en compra, Lista de clientes al día y Reserva de turnos. Además: tareas automáticas en la planilla de pendientes, Seguimiento con análisis de IA y aviso de conversaciones nuevas en las Respuestas con IA. Todas con pruebas de su código y validadas en n8n.
- **Reserva de turnos** (salió de «Próximamente»): cada empresa tiene una página pública de reservas donde sus clientes eligen servicio, día y un horario libre (según su horario, su planilla de turnos y su Google Calendar). Al reservar se anota en la planilla y en el calendario, le llega la confirmación al cliente y el aviso a la empresa. Nuevo permiso de Google: Calendar. **Probada de punta a punta con Google real.**
- **«Probar ahora»** en Activas: ejecuta la automatización en el momento con la configuración real (con confirmación) y muestra el resultado en la tarjeta.
- **Aviso de cuenta desconectada**: si Google o Mercado Pago dejan de dar permiso, el panel lo avisa con «Volver a conectar» y el Historial lo explica.
- **Página de inicio pública** en `/` (la planilla que se completa sola, cómo funciona, las automatizaciones por área, preguntas frecuentes), con SEO básico (`robots.txt`, `sitemap.xml`, Open Graph). Con sesión, lleva directo al panel.
- **Privacidad y Términos** (`/privacidad` y `/terminos`), con la cláusula de Uso Limitado de Google y las leyendas de la Ley 25.326; enlazadas desde la portada y el registro.
- **Arreglo importante**: los mails a clientes (bienvenida, confirmación de turnos, comprobantes, saludos, recordatorios) fallaban con 403 en las empresas que solo dieron el permiso de enviar mails, porque el nodo de Gmail leía el perfil para poner el nombre de la empresa como remitente. Ahora salen con el nombre de la cuenta de Gmail.
- Probadas de punta a punta en la empresa de prueba B: Reserva de turnos, Saludo de cumpleaños, Pedido de reseña, Recordatorio de turnos, Clientes que dejaron de comprar, Vencimientos a proveedores, Resumen mensual de Mercado Pago, Reporte semanal, Seguimiento con IA, Consultas sin compra y Lista de clientes. Aviso de venta grande y las tareas de Mercado Pago quedaron con sus pruebas unitarias (falta un pago de prueba). WhatsApp e Instagram siguen sin probar con cuentas reales (etapa 7).

## Versión 5 — 2026-10-25 — PC escritorio

Etapa 5: las automatizaciones que estaban en «Próximamente». Ya no queda ninguna en «Próximamente».

- **Pago de Mercado Pago → venta registrada** (el fuerte del producto): la empresa conecta su cuenta con un botón (OAuth; el permiso queda como credencial de n8n, que lo renueva sola). Cada 5 minutos busca los pagos aprobados que cobró la cuenta, carga cada venta en la planilla de ventas (fecha y hora, cliente, detalle, monto, medio de pago y N° de operación, así el Resumen diario también la cuenta) y le manda el comprobante al cliente. No registra dos veces el mismo pago y, si la planilla falla, lo reintenta. Probada de punta a punta con cuentas de prueba de Mercado Pago.
- **Alerta de stock bajo**: a la hora elegida revisa la planilla de stock y, si algún producto llegó a su mínimo, manda un aviso agrupado por proveedor (si no hay nada para reponer, no manda nada). Probada de punta a punta.
- **Respuestas automáticas con IA por WhatsApp y por Instagram**: Gemini contesta los mensajes de los clientes solo con la información del negocio que carga la empresa, se presenta como asistente automático, sabe la fecha y la hora y tiene en cuenta lo que se venía hablando. Si no sabe o el cliente quiere hacer un pedido, le dice que le escribe una persona y la conversación le llega por mail a la empresa. WhatsApp se conecta con los datos de Meta y Instagram con un botón (el permiso se renueva solo cada lunes). Los mensajes entran por un webhook con firma (`/api/meta/webhook`) y quedan en la tabla `mensajes`. **Probadas de punta a punta con mensajes simulados (`scripts/mensaje-simulado.mjs`); falta la prueba con la app de Meta y cuentas reales, que queda para el final** (Facebook no dejó registrar la cuenta de desarrollador desde un dispositivo nuevo).
- Conexiones suma Mercado Pago, WhatsApp e Instagram, cada una con su «Para qué la usamos» y desconectar (que pone en pausa las automatizaciones que la usan). Las pantallas piden las cuentas que le faltan a cada automatización.
- `/api/n8n/nuevos` y la tabla `elementos_vistos` sirven para los mails de Facturas y los pagos de Mercado Pago.
- Pruebas con datos simulados para las plantillas nuevas (Mercado Pago 10, Stock 6, Respuestas con IA 6) y un caso más de RLS.

## Versión 4 — 2026-10-21 — PC escritorio

Etapa 4: las otras tres automatizaciones, reales y probadas de punta a punta.

- **Facturas recibidas a planilla**: cada 10 minutos busca en Gmail los mails con PDF de la etiqueta o los remitentes elegidos; Gemini lee cada factura (proveedor, CUIT, comprobante, fecha, vencimiento del pago y monto; las notas de crédito restan), el PDF se guarda en Drive en «Facturas recibidas / AAAA-MM» y la fila se carga en la planilla de gastos siguiendo sus columnas. No carga dos veces el mismo mail, saltea los PDF que no son facturas y, si una falla, lo anota y sigue con las demás.
- **Seguimiento de clientes nuevos**: el formulario de la web de cada empresa (link o código listo para pegar, con trampa para robots) avisa al vendedor, guarda el contacto en la planilla de clientes y le manda la bienvenida. Quien lo completa ve «¡Gracias por escribir!».
- **Recordatorio de cobros**: todos los días a las 9 revisa la planilla de facturas pendientes y le manda a cada cliente un recordatorio antes del vencimiento y otro si ya venció; avisa a la empresa de las vencidas. Cada recordatorio queda anotado en «Último recordatorio» para no repetirlo. Nuevo texto para las facturas vencidas.
- **Permisos de Google por automatización**: al conectar se piden solo los básicos; Facturas (leer mails, editar planillas y guardar archivos de la app en Drive), Seguimiento y Recordatorio (editar planillas) los piden al activarse con un botón «Dar permisos». Drive solo ve las carpetas que crea la app.
- Los textos que vienen de terceros (formulario, PDF) nunca quedan como fórmula en las planillas.
- El Historial no repite el mismo error de una automatización dentro de las 24 horas, y los mensajes de error se traducen según la automatización.
- `scripts/sincronizar-workflows.mjs` actualiza todos los workflows de n8n cuando cambia una plantilla; `scripts/factura-de-prueba.mjs` genera una factura (o un catálogo) de prueba.
- Las plantillas se arman con ayudas compartidas (`n8n/fuentes/comun.mjs`) y el código de sus nodos tiene pruebas con datos simulados (36 en total en las automatizaciones nuevas).

## Versión 3 — 2026-10-20 — PC escritorio

Etapa 3: el motor (n8n) y la primera automatización real, el Resumen diario.

- **n8n 2.44 en Docker** (`n8n/docker-compose.yml`, `npm run n8n:levantar`): solo accesible desde la computadora, en hora de Argentina, con sus datos en un volumen.
- **La web maneja los workflows por la API de n8n**: activar, editar, pausar, reanudar y desconectar Google crean, actualizan, publican o despublican el workflow de cada empresa antes de guardar el cambio en la base. Cada automatización se arma desde su plantilla (`n8n/templates/*.json`) completando las marcas `%%dato%%` con la configuración.
- **Historial real**: cada ejecución avisa a `/api/n8n/ejecuciones`. Si algo falla, un workflow compartido avisa el error y la web lo traduce a un mensaje para la empresa («No pudimos abrir tus planillas…», «En la pestaña «Hoja 1» falta la columna «Monto»…»).
- **Conexión real con Google** (OAuth): cada empresa conecta su cuenta desde Conexiones y sus permisos quedan como credenciales de n8n (en la base solo sus ids). Se piden solo dos permisos: ver planillas y enviar mails. Desconectar borra las credenciales.
- **Resumen diario de punta a punta**: lee las planillas (una o varias; elige la pestaña por nombre, por el link o por sus columnas), calcula ventas de hoy contra ayer, cobros y pendientes vencidos o por vencer, le pide a **Gemini** (`gemini-3.1-flash-lite`) un texto corto en rioplatense y lo manda por **Gmail** desde la cuenta de la empresa. Probado con una cuenta y una planilla reales.
- La interfaz dice qué automatizaciones todavía no se ejecutan (las otras tres, de la etapa 4) en lugar de un aviso general.
- Scripts para probar: `scripts/ejecutar-ahora.mjs` (dispara una automatización sin esperar el horario) y `scripts/link-acceso-prueba.mjs` (entrar con un usuario de prueba sin contraseña). El código de los nodos del Resumen diario vive en `n8n/fuentes/resumen-diario/`, con su generador y una prueba con datos simulados.
- `npm run typecheck` genera los tipos de Next antes de revisar (en una copia recién clonada fallaba).

## Versión 2 — 2026-10-19 — PC escritorio

Etapa 2: Supabase. Login real y datos guardados en la base, con RLS.

- Proyecto de Supabase `vernatizaciones` (región São Paulo) con el esquema en `supabase/migrations/`: empresas, perfiles, automatizaciones_activas, ejecuciones, conexiones y avisos.
- RLS en todas las tablas: cada empresa ve solo lo suyo. Desde el navegador solo se puede leer (y pedir «Avisarme»); activar, pausar, editar y las conexiones pasan por acciones del servidor que verifican al usuario y filtran por su empresa.
- Login y registro con mail y contraseña (Supabase Auth), con confirmación por mail (`/auth/confirmar`) y mensajes de error en español.
- `proxy.ts`: refresca la sesión y, sin sesión, las pantallas internas llevan a «Ingresar».
- Onboarding: crea la empresa, el perfil y la conexión de Google en un solo paso (función `crear_empresa`).
- Endpoint `POST /api/n8n/ejecuciones` (con secreto compartido) para que n8n registre cada ejecución en el Historial. La app refresca los datos cada 30 segundos y al volver a la pestaña.
- Avisos en pantalla de lo que todavía no funciona de verdad: el motor de automatizaciones, la conexión real con Google y el link del formulario web.
- Scripts para crear usuarios de prueba confirmados y para verificar el aislamiento entre empresas (`scripts/probar-rls.mjs`: 21 chequeos).
- Sin variables de Supabase, la app sigue funcionando con los datos simulados de la Versión 1.

## Versión 1 — 2026-10-19 — PC escritorio

Etapa 1: toda la web funcionando con datos simulados, sin backend.

- Proyecto Next.js 16 (App Router) + TypeScript + Tailwind v4, con los tokens de diseño en un solo lugar (`app/globals.css`) y las tipografías Bricolage Grotesque y Manrope.
- Barra lateral con Inicio, Automatizaciones, Activas (con contador), Conexiones, Historial y la empresa abajo. En celular se apila arriba.
- Login y registro (simulados, los datos quedan en el navegador).
- Onboarding de 3 pasos: nombre de la empresa, tipo de negocio y herramientas que usa.
- Catálogo con buscador, filtros por área, recomendadas primero según el onboarding, sección «Para empezar» con las 4 automatizaciones y «Próximamente» con botón «Avisarme».
- Panel «Probar» con el evento de ejemplo y los pasos ejecutándose uno por uno, aclarando que es una simulación.
- Configurar y activar: formulario según cada automatización, con validaciones en español (links de Google Sheets y Drive, mails, números). Si falta Google, primero lleva a Conexiones.
- Activas: estado, última ejecución, pausar / reanudar y editar configuración. Link y código del formulario para la web en «Seguimiento de clientes nuevos».
- Conexiones: conectar y desconectar la cuenta de Google (simulado). Al desconectar se pausan las automatizaciones que la usan.
- Historial con filtros por automatización y resultado (también desde la URL).
- Planillas modelo en CSV con las columnas que espera cada automatización.
- README con instrucciones para levantarlo y `.env.example`.
