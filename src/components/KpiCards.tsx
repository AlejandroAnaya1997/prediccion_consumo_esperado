import React from 'react';
import { Activity, Gauge, SlidersHorizontal, BellRing } from 'lucide-react';
import { ModelConfig, SamplePoint } from '../services/lstmService';

interface KpiCardsProps {
  config: ModelConfig;
  series: SamplePoint[];
}

export const KpiCards: React.FC<KpiCardsProps> = ({ config, series }) => {
  const totalAlertasMuestra = series.filter((punto) => punto.is_anomaly).length;

  const tarjetas = [
    {
      titulo: 'Error Absoluto Medio (MAE)',
      valorPrincipal: `${(config.mae_pct * 100).toFixed(2)}%`,
      subtitulo: `Equivalente a ${config.mae_mw.toFixed(1)} MW en validación`,
      detalle: `Mejor época: ${config.best_epoch} de ${config.epochs}`,
      icono: Activity,
      colorIcono: 'bg-blue-50 text-blue-700 ring-blue-200',
    },
    {
      titulo: 'Error Cuadrático Medio (RMSE)',
      valorPrincipal: `${(config.rmse_pct * 100).toFixed(2)}%`,
      subtitulo: `Equivalente a ${config.rmse_mw.toFixed(1)} MW en validación`,
      detalle: `Conjunto base: ${config.dataset}`,
      icono: Gauge,
      colorIcono: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    },
    {
      titulo: 'Umbral Operativo de Alerta',
      valorPrincipal: `±${(config.anomaly_pct_threshold * 100).toFixed(0)}%`,
      subtitulo: 'Desviación máxima frente al pronóstico LSTM',
      detalle: `Referencia P99 estadístico: ${(config.statistical_p99_pct * 100).toFixed(1)}%`,
      icono: SlidersHorizontal,
      colorIcono: 'bg-amber-50 text-amber-700 ring-amber-200',
    },
    {
      titulo: 'Alertas en Semana de Muestra',
      valorPrincipal: `${totalAlertasMuestra}`,
      subtitulo:
        series.length > 0
          ? `Anomalías detectadas en ${series.length} registros evaluados`
          : 'Sin registros cargados en sample_series.json',
      detalle:
        totalAlertasMuestra > 0
          ? 'Requieren revisión preventiva de facturación'
          : 'Operación sin desviaciones críticas',
      icono: BellRing,
      colorIcono:
        totalAlertasMuestra > 0
          ? 'bg-red-50 text-red-700 ring-red-200'
          : 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    },
  ];

  return (
    <section aria-label="Indicadores clave del modelo LSTM" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tarjetas.map((item) => {
        const Icon = item.icono;
        return (
          <div
            key={item.titulo}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {item.titulo}
              </p>
              <div className={`rounded-xl p-2.5 ring-1 ${item.colorIcono}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-3">
              <p className="text-3xl font-bold tracking-tight text-slate-900">
                {item.valorPrincipal}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-700">{item.subtitulo}</p>
            </div>

            <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
              {item.detalle}
            </p>
          </div>
        );
      })}
    </section>
  );
};
