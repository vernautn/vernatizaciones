// Genera un PDF de prueba para «Facturas recibidas a planilla»: una factura B
// inventada (con fecha de hoy) o, con «catalogo», un PDF que no es factura.
// Uso: node scripts/factura-de-prueba.mjs [destino.pdf] [factura|catalogo]
import { writeFileSync } from "node:fs";

const destino = process.argv[2] ?? "factura-de-prueba.pdf";
const tipo = process.argv[3] ?? "factura";

const ZONA = "America/Argentina/Buenos_Aires";
const dia = (dias) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric" }).format(
    new Date(Date.now() + dias * 86_400_000),
  );

const lineas =
  tipo === "catalogo"
    ? [
        [18, "Distribuidora Los Andes SRL"],
        [14, "Catálogo de productos - Primavera 2026"],
        [11, ""],
        [11, "Tornillo autoperforante 8 x 1/2 (caja x 100) ........ $ 12.500,00"],
        [11, "Taco Fischer N° 8 (caja x 100) ...................... $ 9.800,00"],
        [11, "Mecha para concreto 6 mm ............................ $ 4.300,00"],
        [11, ""],
        [11, "Precios sujetos a cambio sin previo aviso. Consultá por cantidad."],
      ]
    : [
        [18, "FACTURA   B          Cód. 006"],
        [12, "Distribuidora Los Andes SRL"],
        [10, "Av. San Martín 1234 - Mendoza   |   CUIT: 30-71234567-8   |   IVA Responsable Inscripto"],
        [10, "Punto de venta: 0003     Comp. Nro: 00012345"],
        [10, `Fecha de emisión: ${dia(0)}`],
        [10, ""],
        [10, "Cliente: Empresa de prueba B   |   CUIT: 20-12345678-9   |   Consumidor final"],
        [10, "Condición de venta: Cuenta corriente 15 días"],
        [10, ""],
        [10, "Cant.   Detalle                                        Precio unit.        Subtotal"],
        [10, "10      Tornillo autoperforante 8 x 1/2 (caja x 100)     $ 12.500,00     $ 125.000,00"],
        [10, "5       Taco Fischer N° 8 (caja x 100)                     $ 9.800,00      $ 49.000,00"],
        [10, "2       Mecha para concreto 6 mm                           $ 5.125,00      $ 10.250,00"],
        [10, ""],
        [12, "Importe total: $ 184.250,00"],
        [10, `Fecha de vencimiento del pago: ${dia(15)}`],
        [10, ""],
        [9, `CAE N°: 76543210987654     Fecha de Vto. de CAE: ${dia(10)}`],
        [9, "Comprobante de prueba generado por vernatizaciones. No es una factura real."],
      ];

// Texto PDF en WinAnsi: los caracteres que no son ASCII van como octales (á → \341).
const escapar = (texto) =>
  [...texto]
    .map((c) => {
      const codigo = c.charCodeAt(0);
      if (c === "(" || c === ")" || c === "\\") return `\\${c}`;
      if (codigo < 128) return c;
      if (codigo < 256) return `\\${codigo.toString(8).padStart(3, "0")}`;
      return "?";
    })
    .join("");

let y = 790;
const contenido = lineas
  .map(([tamano, texto]) => {
    y -= tamano + 10;
    return `BT /F1 ${tamano} Tf 50 ${y} Td (${escapar(texto)}) Tj ET`;
  })
  .join("\n");

const objetos = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
];

let pdf = "%PDF-1.4\n";
const posiciones = objetos.map((objeto, i) => {
  const posicion = pdf.length;
  pdf += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
  return posicion;
});
const xref = pdf.length;
pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
pdf += posiciones.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

writeFileSync(destino, pdf, "latin1");
console.log(`Escrito ${destino} (${tipo})`);
