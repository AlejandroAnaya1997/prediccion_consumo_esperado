import React, { useEffect, useState, useCallback } from 'react';
import { ScanText, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import {
  cargarConfiguracionYSerie,
  cargarSesionLSTM,
  EstadoModelo,
  ModelConfig,
  SamplePoint,
} from './services/lstmService';
import { Header } from './components/Header';
import { KpiCards } from './components/KpiCards';
import { MonitoringChart } from './components/MonitoringChart';
import { OcrAuditTab } from './components/OcrAuditTab';
import { ExcelAuditTab } from './components/ExcelAuditTab';

const CONFIG_INICIAL: ModelConfig = {
  model_name: 'CEO-LSTM-v1',
  window_size: 24,
  anomaly_pct_threshold: 0.15,
  statistical_p99_pct: 0.05,
  mae_pct: 0.01,
  rmse_pct: 0.015,
  mae_mw: 150.0,
  rmse_mw: 210.0,
  epochs: 40,
  best_epoch: 35,
  dataset: 'AEP_hourly.csv',
  trained_at: '2026-11-26T00:00:00Z',
};

type PestanaAuditoria = 'ocr' | 'excel';

export const App: React.FC = () => {
  const [config, setConfig] = useState<ModelConfig>(CONFIG_INICIAL);
  const [series, setSeries] = useState<SamplePoint[]>([]);
  const [estadoModelo, setEstadoModelo] = useState<EstadoModelo>('cargando');
  const [mensajeModelo, setMensajeModelo] = useState<string | undefined>(undefined);
  const [pestanaActiva, setPestanaActiva] = useState<PestanaAuditoria>('ocr');

  const inicializarArtefactos = useCallback(async () => {
    setEstadoModelo('cargando');
    const [{ config: cfg, series: serieMuestra }, sesion] = await Promise.all([
      cargarConfiguracionYSerie(),
      cargarSesionLSTM(),
    ]);
    setConfig(cfg);
    setSeries(serieMuestra);
    setEstadoModelo(sesion.estado);
    setMensajeModelo(sesion.mensaje);
  }, []);

  useEffect(() => {
    void inicializarArtefactos();
  }, [inicializarArtefactos]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        {/* 1. Encabezado ejecutivo y banner de estado del modelo ONNX */}
        <Header
          estadoModelo={estadoModelo}
          mensajeModelo={mensajeModelo}
          config={config}
          onReintentarCarga={() => void inicializarArtefactos()}
        />

        {/* 2. Tarjetas ejecutivas KPI */}
        <KpiCards config={config} series={series} />

        {/* 3. Gráfica interactiva de monitoreo horario */}
        <MonitoringChart series={series} config={config} />

        {/* 4. Centro de Auditoría Automatizada */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50/80 px-6 pt-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-blue-700" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Centro de Auditoría Automatizada de Facturación
                  </h2>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Evalúe facturas individuales mediante reconocimiento óptico (OCR) o ejecute
                  crítica masiva de suscriptores del Cauca usando el modelo LSTM con normalización
                  relativa.
                </p>
              </div>
            </div>

            {/* Selector de pestañas */}
            <div className="mt-5 flex gap-2 border-b border-transparent">
              <button
                type="button"
                onClick={() => setPestanaActiva('ocr')}
                className={`inline-flex items-center gap-2 rounded-t-xl border-x border-t px-4 py-2.5 text-sm font-semibold transition ${
                  pestanaActiva === 'ocr'
                    ? 'border-slate-200 bg-white text-blue-700 shadow-2xs'
                    : 'border-transparent bg-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <ScanText className="h-4 w-4" />
                Escanear Foto o Captura (OCR)
              </button>

              <button
                type="button"
                onClick={() => setPestanaActiva('excel')}
                className={`inline-flex items-center gap-2 rounded-t-xl border-x border-t px-4 py-2.5 text-sm font-semibold transition ${
                  pestanaActiva === 'excel'
                    ? 'border-slate-200 bg-white text-blue-700 shadow-2xs'
                    : 'border-transparent bg-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Auditoría Masiva (Excel / CSV)
              </button>
            </div>
          </div>

          <div className="p-6">
            {pestanaActiva === 'ocr' ? (
              <OcrAuditTab config={config} />
            ) : (
              <ExcelAuditTab config={config} />
            )}
          </div>
        </section>

        {/* Pie de página ejecutivo */}
        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
          Compañía Energética de Occidente (CEO) · Sistema Estático de Pronóstico de Demanda y
          Crítica Preventiva de Facturación mediante Red Neuronal LSTM en Navegador
        </footer>
      </div>
    </div>
  );
};

export default App;
