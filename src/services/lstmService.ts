import * as ort from 'onnxruntime-web';

export interface ModelConfig {
  model_name: string;
  window_size: number;
  anomaly_pct_threshold: number;
  statistical_p99_pct: number;
  mae_pct: number;
  rmse_pct: number;
  mae_mw: number;
  rmse_mw: number;
  epochs: number;
  best_epoch: number;
  dataset: string;
  trained_at: string;
}

export interface SamplePoint {
  timestamp: string;
  actual: number;
  predicted: number;
  deviation_pct: number;
  is_anomaly: boolean;
}

export type TipoAnomalia =
  | 'Consumo normal'
  | 'Pico atípico / Posible sobrecargo'
  | 'Caída abrupta / Posible falla o manipulación';

export interface ResultadoInferenciaLSTM {
  historialUsado: number[];
  ventana24: number[];
  wMean: number;
  predFactor: number;
  actual: number;
  esperado: number;
  desviacionPct: number;
  umbralPct: number;
  esAnomalia: boolean;
  tipoAnomalia: TipoAnomalia;
}

export type EstadoModelo = 'cargando' | 'listo' | 'faltante' | 'error';

const DEFAULT_CONFIG: ModelConfig = {
  model_name: 'CEO-LSTM-v1',
  window_size: 24,
  anomaly_pct_threshold: 0.15,
  statistical_p99_pct: 0.0351,
  mae_pct: 0.0083,
  rmse_pct: 0.0112,
  mae_mw: 122.57,
  rmse_mw: 165.44,
  epochs: 40,
  best_epoch: 40,
  dataset: 'AEP_hourly.csv',
  trained_at: '2026-11-26T16:29:15Z',
};

let cachedSession: ort.InferenceSession | null = null;
let cachedConfig: ModelConfig = DEFAULT_CONFIG;

function getModelAssetUrl(filename: string): string {
  return `${import.meta.env.BASE_URL}model/${filename}`;
}

function configurarEntornoWasm(): void {
  ort.env.wasm.wasmPaths = new URL(
    `${import.meta.env.BASE_URL}ort/`,
    window.location.origin
  ).href;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
}

export async function cargarConfiguracionYSerie(): Promise<{
  config: ModelConfig;
  series: SamplePoint[];
}> {
  let config = DEFAULT_CONFIG;
  let series: SamplePoint[] = [];

  try {
    const configRes = await fetch(getModelAssetUrl('model_config.json'), {
      cache: 'no-cache',
    });
    if (configRes.ok && !configRes.headers.get('content-type')?.includes('text/html')) {
      const parsed = (await configRes.json()) as Partial<ModelConfig>;
      config = { ...DEFAULT_CONFIG, ...parsed };
      cachedConfig = config;
    }
  } catch (err) {
    console.error('[LSTM] Error cargando model_config.json:', err);
  }

  try {
    const seriesRes = await fetch(getModelAssetUrl('sample_series.json'), {
      cache: 'no-cache',
    });
    if (seriesRes.ok && !seriesRes.headers.get('content-type')?.includes('text/html')) {
      const parsedSeries = (await seriesRes.json()) as SamplePoint[];
      if (Array.isArray(parsedSeries)) {
        series = parsedSeries;
      }
    }
  } catch (err) {
    console.error('[LSTM] Error cargando sample_series.json:', err);
    series = [];
  }

  return { config, series };
}

export async function cargarSesionLSTM(): Promise<{
  estado: EstadoModelo;
  mensaje?: string;
}> {
  if (cachedSession) {
    return { estado: 'listo' };
  }

  try {
    configurarEntornoWasm();

    const onnxUrl = getModelAssetUrl('lstm_ceo.onnx');
    const res = await fetch(onnxUrl, { cache: 'no-cache' });

    if (!res.ok) {
      console.warn(`[LSTM] No se encontró ${onnxUrl} (HTTP ${res.status}).`);
      return {
        estado: 'faltante',
        mensaje: 'Falta pegar lstm_ceo.onnx en public/model/',
      };
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      console.warn('[LSTM] Respuesta HTML recibida en lugar del binario lstm_ceo.onnx.');
      return {
        estado: 'faltante',
        mensaje: 'Falta pegar lstm_ceo.onnx en public/model/',
      };
    }

    const modelBytes = new Uint8Array(await res.arrayBuffer());
    if (modelBytes.byteLength < 32) {
      return {
        estado: 'faltante',
        mensaje: 'Falta pegar lstm_ceo.onnx en public/model/',
      };
    }

    const headerText = new TextDecoder('utf-8', { fatal: false })
      .decode(modelBytes.subarray(0, 15))
      .trim()
      .toLowerCase();
    if (headerText.startsWith('<!doctype') || headerText.startsWith('<html')) {
      return {
        estado: 'faltante',
        mensaje: 'Falta pegar lstm_ceo.onnx en public/model/',
      };
    }

    cachedSession = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ['wasm'],
    });

    return { estado: 'listo' };
  } catch (err) {
    console.error('[LSTM] Error al inicializar onnxruntime-web / lstm_ceo.onnx:', err);
    const detalle =
      err instanceof Error ? err.message : 'Error desconocido al inicializar ONNX Runtime';
    return {
      estado: 'error',
      mensaje: `No fue posible inicializar lstm_ceo.onnx: ${detalle}`,
    };
  }
}

export function modeloEstaListo(): boolean {
  return cachedSession !== null;
}

/**
 * Ejecuta el modelo LSTM en navegador aplicando normalización relativa por ventana de 24 pasos.
 * Válido indistintamente para series en MW (subestaciones) o kWh (facturación comercial/residencial).
 */
export async function evaluarSerieConLSTM(
  lecturas: number[],
  configOverride?: ModelConfig
): Promise<ResultadoInferenciaLSTM> {
  const lecturasLimpias = lecturas.filter((v) => Number.isFinite(v) && v >= 0);

  if (lecturasLimpias.length < 4) {
    throw new Error(
      'Se requieren al menos 4 lecturas cronológicas válidas para ejecutar el pronóstico LSTM.'
    );
  }

  if (!cachedSession) {
    const carga = await cargarSesionLSTM();
    if (carga.estado !== 'listo' || !cachedSession) {
      throw new Error(
        carga.mensaje ||
          'Falta pegar lstm_ceo.onnx en public/model/. Copie el modelo entrenado en Google Colab y recargue la página.'
      );
    }
  }

  const config = configOverride ?? cachedConfig;

  // 1. Separar historial previo y lectura actual a auditar
  const historial = lecturasLimpias.slice(0, -1);
  const actual = lecturasLimpias[lecturasLimpias.length - 1];

  // 2. Construir ventana de 24 períodos
  const promedioHistorial =
    historial.reduce((acc, val) => acc + val, 0) / Math.max(historial.length, 1);

  let ventana24: number[];
  if (historial.length < 24) {
    const faltantes = 24 - historial.length;
    ventana24 = [...Array<number>(faltantes).fill(promedioHistorial), ...historial];
  } else {
    ventana24 = historial.slice(-24);
  }

  // 3. Normalización relativa respecto al promedio de la ventana de 24 pasos
  const wMean = ventana24.reduce((acc, val) => acc + val, 0) / 24;
  const divisorSeguro = Math.max(wMean, 1e-6);
  const ventanaNormalizada = Float32Array.from(ventana24.map((v) => v / divisorSeguro));

  const inputTensor = new ort.Tensor('float32', ventanaNormalizada, [1, 24, 1]);
  const nombreEntrada = cachedSession.inputNames.includes('input')
    ? 'input'
    : cachedSession.inputNames[0];

  // 4. Ejecutar inferencia ONNX en el navegador
  const feeds: Record<string, ort.Tensor> = { [nombreEntrada]: inputTensor };
  const resultados = await cachedSession.run(feeds);

  const nombreSalida = cachedSession.outputNames.includes('output')
    ? 'output'
    : cachedSession.outputNames[0];
  const outputTensor = resultados[nombreSalida];

  if (!outputTensor || outputTensor.data.length === 0) {
    throw new Error('El modelo LSTM no devolvió un tensor de salida válido.');
  }

  const predFactor = Number(outputTensor.data[0]);
  const esperado = predFactor * wMean;
  const desviacionPct = Math.abs(actual - esperado) / Math.max(esperado, 1e-6);
  const esAnomalia = desviacionPct > config.anomaly_pct_threshold;

  let tipoAnomalia: TipoAnomalia = 'Consumo normal';
  if (esAnomalia) {
    tipoAnomalia =
      actual > esperado
        ? 'Pico atípico / Posible sobrecargo'
        : 'Caída abrupta / Posible falla o manipulación';
  }

  return {
    historialUsado: historial,
    ventana24,
    wMean,
    predFactor,
    actual,
    esperado,
    desviacionPct,
    umbralPct: config.anomaly_pct_threshold,
    esAnomalia,
    tipoAnomalia,
  };
}
