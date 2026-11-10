// El mail con los avisos que todavía no te mandamos (cada uno sale una vez).
const { avisos } = $('Calcular').first().json;
const nuevas = new Set($input.first().json.nuevas ?? []);
const aMandar = avisos.filter((a) => nuevas.has(a.clave));
if (aMandar.length === 0) return [{ json: { nada: true, claves: '' } }];
const empresa = $('Datos de la configuración').first().json.empresa ?? '';
return [
  {
    json: {
      nada: false,
      asunto: aMandar.length === 1 ? aMandar[0].asunto : 'Novedades en los números de tu negocio',
      texto: `Hola:\n\n${aMandar.map((a) => a.texto).join('\n\n')}\n\nLos números completos están en «Indicadores», en tu panel.${empresa ? `\n\n${empresa}` : ''}`,
      claves: aMandar.map((a) => a.clave).join(','),
      cantidad: aMandar.length,
    },
  },
];
