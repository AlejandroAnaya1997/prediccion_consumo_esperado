import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  ScanLine,
  Download,
  Play,
  Plus,
  Trash2,
  CheckCircle2,
  AlertOctagon,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  EscenarioDemoOCR,
  generarImagenDemoTabla,
  ImagenDemoOCR,
  procesarImagenConOCR,
} from '../services/ocrService';
import {
  evaluarSerieConLSTM,
  ModelConfig,
  ResultadoInferenciaLSTM,
} from '../services/lstmService';

interface OcrAuditTabProps {
  config: ModelConfig;
}

export const OcrAuditTab: React.FC<OcrAuditTabProps> = ({ config }) => {
  const inputArchivoRef = useRef<HTMLInputElement | null>(null);

  const [arrastrando, setArrastrando] = useState(false);
  const [vistaPreviaUrl, setVistaPreviaUrl] = useState<string | null>(null);
  const [nombreImagen, setNombreImagen] = useState<string>('');
  const [demoActual, setDemoActual] = useState<ImagenDemoOCR | null>(null);

  const [procesandoOcr, setProcesandoOcr] = useState(false);
  const [progresoOcr, setProgresoOcr] = useState(0);
  const [mensajeOcr, setMensajeOcr] = useState('');

  const [lecturasEditables, setLecturasEditables] = useState<string[]>([]);
  const [ejecutandoLstm, setEjecutandoLstm] = useState(false);
  const [resultadoLstm, setResultadoLstm] = useState<ResultadoInferenciaLSTM | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const procesarArchivoImagen = async (archivo: File | Blob, nombre: string, previewUrl?: string) => {
    setErrorMsg(null);
    setResultadoLstm(null);
    setProcesandoOcr(true);
    setProgresoOcr(5);
    setMensajeOcr('Preparando lectura óptica en español...');

    const urlMostrar = previewUrl ?? URL.createObjectURL(archivo);
    setVistaPreviaUrl(urlMostrar);
    setNombreImagen(nombre);

    try {
      const resultado = await procesarImagenConOCR(archivo, (pct, msg) => {
        setProgresoOcr(pct);
        setMensajeOcr(msg);
      });

      if (resultado.lecturas.length === 0) {
        setLecturasEditables([]);
        setErrorMsg(
          'No se detectaron lecturas numéricas válidas en la imagen. Puede ingresar o ajustar los valores manualmente.'
        );
      } else {
        setLecturasEditables(resultado.lecturas.map((n) => String(n)));
      }
    } catch (err) {
      const detalle = err instanceof Error ? err.message : 'Error inesperado durante el OCR.';
      setErrorMsg(`Error al escanear la imagen: ${detalle}`);
    } finally {
      setProcesandoOcr(false);
    }
  };

  const manejarSeleccionArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDemoActual(null);
    void procesarArchivoImagen(file, file.name);
    e.target.value = '';
  };

  const manejarDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setArrastrando(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setDemoActual(null);
    void procesarArchivoImagen(file, file.name);
  };

  const cargarEscenarioDemo = async (escenario: EscenarioDemoOCR) => {
    try {
      setErrorMsg(null);
      const demo = await generarImagenDemoTabla(escenario);
      setDemoActual(demo);
      await procesarArchivoImagen(demo.blob, demo.nombreArchivo, demo.dataUrl);
    } catch (err) {
      const detalle = err instanceof Error ? err.message : 'No se pudo generar la demo.';
      setErrorMsg(detalle);
    }
  };

  const descargarImagenDemoActual = () => {
    if (!demoActual) return;
    const enlace = document.createElement('a');
    enlace.href = demoActual.dataUrl;
    enlace.download = demoActual.nombreArchivo;
    enlace.click();
  };

  const actualizarLectura = (idx: number, valor: string) => {
    setLecturasEditables((prev) => prev.map((item, i) => (i === idx ? valor : item)));
  };

  const agregarLectura = () => {
    setLecturasEditables((prev) => [...prev, '150']);
  };

  const eliminarLectura = (idx: number) => {
    setLecturasEditables((prev) => prev.filter((_, i) => i !== idx));
  };

  const confirmarYAuditarConLSTM = async () => {
    setErrorMsg(null);
    setEjecutandoLstm(true);

    try {
      const valoresNumericos = lecturasEditables
        .map((v) => Number.parseFloat(v.trim().replace(',', '.')))
        .filter((n) => Number.isFinite(n) && n >= 0);

      if (valoresNumericos.length < 4) {
        throw new Error(
          'Ingrese al menos 4 lecturas válidas (3 meses históricos y el período actual a auditar).'
        );
      }

      const resultado = await evaluarSerieConLSTM(valoresNumericos, config);
      setResultadoLstm(resultado);
    } catch (err) {
      const detalle = err instanceof Error ? err.message : 'Error al ejecutar inferencia LSTM.';
      setResultadoLstm(null);
      setErrorMsg(detalle);
    } finally {
      setEjecutandoLstm(false);
    }
  };

  const datosMiniGrafica = resultadoLstm
    ? [
        ...resultadoLstm.historialUsado.map((val, idx) => ({
          etiqueta: `M-${resultadoLstm.historialUsado.length - idx}`,
          consumo: val,
          esActual: false,
        })),
        {
          etiqueta: 'Actual',
          consumo: resultadoLstm.actual,
          esActual: true,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Barra de botones de demostración rápida con HTML5 Canvas */}
      <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-blue-950">
              <Sparkles className="h-4 w-4 text-blue-600" />
              Demostración rápida con tablas generadas en memoria (Dic 2025 – Nov 2026)
            </div>
            <p className="mt-0.5 text-xs text-blue-800">
              Genera una captura limpia de 2 columnas (<code className="font-mono">Periodo | Consumo kWh</code>),
              la escanea en vivo con Tesseract.js en español y prepara las lecturas para auditar.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={procesandoOcr}
              onClick={() => void cargarEscenarioDemo('normal')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 shadow-xs transition hover:bg-emerald-50 disabled:opacity-50"
            >
              1) Demo Normal (157 kWh)
            </button>
            <button
              type="button"
              disabled={procesandoOcr}
              onClick={() => void cargarEscenarioDemo('pico')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-800 shadow-xs transition hover:bg-red-50 disabled:opacity-50"
            >
              2) Demo Pico Atípico (340 kWh)
            </button>
            <button
              type="button"
              disabled={procesandoOcr}
              onClick={() => void cargarEscenarioDemo('caida')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 shadow-xs transition hover:bg-amber-50 disabled:opacity-50"
            >
              3) Demo Caída Abrupta (15 kWh)
            </button>
          </div>
        </div>
      </div>

      {/* Zona Drag & Drop + Vista Previa */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={manejarDrop}
            onClick={() => inputArchivoRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
              arrastrando
                ? 'border-blue-600 bg-blue-50'
                : 'border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-slate-100/70'
            }`}
          >
            <input
              ref={inputArchivoRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              onChange={manejarSeleccionArchivo}
              className="hidden"
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-700">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Arrastre aquí una captura o foto de tabla (.png / .jpg)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Recortes de facturas de energía, tablas de Excel o capturas de Google Docs con historial
              de kWh
            </p>
            <span className="mt-3 inline-block rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-xs ring-1 ring-slate-200">
              Seleccionar imagen del equipo
            </span>
          </div>

          {/* Barra de progreso real de Tesseract.js */}
          {procesandoOcr && (
            <div className="rounded-xl border border-blue-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                <span className="flex items-center gap-2">
                  <ScanLine className="h-4 w-4 animate-pulse text-blue-600" />
                  {mensajeOcr}
                </span>
                <span>{progresoOcr}%</span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progresoOcr}%` }}
                />
              </div>
            </div>
          )}

          {/* Vista previa de la imagen escaneada */}
          {vistaPreviaUrl && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-2 truncate text-xs font-semibold text-slate-700">
                  <ImageIcon className="h-4 w-4 shrink-0 text-slate-500" />
                  <span className="truncate">{nombreImagen}</span>
                </div>
                {demoActual && (
                  <button
                    type="button"
                    onClick={descargarImagenDemoActual}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Descargar PNG
                  </button>
                )}
              </div>
              <div className="flex max-h-80 justify-center overflow-auto bg-slate-100/60 p-3">
                <img
                  src={vistaPreviaUrl}
                  alt="Vista previa de tabla escaneada"
                  className="max-h-72 rounded-lg border border-slate-200 object-contain shadow-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Panel derecho: Cajas editables y resultado LSTM */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Lecturas Extraídas en Orden Cronológico (kWh)
                </h3>
                <p className="text-xs text-slate-500">
                  Se descartan automáticamente encabezados y años (2000–2099), tomando el último
                  número de cada fila. Verifique o edite los valores antes de confirmar.
                </p>
              </div>
              <button
                type="button"
                onClick={agregarLectura}
                className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir período
              </button>
            </div>

            {lecturasEditables.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Suba una imagen o elija uno de los 3 escenarios de demostración superior para extraer
                automáticamente los consumos en kWh.
              </div>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                  {lecturasEditables.map((valor, idx) => {
                    const esUltimo = idx === lecturasEditables.length - 1;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border p-2.5 ${
                          esUltimo
                            ? 'border-blue-400 bg-blue-50/70 ring-1 ring-blue-200'
                            : 'border-slate-200 bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className={esUltimo ? 'text-blue-800' : 'text-slate-500'}>
                            {esUltimo ? 'Actual (Auditar)' : `Período ${idx + 1}`}
                          </span>
                          {lecturasEditables.length > 4 && (
                            <button
                              type="button"
                              onClick={() => eliminarLectura(idx)}
                              title="Eliminar lectura"
                              className="text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={valor}
                            onChange={(e) => actualizarLectura(idx, e.target.value)}
                            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                          <span className="text-[11px] font-medium text-slate-500">kWh</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    Total de lecturas: <strong>{lecturasEditables.length}</strong> (
                    {Math.max(0, lecturasEditables.length - 1)} históricas + 1 actual)
                  </span>

                  <button
                    type="button"
                    disabled={ejecutandoLstm || procesandoOcr}
                    onClick={() => void confirmarYAuditarConLSTM()}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {ejecutandoLstm ? 'Ejecutando modelo LSTM...' : 'Confirmar y Auditar con LSTM'}
                  </button>
                </div>
              </>
            )}

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Resultado de la auditoría LSTM con semáforo y mini gráfica */}
          {resultadoLstm && (
            <div
              className={`rounded-2xl border p-5 shadow-sm ${
                resultadoLstm.esAnomalia
                  ? 'border-red-200 bg-red-50/40'
                  : 'border-emerald-200 bg-emerald-50/40'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  {resultadoLstm.esAnomalia ? (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-sm">
                      <AlertOctagon className="h-6 w-6" />
                    </div>
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                  )}
                  <div>
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                        resultadoLstm.esAnomalia
                          ? 'bg-red-100 text-red-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {resultadoLstm.esAnomalia ? 'Semáforo Rojo · Alerta Temprana' : 'Semáforo Verde · Validado'}
                    </span>
                    <h4 className="mt-0.5 text-base font-bold text-slate-900">
                      {resultadoLstm.tipoAnomalia}
                    </h4>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-xs font-medium text-slate-500">Consumo Esperado (LSTM)</p>
                  <p className="mt-1 text-xl font-bold text-emerald-700">
                    {resultadoLstm.esperado.toFixed(1)} kWh
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-xs font-medium text-slate-500">Consumo Real Facturado</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {resultadoLstm.actual.toFixed(1)} kWh
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-xs font-medium text-slate-500">% de Desviación</p>
                  <p
                    className={`mt-1 text-xl font-bold ${
                      resultadoLstm.esAnomalia ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {(resultadoLstm.desviacionPct * 100).toFixed(2)}%{' '}
                    <span className="text-xs font-normal text-slate-500">
                      (Umbral {(resultadoLstm.umbralPct * 100).toFixed(0)}%)
                    </span>
                  </p>
                </div>
              </div>

              {/* Mini gráfica comparativa */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  Comparativa del Historial Mensual vs. Pronóstico LSTM ({resultadoLstm.esperado.toFixed(1)} kWh)
                </p>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={datosMiniGrafica}
                      margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="etiqueta" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} width={45} />
                      <Tooltip
                        formatter={(val: number) => [`${val.toFixed(1)} kWh`, 'Consumo']}
                      />
                      <ReferenceLine
                        y={resultadoLstm.esperado}
                        stroke="#059669"
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        label={{
                          value: `Esperado: ${resultadoLstm.esperado.toFixed(0)} kWh`,
                          position: 'insideTopLeft',
                          fill: '#047857',
                          fontSize: 11,
                        }}
                      />
                      <Bar dataKey="consumo" radius={[6, 6, 0, 0]}>
                        {datosMiniGrafica.map((entrada, index) => {
                          let colorBarra = '#94A3B8';
                          if (entrada.esActual) {
                            colorBarra = resultadoLstm.esAnomalia ? '#DC2626' : '#10B981';
                          }
                          return <Cell key={`cell-${index}`} fill={colorBarra} />;
                        })}
                      </Bar>
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
