import * as XLSX from 'xlsx';
import {
  evaluarSerieConLSTM,
  ModelConfig,
  ResultadoInferenciaLSTM,
  TipoAnomalia,
} from './lstmService';

export interface RegistroClienteExcel {
  idCliente: string;
  nombreCliente: string;
  municipio: string;
  lecturas: number[];
  etiquetasPeriodos: string[];
}

export interface ResultadoAuditoriaCliente extends RegistroClienteExcel {
  resultadoLSTM: ResultadoInferenciaLSTM;
}

export interface ResumenAuditoriaMasiva {
  totalClientes: number;
  clientesNormales: number;
  clientesConAlerta: number;
  resultados: ResultadoAuditoriaCliente[];
}

const PERIODOS_PLANTILLA = [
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

const CLIENTES_SIMULADOS_CAUCA: Array<{
  NIC: string;
  Cliente: string;
  Municipio: string;
  lecturas: number[];
}> = [
  {
    NIC: 'NIC-4100281',
    Cliente: 'Panadería El Trigo Caucano',
    Municipio: 'Popayán',
    lecturas: [148, 152, 145, 158, 162, 150, 146, 155, 160, 149, 154, 157],
  },
  {
    NIC: 'NIC-4100944',
    Cliente: 'Finca Cafetera San José',
    Municipio: 'Timbío',
    lecturas: [92, 95, 89, 94, 97, 91, 90, 96, 93, 95, 92, 94],
  },
  {
    NIC: 'NIC-4201530',
    Cliente: 'Comercializadora del Norte S.A.S.',
    Municipio: 'Santander de Quilichao',
    lecturas: [210, 215, 205, 218, 222, 208, 212, 219, 214, 216, 211, 465],
  },
  {
    NIC: 'NIC-4300712',
    Cliente: 'Droguería Central del Valle',
    Municipio: 'Puerto Tejada',
    lecturas: [175, 180, 172, 178, 184, 176, 171, 179, 182, 174, 177, 181],
  },
  {
    NIC: 'NIC-4402198',
    Cliente: 'Beneficiadero Floralia',
    Municipio: 'Piendamó',
    lecturas: [134, 138, 131, 140, 136, 133, 129, 137, 139, 132, 135, 18],
  },
];

/**
 * Genera y descarga una plantilla .xlsx con 5 clientes simulados del departamento del Cauca.
 */
export function descargarPlantillaPruebaExcel(): void {
  const filas = CLIENTES_SIMULADOS_CAUCA.map((item) => {
    const fila: Record<string, string | number> = {
      NIC: item.NIC,
      Cliente: item.Cliente,
      Municipio: item.Municipio,
    };
    PERIODOS_PLANTILLA.forEach((periodo, idx) => {
      fila[periodo] = item.lecturas[idx];
    });
    return fila;
  });

  const hoja = XLSX.utils.json_to_sheet(filas);
  hoja['!cols'] = [
    { wch: 15 },
    { wch: 32 },
    { wch: 24 },
    ...PERIODOS_PLANTILLA.map(() => ({ wch: 11 })),
  ];

  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Consumos_Cauca');
  XLSX.writeFile(libro, 'plantilla_auditoria_ceo_cauca.xlsx');
}

const COLUMNAS_METADATOS = new Set([
  'nic',
  'cuenta',
  'id',
  'id_cliente',
  'codigo',
  'código',
  'cliente',
  'nombre',
  'usuario',
  'suscriptor',
  'razon_social',
  'razón_social',
  'municipio',
  'ciudad',
  'sede',
  'zona',
  'estrato',
  'tarifa',
  'sector',
  'direccion',
  'dirección',
  'medidor',
]);

function normalizarClave(clave: string): string {
  return clave.trim().toLowerCase().replace(/\s+/g, '_');
}

/**
 * Lee un archivo .xlsx, .xls o .csv y extrae los clientes junto con sus series cronológicas de consumo.
 */
export async function leerArchivoClientesExcel(
  archivo: File
): Promise<RegistroClienteExcel[]> {
  const buffer = await archivo.arrayBuffer();
  const libro = XLSX.read(buffer, { type: 'array' });

  if (libro.SheetNames.length === 0) {
    throw new Error('El archivo seleccionado no contiene hojas de cálculo legibles.');
  }

  const primeraHoja = libro.Sheets[libro.SheetNames[0]];
  const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(primeraHoja, {
    defval: '',
  });

  if (filas.length === 0) {
    throw new Error('La hoja de cálculo está vacía. Descargue la plantilla de prueba para ver el formato esperado.');
  }

  const registros: RegistroClienteExcel[] = [];

  filas.forEach((fila, indice) => {
    const claves = Object.keys(fila);
    let idCliente = `CLI-${String(indice + 1).padStart(3, '0')}`;
    let nombreCliente = `Suscriptor ${indice + 1}`;
    let municipio = 'Cauca';

    const lecturas: number[] = [];
    const etiquetasPeriodos: string[] = [];

    for (const clave of claves) {
      const claveNorm = normalizarClave(clave);
      const valorRaw = fila[clave];

      if (['nic', 'cuenta', 'id', 'id_cliente', 'codigo', 'código', 'medidor'].includes(claveNorm)) {
        if (String(valorRaw).trim()) idCliente = String(valorRaw).trim();
        continue;
      }

      if (['cliente', 'nombre', 'usuario', 'suscriptor', 'razon_social', 'razón_social'].includes(claveNorm)) {
        if (String(valorRaw).trim()) nombreCliente = String(valorRaw).trim();
        continue;
      }

      if (['municipio', 'ciudad', 'zona', 'sede'].includes(claveNorm)) {
        if (String(valorRaw).trim()) municipio = String(valorRaw).trim();
        continue;
      }

      if (COLUMNAS_METADATOS.has(claveNorm)) {
        continue;
      }

      const textoValor = String(valorRaw).trim().replace(',', '.');
      if (textoValor === '') continue;

      const numero = Number(textoValor);
      if (Number.isFinite(numero) && numero >= 0) {
        lecturas.push(numero);
        etiquetasPeriodos.push(clave.trim());
      }
    }

    if (lecturas.length >= 4) {
      registros.push({
        idCliente,
        nombreCliente,
        municipio,
        lecturas,
        etiquetasPeriodos,
      });
    }
  });

  if (registros.length === 0) {
    throw new Error(
      'No se encontraron filas con al menos 4 lecturas numéricas cronológicas de consumo (kWh). Verifique las columnas del archivo.'
    );
  }

  return registros;
}

/**
 * Ejecuta la inferencia LSTM por lotes para todos los clientes cargados desde Excel o CSV.
 */
export async function ejecutarAuditoriaMasivaLSTM(
  clientes: RegistroClienteExcel[],
  config?: ModelConfig
): Promise<ResumenAuditoriaMasiva> {
  const resultados: ResultadoAuditoriaCliente[] = [];

  for (const cliente of clientes) {
    const resultadoLSTM = await evaluarSerieConLSTM(cliente.lecturas, config);
    resultados.push({
      ...cliente,
      resultadoLSTM,
    });
  }

  const clientesConAlerta = resultados.filter((r) => r.resultadoLSTM.esAnomalia).length;
  const clientesNormales = resultados.length - clientesConAlerta;

  return {
    totalClientes: resultados.length,
    clientesNormales,
    clientesConAlerta,
    resultados,
  };
}

function recomendacionOperativa(tipo: TipoAnomalia): string {
  switch (tipo) {
    case 'Pico atípico / Posible sobrecargo':
      return 'Retener factura preventivamente, validar lectura fotográfica de medidor y descartar error de digitación o fuga interna.';
    case 'Caída abrupta / Posible falla o manipulación':
      return 'Programar inspección técnica en terreno (control de pérdidas no técnicas, posible medidor frenado o derivación directa).';
    default:
      return 'Liberar facturación automática en ciclo normal.';
  }
}

/**
 * Exporta el reporte ejecutivo de auditoría y alertas tempranas en formato Excel (.xlsx).
 */
export function descargarReporteAlertasExcel(resumen: ResumenAuditoriaMasiva): void {
  const filasDetalle = resumen.resultados.map((item) => {
    const r = item.resultadoLSTM;
    const ultimoPeriodo =
      item.etiquetasPeriodos[item.etiquetasPeriodos.length - 1] || 'Último período';

    return {
      NIC_Cuenta: item.idCliente,
      Cliente: item.nombreCliente,
      Municipio: item.municipio,
      Periodo_Auditado: ultimoPeriodo,
      Meses_Analizados: item.lecturas.length,
      Consumo_Esperado_LSTM_kWh: Number(r.esperado.toFixed(2)),
      Consumo_Real_Facturado_kWh: Number(r.actual.toFixed(2)),
      Diferencia_kWh: Number((r.actual - r.esperado).toFixed(2)),
      Desviacion_Porcentual: `${(r.desviacionPct * 100).toFixed(2)}%`,
      Umbral_Alerta: `${(r.umbralPct * 100).toFixed(0)}%`,
      Semaforo: r.esAnomalia ? 'ALERTA ROJA' : 'NORMAL (VERDE)',
      Clasificacion_LSTM: r.tipoAnomalia,
      Accion_Operativa_Sugerida: recomendacionOperativa(r.tipoAnomalia),
    };
  });

  const filasAlertas = filasDetalle.filter((f) => f.Semaforo === 'ALERTA ROJA');

  const libro = XLSX.utils.book_new();

  const hojaResumen = XLSX.utils.json_to_sheet([
    { Indicador: 'Entidad Operadora', Valor: 'Compañía Energética de Occidente (CEO) - Cauca' },
    { Indicador: 'Motor Analítico', Valor: 'Red Neuronal LSTM (lstm_ceo.onnx en navegador)' },
    { Indicador: 'Fecha de Generación', Valor: new Date().toLocaleString('es-CO') },
    { Indicador: 'Total Suscriptores Auditados', Valor: resumen.totalClientes },
    { Indicador: 'Facturas en Rango Normal', Valor: resumen.clientesNormales },
    { Indicador: 'Alertas Tempranas Detectadas', Valor: resumen.clientesConAlerta },
  ]);
  hojaResumen['!cols'] = [{ wch: 34 }, { wch: 52 }];

  const hojaCompleta = XLSX.utils.json_to_sheet(filasDetalle);
  hojaCompleta['!cols'] = [
    { wch: 16 },
    { wch: 30 },
    { wch: 24 },
    { wch: 16 },
    { wch: 16 },
    { wch: 24 },
    { wch: 24 },
    { wch: 16 },
    { wch: 20 },
    { wch: 15 },
    { wch: 18 },
    { wch: 40 },
    { wch: 65 },
  ];

  XLSX.utils.book_append_sheet(libro, hojaCompleta, 'Auditoria_Completa');
  if (filasAlertas.length > 0) {
    const hojaSoloAlertas = XLSX.utils.json_to_sheet(filasAlertas);
    hojaSoloAlertas['!cols'] = hojaCompleta['!cols'];
    XLSX.utils.book_append_sheet(libro, hojaSoloAlertas, 'Solo_Alertas_Criticas');
  }
  XLSX.utils.book_append_sheet(libro, hojaResumen, 'Resumen_Ejecutivo');

  XLSX.writeFile(libro, 'reporte_alertas_ceo_cauca.xlsx');
}
