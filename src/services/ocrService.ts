import Tesseract from 'tesseract.js';

export interface LineaExtraidaOCR {
  lineaOriginal: string;
  lecturaKwh: number;
}

export interface ResultadoOCR {
  textoCrudo: string;
  lecturas: number[];
  detalleLineas: LineaExtraidaOCR[];
}

export type EscenarioDemoOCR = 'normal' | 'pico' | 'caida';

export interface ImagenDemoOCR {
  escenario: EscenarioDemoOCR;
  titulo: string;
  nombreArchivo: string;
  dataUrl: string;
  blob: Blob;
  lecturasEsperadas: number[];
}

const PERIODOS_DEMO = [
  'Dic 2025',
  'Ene 2026',
  'Feb 2026',
  'Mar 2026',
  'Abr 2026',
  'May 2026',
  'Jun 2026',
  'Jul 2026',
  'Ago 2026',
  'Sep 2026',
  'Oct 2026',
  'Nov 2026',
];

const SERIES_DEMO: Record<
  EscenarioDemoOCR,
  { titulo: string; nombreArchivo: string; valores: number[] }
> = {
  normal: {
    titulo: 'Comportamiento Normal (Dic 2025 - Nov 2026)',
    nombreArchivo: 'demo_factura_ceo_normal.png',
    valores: [148, 152, 145, 158, 162, 150, 146, 155, 160, 149, 154, 157],
  },
  pico: {
    titulo: 'Pico Atípico / Posible Sobrecargo (Nov 2026: 340 kWh)',
    nombreArchivo: 'demo_factura_ceo_pico_atipico.png',
    valores: [148, 152, 145, 158, 162, 150, 146, 155, 160, 149, 154, 340],
  },
  caida: {
    titulo: 'Caída Abrupta / Posible Falla o Manipulación (Nov 2026: 15 kWh)',
    nombreArchivo: 'demo_factura_ceo_caida_abrupta.png',
    valores: [148, 152, 145, 158, 162, 150, 146, 155, 160, 149, 154, 15],
  },
};

/**
 * Regla OCR para tablas de 2 columnas (Periodo | Consumo kWh):
 * 1. Recorre el texto línea por línea.
 * 2. Ignora encabezados de tabla y títulos descriptivos.
 * 3. Descarta años de 4 dígitos entre 2000 y 2099 (ej. 2025, 2026).
 * 4. Extrae únicamente el último número válido de cada línea como lectura en kWh.
 */
export function extraerLecturasDeTextoOCR(texto: string): {
  lecturas: number[];
  detalleLineas: LineaExtraidaOCR[];
} {
  const lineas = texto.split(/\r?\n/);
  const lecturas: number[] = [];
  const detalleLineas: LineaExtraidaOCR[] = [];

  const regexEncabezado =
    /\b(periodo|per[ií]odo|consumo|historial|facturaci[oó]n|compa[ñn][ií]a|cliente|cuenta|municipio|resumen)\b/i;

  for (const lineaRaw of lineas) {
    const linea = lineaRaw.trim();
    if (!linea) continue;

    // Si es una fila de encabezado (ej. "Periodo | Consumo kWh") sin dígitos de lectura, se omite
    const tieneDigitos = /\d/.test(linea);
    if (!tieneDigitos) continue;

    if (regexEncabezado.test(linea) && !/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b/i.test(linea)) {
      continue;
    }

    // Buscar todos los números candidatos en la línea (enteros o decimales con punto/coma)
    const coincidencias = linea.match(/\d+(?:[.,]\d+)?/g);
    if (!coincidencias || coincidencias.length === 0) continue;

    const numerosValidos: number[] = [];

    for (const token of coincidencias) {
      const normalizado = token.replace(',', '.');
      const valor = Number.parseFloat(normalizado);
      if (!Number.isFinite(valor)) continue;

      // Descartar años enteros de 4 dígitos entre 2000 y 2099
      const esEnteroCuatroDigitos = /^\d{4}$/.test(token);
      if (esEnteroCuatroDigitos && valor >= 2000 && valor <= 2099) {
        continue;
      }

      numerosValidos.push(valor);
    }

    if (numerosValidos.length > 0) {
      const ultimoNumero = numerosValidos[numerosValidos.length - 1];
      lecturas.push(ultimoNumero);
      detalleLineas.push({
        lineaOriginal: linea,
        lecturaKwh: ultimoNumero,
      });
    }
  }

  return { lecturas, detalleLineas };
}

/**
 * Ejecuta reconocimiento óptico de caracteres (OCR) en español en el navegador con Tesseract.js.
 */
export async function procesarImagenConOCR(
  fuenteImagen: File | Blob | string,
  onProgress?: (progresoPct: number, mensajeEstado: string) => void
): Promise<ResultadoOCR> {
  onProgress?.(5, 'Inicializando motor OCR en español...');

  const resultado = await Tesseract.recognize(fuenteImagen, 'spa', {
    logger: (mensaje) => {
      if (!onProgress) return;
      const pct = typeof mensaje.progress === 'number' ? Math.round(mensaje.progress * 100) : 0;

      const traduccionesEstado: Record<string, string> = {
        'loading tesseract core': 'Cargando núcleo de reconocimiento óptico...',
        'initializing tesseract': 'Inicializando motor Tesseract...',
        'initialized tesseract': 'Motor OCR inicializado',
        'loading language traineddata': 'Descargando diccionario en español (spa)...',
        'loaded language traineddata': 'Diccionario en español cargado',
        'initializing api': 'Preparando análisis de tabla...',
        'recognizing text': 'Extrayendo lecturas de consumo (kWh)...',
      };

      const textoEstado =
        traduccionesEstado[mensaje.status?.toLowerCase() ?? ''] ||
        'Procesando imagen de facturación...';

      onProgress(Math.max(5, pct), textoEstado);
    },
  });

  const textoCrudo = resultado.data.text || '';
  const { lecturas, detalleLineas } = extraerLecturasDeTextoOCR(textoCrudo);

  onProgress?.(100, 'Lectura OCR completada');

  return {
    textoCrudo,
    lecturas,
    detalleLineas,
  };
}

/**
 * Genera en memoria (HTML5 Canvas) una imagen nítida de tabla de 2 columnas (Periodo | Consumo kWh)
 * optimizada para demostrar el flujo real de OCR y descarga directa.
 */
export async function generarImagenDemoTabla(
  escenario: EscenarioDemoOCR
): Promise<ImagenDemoOCR> {
  const info = SERIES_DEMO[escenario];
  const ancho = 560;
  const altoFila = 40;
  const margenSuperiorTabla = 76;
  const altoTotal = margenSuperiorTabla + (PERIODOS_DEMO.length + 1) * altoFila + 28;

  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = altoTotal;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No fue posible inicializar el lienzo HTML5 Canvas en este navegador.');
  }

  // Fondo blanco limpio de alto contraste para OCR
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, ancho, altoTotal);

  // Encabezado superior institucional limpio
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HISTORIAL DE CONSUMO ELECTRICO', 36, 38);

  ctx.fillStyle = '#475569';
  ctx.font = '14px Arial, sans-serif';
  ctx.fillText('Registro mensual de facturacion comercial CEO', 36, 58);

  // Fila de encabezados de la tabla de 2 columnas
  const xTabla = 36;
  const anchoTabla = ancho - 72;
  const xColConsumo = xTabla + anchoTabla - 36;

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(xTabla, margenSuperiorTabla, anchoTabla, altoFila);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Periodo', xTabla + 24, margenSuperiorTabla + 26);

  ctx.textAlign = 'right';
  ctx.fillText('Consumo kWh', xColConsumo, margenSuperiorTabla + 26);

  // Filas de datos Dic 2025 - Nov 2026
  for (let i = 0; i < PERIODOS_DEMO.length; i++) {
    const yFila = margenSuperiorTabla + (i + 1) * altoFila;

    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx.fillRect(xTabla, yFila, anchoTabla, altoFila);

    // Línea divisoria horizontal sutil (sin barras verticales que confundan el OCR con el dígito 1)
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xTabla, yFila);
    ctx.lineTo(xTabla + anchoTabla, yFila);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '19px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(PERIODOS_DEMO[i], xTabla + 24, yFila + 27);

    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(info.valores[i]), xColConsumo, yFila + 27);
  }

  // Borde exterior de la tabla
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(xTabla, margenSuperiorTabla, anchoTabla, (PERIODOS_DEMO.length + 1) * altoFila);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('No se pudo generar el archivo PNG de demostración.'));
    }, 'image/png');
  });

  return {
    escenario,
    titulo: info.titulo,
    nombreArchivo: info.nombreArchivo,
    dataUrl,
    blob,
    lecturasEsperadas: [...info.valores],
  };
}
