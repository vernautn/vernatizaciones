import type { AutomatizacionCatalogo, ProximamenteCatalogo } from "./tipos";

/*
  Catálogo de automatizaciones. Vive en el código: para sumar una nueva,
  se agrega acá, se crea su plantilla en /n8n/templates y listo.
*/

export const automatizaciones: AutomatizacionCatalogo[] = [
  {
    slug: "seguimiento-clientes",
    area: "ventas",
    icono: "usuario-nuevo",
    titulo: "Seguimiento de clientes nuevos",
    beneficio: "Ningún contacto de tu web se queda sin respuesta.",
    cuando: "Alguien completa el formulario de tu web",
    entonces: [
      "Se guarda en tu planilla de clientes",
      "Le llega un mail de bienvenida",
      "Se avisa al vendedor",
    ],
    herramientas: ["formulario", "sheets", "gmail"],
    rubros: ["comercio", "servicios", "industria"],
    usaHerramientas: ["gmail", "sheets"],
    requiereGoogle: true,
    plantillaN8n: "seguimiento-clientes.json",
    campos: [
      {
        id: "planillaClientes",
        tipo: "planilla",
        etiqueta: "Planilla de clientes",
        ayuda:
          "Pegá el link de la planilla de Google Sheets donde se van a guardar los contactos.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "clientes.csv",
          columnas: ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje"],
        },
      },
      {
        id: "emailVendedor",
        tipo: "email",
        etiqueta: "Mail del vendedor",
        ayuda: "A este mail le llega el aviso de cada cliente nuevo.",
        placeholder: "ventas@tuempresa.com",
        requerido: true,
      },
      {
        id: "asuntoBienvenida",
        tipo: "texto",
        etiqueta: "Asunto del mail de bienvenida",
        requerido: true,
        porDefecto: "¡Gracias por escribirnos!",
      },
      {
        id: "textoBienvenida",
        tipo: "textoLargo",
        etiqueta: "Texto del mail de bienvenida",
        requerido: true,
        variables: ["nombre", "empresa"],
        porDefecto:
          "Hola {nombre}:\n\nGracias por contactarte con {empresa}. Recibimos tu consulta y en breve te escribimos para ayudarte.\n\n¡Saludos!",
      },
    ],
    prueba: {
      evento: {
        titulo: "Formulario completado en tu web",
        descripcion: "Una persona dejó sus datos en el formulario de contacto.",
        datos: [
          { etiqueta: "Nombre", valor: "Lucía Fernández" },
          { etiqueta: "Email", valor: "lucia.fernandez@ejemplo.com" },
          { etiqueta: "Teléfono", valor: "11 5555-0142" },
          {
            etiqueta: "Mensaje",
            valor: "Hola, quiero un presupuesto para 20 unidades.",
          },
        ],
      },
      pasos: [
        {
          titulo: "Recibir los datos del formulario",
          resultado: "Llegó el contacto de Lucía Fernández.",
        },
        {
          titulo: "Guardar en la planilla de clientes",
          resultado: "Se agregó una fila nueva en la planilla «Clientes».",
        },
        {
          titulo: "Mandar el mail de bienvenida",
          resultado:
            "Se envió «¡Gracias por escribirnos!» a lucia.fernandez@ejemplo.com.",
        },
        {
          titulo: "Avisar al vendedor",
          resultado: "Le llegó el aviso con los datos de Lucía al vendedor.",
        },
      ],
    },
    detalleDemo:
      "Cliente nuevo: Lucía Fernández. Guardado en la planilla, bienvenida enviada y vendedor avisado.",
  },
  {
    slug: "facturas-a-planilla",
    area: "administracion",
    icono: "factura",
    titulo: "Facturas recibidas a planilla",
    beneficio: "Tus gastos cargados y ordenados sin tipear nada.",
    cuando: "Llega un mail con una factura en PDF",
    entonces: [
      "La IA lee proveedor, monto, fecha y vencimiento",
      "Se cargan en tu planilla de gastos",
      "El PDF se guarda en tu Drive, en la carpeta «Facturas recibidas», por mes",
    ],
    herramientas: ["gmail", "ia", "sheets", "drive"],
    rubros: ["comercio", "gastronomia", "industria", "servicios"],
    usaHerramientas: ["gmail", "sheets"],
    requiereGoogle: true,
    plantillaN8n: "facturas-a-planilla.json",
    campos: [
      {
        id: "etiquetaGmail",
        tipo: "texto",
        etiqueta: "Etiqueta de Gmail a revisar",
        ayuda:
          "Si ya separás las facturas con una etiqueta en Gmail, escribí su nombre tal cual.",
        placeholder: "Facturas",
        requerido: false,
      },
      {
        id: "remitentes",
        tipo: "emails",
        etiqueta: "Remitentes a revisar",
        ayuda:
          "O escribí los mails de tus proveedores, separados por comas. Se leen solo los mails con PDF adjunto que lleguen desde que la actives.",
        placeholder: "facturacion@proveedor.com, admin@otroproveedor.com",
        requerido: false,
      },
      {
        id: "planillaGastos",
        tipo: "planilla",
        etiqueta: "Planilla de gastos",
        ayuda:
          "Pegá el link de la planilla donde se van a cargar las facturas. Si está vacía, le agregamos los títulos de las columnas. Los PDF se guardan en tu Drive, en la carpeta «Facturas recibidas».",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "gastos.csv",
          columnas: [
            "Fecha de carga",
            "Proveedor",
            "CUIT",
            "Comprobante",
            "Fecha",
            "Vencimiento",
            "Monto",
            "PDF",
          ],
        },
      },
    ],
    alMenosUno: {
      campos: ["etiquetaGmail", "remitentes"],
      mensaje: "Completá una etiqueta de Gmail o al menos un remitente.",
    },
    prueba: {
      evento: {
        titulo: "Llegó un mail con una factura",
        descripcion: "Un proveedor te mandó su factura en PDF.",
        datos: [
          { etiqueta: "De", valor: "facturacion@distribuidoralosandes.com.ar" },
          { etiqueta: "Asunto", valor: "Factura B 0003-00012345" },
          { etiqueta: "Adjunto", valor: "factura-0003-00012345.pdf (84 KB)" },
        ],
      },
      pasos: [
        {
          titulo: "Detectar el mail con la factura",
          resultado: "Mail de Distribuidora Los Andes con 1 PDF adjunto.",
        },
        {
          titulo: "Leer la factura con IA",
          resultado:
            "Proveedor: Distribuidora Los Andes SRL · Monto: $ 184.250,00 · Fecha: 14/10/2026 · Vence: 29/10/2026.",
        },
        {
          titulo: "Cargar en la planilla de gastos",
          resultado: "Se agregó la factura en la planilla «Gastos».",
        },
        {
          titulo: "Guardar el PDF en Drive",
          resultado: "Guardado en la carpeta Facturas recibidas / 2026-10.",
        },
      ],
    },
    detalleDemo:
      "Factura de Distribuidora Los Andes SRL por $ 184.250,00 cargada y guardada en Drive.",
  },
  {
    slug: "recordatorio-cobros",
    area: "administracion",
    icono: "campana",
    titulo: "Recordatorio de cobros",
    beneficio: "Cobrá a tiempo sin tener que perseguir a nadie.",
    cuando: "Todos los días a las 9, se revisa tu planilla de facturas pendientes",
    entonces: [
      "Le llega un recordatorio al cliente antes del vencimiento",
      "Y otro si ya venció y sigue sin pagar",
      "Si sigue impaga, te avisa a vos",
    ],
    herramientas: ["sheets", "gmail"],
    rubros: ["servicios", "industria", "comercio"],
    usaHerramientas: ["gmail", "sheets", "mercadopago"],
    requiereGoogle: true,
    plantillaN8n: "recordatorio-cobros.json",
    campos: [
      {
        id: "planillaFacturas",
        tipo: "planilla",
        etiqueta: "Planilla de facturas pendientes",
        ayuda:
          "La planilla con las facturas que emitiste. Las que marques como «Pagada» dejan de recibir recordatorios. En la columna «Último recordatorio» anotamos qué mandamos y cuándo (si no la tiene, la agregamos).",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "facturas-pendientes.csv",
          columnas: [
            "Número",
            "Cliente",
            "Mail del cliente",
            "Monto",
            "Vencimiento",
            "Estado",
            "Último recordatorio",
          ],
        },
      },
      {
        id: "diasAntes",
        tipo: "numero",
        etiqueta: "Días antes del vencimiento",
        ayuda: "Cuántos días antes le recordamos al cliente que se le vence.",
        requerido: true,
        porDefecto: 3,
        min: 0,
        max: 30,
      },
      {
        id: "diasDespues",
        tipo: "numero",
        etiqueta: "Días después del vencimiento",
        ayuda:
          "Si pasados estos días sigue impaga, le mandamos otro recordatorio al cliente y te avisamos a vos.",
        requerido: true,
        porDefecto: 5,
        min: 1,
        max: 60,
      },
      {
        id: "textoRecordatorio",
        tipo: "textoLargo",
        etiqueta: "Texto del recordatorio (antes del vencimiento)",
        requerido: true,
        variables: ["cliente", "numero", "monto", "vencimiento"],
        porDefecto:
          "Hola {cliente}:\n\nTe recordamos que la factura {numero} por {monto} vence el {vencimiento}. Si ya la pagaste, ignorá este mensaje.\n\n¡Gracias!",
      },
      {
        id: "textoVencida",
        tipo: "textoLargo",
        etiqueta: "Texto del recordatorio (factura vencida)",
        requerido: true,
        variables: ["cliente", "numero", "monto", "vencimiento"],
        porDefecto:
          "Hola {cliente}:\n\nTe escribimos porque la factura {numero} por {monto} venció el {vencimiento} y todavía figura sin pagar. Si ya la pagaste, avisanos así la marcamos.\n\n¡Gracias!",
      },
      {
        id: "emailDuenio",
        tipo: "email",
        etiqueta: "Tu mail",
        ayuda: "Acá te avisamos de las facturas que siguen impagas.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Revisión diaria de las 9:00",
        descripcion: "Tu planilla tiene estas facturas sin cobrar.",
        datos: [
          { etiqueta: "Panadería San Martín", valor: "$ 45.000 · vence en 3 días" },
          { etiqueta: "Estudio Ríos", valor: "$ 120.000 · venció hace 2 días" },
          {
            etiqueta: "Ferretería El Tornillo",
            valor: "$ 32.500 · venció hace 5 días",
          },
        ],
      },
      pasos: [
        {
          titulo: "Leer la planilla de facturas pendientes",
          resultado: "Hay 3 facturas sin cobrar.",
        },
        {
          titulo: "Recordar las que están por vencer",
          resultado: "Recordatorio enviado a Panadería San Martín (vence en 3 días).",
        },
        {
          titulo: "Recordar las vencidas",
          resultado:
            "Recordatorio enviado a Ferretería El Tornillo (venció hace 5 días). Estudio Ríos todavía está dentro del plazo.",
        },
        {
          titulo: "Avisarte de las impagas",
          resultado:
            "Te llegó un aviso: Ferretería El Tornillo sigue impaga ($ 32.500).",
        },
      ],
    },
    detalleDemo:
      "3 facturas revisadas. 2 recordatorios enviados y 1 aviso de factura impaga.",
  },
  {
    slug: "resumen-diario",
    area: "gestion",
    icono: "grafico",
    titulo: "Resumen diario del negocio",
    beneficio: "Sabé cómo te fue hoy sin abrir ninguna planilla.",
    cuando: "Todos los días, a la hora que elijas",
    entonces: [
      "Se juntan ventas, cobros y pendientes de tus planillas",
      "La IA arma un resumen simple",
      "Te llega por mail",
    ],
    herramientas: ["sheets", "ia", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios", "industria", "otro"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "resumen-diario.json",
    campos: [
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda:
          "Si tenés ventas, cobros y pendientes en una sola planilla con pestañas, pegá el mismo link en los tres campos.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "ventas.csv",
          columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "N° de operación"],
        },
      },
      {
        id: "planillaCobros",
        tipo: "planilla",
        etiqueta: "Planilla de cobros",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: false,
        modelo: {
          archivo: "cobros.csv",
          columnas: ["Fecha", "Cliente", "Monto", "Medio de pago"],
        },
      },
      {
        id: "planillaPendientes",
        tipo: "planilla",
        etiqueta: "Planilla de pendientes",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: false,
        modelo: {
          archivo: "pendientes.csv",
          columnas: ["Fecha", "Detalle", "Vence", "Estado"],
        },
      },
      {
        id: "hora",
        tipo: "hora",
        etiqueta: "Hora del resumen",
        ayuda: "Hora de Argentina.",
        requerido: true,
        porDefecto: "20:00",
      },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el resumen, separados por comas.",
        placeholder: "vos@tuempresa.com, socio@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Son las 20:00, la hora que elegiste",
        descripcion: "Se leen las planillas del día.",
        datos: [
          { etiqueta: "Ventas", valor: "14 filas de hoy" },
          { etiqueta: "Cobros", valor: "6 filas de hoy" },
          { etiqueta: "Pendientes", valor: "9 sin terminar" },
        ],
      },
      pasos: [
        {
          titulo: "Juntar los datos de hoy",
          resultado: "14 ventas por $ 512.300 · 6 cobros por $ 210.000 · 9 pendientes.",
        },
        {
          titulo: "Armar el resumen con IA",
          resultado:
            "«Hoy vendiste $ 512.300, un 12 % más que ayer. Cobraste $ 210.000. Ojo: hay 2 pendientes que vencen mañana.»",
        },
        {
          titulo: "Mandarlo por mail",
          resultado: "Resumen enviado a 2 destinatarios.",
        },
      ],
    },
    detalleDemo: "Resumen del día enviado a 2 destinatarios.",
  },
  {
    slug: "pago-mercadopago-venta",
    area: "ventas",
    icono: "billetera",
    titulo: "Pago de Mercado Pago → venta registrada",
    beneficio: "Cada cobro queda anotado como venta, sin cargarlo a mano.",
    cuando: "Entra un pago en tu cuenta de Mercado Pago",
    entonces: [
      "Se registra la venta en tu planilla",
      "Le llega el comprobante al cliente (si Mercado Pago nos pasa su mail)",
    ],
    herramientas: ["mercadopago", "sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: ["mercadopago"],
    requiereGoogle: true,
    requiereMercadoPago: true,
    plantillaN8n: "pago-mercadopago-venta.json",
    campos: [
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda:
          "Donde se anota cada venta. Si usás el Resumen diario, poné la misma planilla: así el resumen también cuenta lo que cobrás por Mercado Pago.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "ventas.csv",
          columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "N° de operación"],
        },
      },
      {
        id: "textoComprobante",
        tipo: "textoLargo",
        etiqueta: "Comprobante para el cliente",
        ayuda:
          "Se lo mandamos por mail cuando paga, si Mercado Pago nos pasa su mail. Si lo dejás vacío, no se manda.",
        requerido: false,
        variables: ["cliente", "monto", "fecha", "operacion", "empresa"],
        porDefecto:
          "Hola {cliente}:\n\nRecibimos tu pago de {monto} del {fecha} (operación de Mercado Pago {operacion}). ¡Gracias por tu compra!\n\n{empresa}",
      },
    ],
    prueba: {
      evento: {
        titulo: "Entró un pago por Mercado Pago",
        descripcion: "Un cliente te pagó un pedido con Mercado Pago.",
        datos: [
          { etiqueta: "Monto", valor: "$ 24.300" },
          { etiqueta: "Medio", valor: "Dinero en cuenta" },
          { etiqueta: "Cliente", valor: "Martín Gómez" },
        ],
      },
      pasos: [
        {
          titulo: "Detectar el pago nuevo",
          resultado: "Pago aprobado de $ 24.300, operación 1234567890.",
        },
        {
          titulo: "Registrar la venta en tu planilla",
          resultado: "Se agregó la venta en la planilla «Ventas».",
        },
        {
          titulo: "Mandarle el comprobante al cliente",
          resultado: "Comprobante enviado a martin.gomez@ejemplo.com.",
        },
      ],
    },
    detalleDemo: "Venta de Martín Gómez por $ 24.300 registrada (Mercado Pago, operación 1234567890). Comprobante enviado.",
  },
  {
    slug: "alerta-stock-bajo",
    area: "stock",
    icono: "stock",
    titulo: "Alerta de stock bajo",
    beneficio: "Reponé antes de quedarte sin mercadería.",
    cuando: "Todos los días, a la hora que elijas, se revisa tu planilla de stock",
    entonces: [
      "Si algún producto llegó a su mínimo, te llega un aviso",
      "Con la lista de lo que hay que reponer, por proveedor",
    ],
    herramientas: ["sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "industria"],
    usaHerramientas: ["sheets"],
    requiereGoogle: true,
    plantillaN8n: "alerta-stock-bajo.json",
    campos: [
      {
        id: "planillaStock",
        tipo: "planilla",
        etiqueta: "Planilla de stock",
        ayuda: "Una fila por producto, con el stock que tenés y el mínimo que no querés perforar.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "stock.csv",
          columnas: ["Producto", "Stock", "Mínimo", "Proveedor"],
        },
      },
      {
        id: "hora",
        tipo: "hora",
        etiqueta: "Hora del aviso",
        ayuda: "Hora de Argentina. Si no hay nada para reponer, no te llega nada.",
        requerido: true,
        porDefecto: "08:00",
      },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el aviso, separados por comas.",
        placeholder: "vos@tuempresa.com, compras@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Son las 8:00, la hora que elegiste",
        descripcion: "Se revisa tu planilla de stock.",
        datos: [
          { etiqueta: "Productos", valor: "12" },
          { etiqueta: "En el mínimo o por debajo", valor: "3" },
        ],
      },
      pasos: [
        {
          titulo: "Revisar el stock",
          resultado: "3 productos llegaron a su mínimo: tornillos, mechas y cinta aisladora.",
        },
        {
          titulo: "Mandarte la lista para reponer",
          resultado: "Aviso enviado a 1 destinatario, agrupado por proveedor.",
        },
      ],
    },
    detalleDemo: "12 productos revisados: 3 para reponer. Aviso enviado a 1 destinatario.",
  },
  {
    slug: "respuestas-ia-mensajes",
    area: "atencion",
    icono: "mensaje",
    titulo: "Respuestas automáticas con IA por WhatsApp",
    beneficio: "Contestá las consultas de siempre al instante, a toda hora.",
    cuando: "Te llega un mensaje por WhatsApp",
    entonces: [
      "La IA responde con la información de tu negocio",
      "Si no sabe qué contestar, te pasa la conversación por mail",
    ],
    herramientas: ["whatsapp", "ia", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: ["whatsapp"],
    requiereGoogle: true,
    requiereWhatsApp: true,
    plantillaN8n: "respuestas-ia-mensajes.json",
    campos: [
      {
        id: "infoNegocio",
        tipo: "textoLargo",
        etiqueta: "Lo que tiene que saber de tu negocio",
        ayuda:
          "La IA contesta solo con esto: horarios, dirección, qué vendés y a qué precio, medios de pago, envíos y las preguntas que te hacen siempre. Lo que no esté acá no lo inventa: te pasa la conversación.",
        placeholder:
          "Abrimos de lunes a sábado de 9 a 20 h. Estamos en Av. Siempre Viva 742. Hacemos envíos en el día dentro de la ciudad ($ 3.000). Aceptamos efectivo, transferencia y Mercado Pago…",
        requerido: true,
      },
      {
        id: "emailAviso",
        tipo: "email",
        etiqueta: "Mail para avisarte",
        ayuda:
          "Cuando la IA no sabe qué contestar, o el cliente quiere hablar con una persona, te llega la conversación acá para que sigas vos.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Llegó un mensaje por WhatsApp",
        descripcion: "Una clienta pregunta algo que está en la información de tu negocio.",
        datos: [
          { etiqueta: "De", valor: "Laura" },
          { etiqueta: "Mensaje", valor: "¡Hola! ¿Hasta qué hora abren hoy?" },
        ],
      },
      pasos: [
        {
          titulo: "Leer el mensaje con IA",
          resultado: "La respuesta está en la información de tu negocio.",
        },
        {
          titulo: "Responder por WhatsApp",
          resultado: "«¡Hola, Laura! Hoy abrimos hasta las 20 h. ¡Te esperamos!»",
        },
        {
          titulo: "Avisarte si hace falta una persona",
          resultado: "No hizo falta: la IA pudo responder sola.",
        },
      ],
    },
    detalleDemo: "Respondimos a Laura por WhatsApp: «¡Hola, Laura! Hoy abrimos hasta las 20 h. ¡Te esperamos!»",
  },
  {
    slug: "respuestas-ia-instagram",
    area: "atencion",
    icono: "mensaje",
    titulo: "Respuestas automáticas con IA por Instagram",
    beneficio: "Contestá los mensajes directos al instante, a toda hora.",
    cuando: "Te llega un mensaje directo en Instagram",
    entonces: [
      "La IA responde con la información de tu negocio",
      "Si no sabe qué contestar, te pasa la conversación por mail",
    ],
    herramientas: ["instagram", "ia", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: [],
    requiereGoogle: true,
    requiereInstagram: true,
    plantillaN8n: "respuestas-ia-instagram.json",
    campos: [
      {
        id: "infoNegocio",
        tipo: "textoLargo",
        etiqueta: "Lo que tiene que saber de tu negocio",
        ayuda:
          "La IA contesta solo con esto: horarios, dirección, qué vendés y a qué precio, medios de pago, envíos y las preguntas que te hacen siempre. Lo que no esté acá no lo inventa: te pasa la conversación. Si también usás las respuestas por WhatsApp, podés poner el mismo texto.",
        placeholder:
          "Abrimos de lunes a sábado de 9 a 20 h. Estamos en Av. Siempre Viva 742. Hacemos envíos en el día dentro de la ciudad ($ 3.000). Aceptamos efectivo, transferencia y Mercado Pago…",
        requerido: true,
      },
      {
        id: "emailAviso",
        tipo: "email",
        etiqueta: "Mail para avisarte",
        ayuda:
          "Cuando la IA no sabe qué contestar, o el cliente quiere hablar con una persona, te llega la conversación acá para que sigas vos desde Instagram.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Llegó un mensaje directo en Instagram",
        descripcion: "Alguien que vio una publicación pregunta por un producto.",
        datos: [
          { etiqueta: "De", valor: "@martu.decoracion" },
          { etiqueta: "Mensaje", valor: "Hola! ¿Hacen envíos al interior?" },
        ],
      },
      pasos: [
        {
          titulo: "Leer el mensaje con IA",
          resultado: "La respuesta está en la información de tu negocio.",
        },
        {
          titulo: "Responder por Instagram",
          resultado: "«¡Hola! Sí, enviamos a todo el país por correo. ¿A qué ciudad sería?»",
        },
        {
          titulo: "Avisarte si hace falta una persona",
          resultado: "No hizo falta: la IA pudo responder sola.",
        },
      ],
    },
    detalleDemo: "Respondimos por Instagram a un cliente que preguntó «¿Hacen envíos al interior?».",
  },
];

export const proximamente: ProximamenteCatalogo[] = [];
