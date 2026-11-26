import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { AlertCircle, TrendingUp } from 'lucide-react';
import { ModelConfig, SamplePoint } from '../services/lstmService';

interface MonitoringChartProps {
  series: SamplePoint[];
  config: ModelConfig;
}

interface CustomDotProps {
  cx?: number;
  cy?: number;
  payload?: SamplePoint;
}

const AnomalyDot: React.FC<CustomDotProps> = ({ cx, cy, payload }) => {
  if (!payload?.is_anomaly || cx === undefined || cy === undefined) {
    return null;
  }
  return (
    <g>
      <circle cx={cx} cy={cy} r={8} fill="#EF4444" fillOpacity={0.25} />
      <circle cx={cx} cy={cy} r={4.5} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.5} />
    </g>
  );
};

export const MonitoringChart: React.FC<MonitoringChartProps> = ({ series, config }) => {
  const anomalias = series.filter((p) => p.is_anomaly);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Monitoreo de Demanda Eléctrica: Consumo Real vs. Esperado (LSTM)
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Seguimiento horario de la serie de validación ({series.length} registros). Los puntos en
            rojo destacan desviaciones superiores al umbral del{' '}
            {(config.anomaly_pct_threshold * 100).toFixed(0)}%.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            Consumo Real
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Pronóstico LSTM
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-red-700 ring-1 ring-red-200">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            Anomalía ({anomalias.length})
          </span>
        </div>
      </div>

      {series.length === 0 ? (
        <div className="mt-6 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
          No se encontraron datos en public/model/sample_series.json
        </div>
      ) : (
        <>
          <div className="mt-6 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="timestamp"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(val: string) => {
                    const partes = String(val).split(' ');
                    return partes.length > 1 ? `${partes[0].slice(5)} ${partes[1]}` : String(val);
                  }}
                  minTickGap={36}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  domain={['auto', 'auto']}
                  tickFormatter={(val: number) => `${val.toLocaleString('es-CO')}`}
                  width={65}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const punto = payload[0].payload as SamplePoint;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-lg">
                        <p className="font-bold text-slate-900">{punto.timestamp}</p>
                        <div className="mt-2 space-y-1">
                          <p className="flex justify-between gap-4 text-slate-700">
                            <span>Consumo Real:</span>
                            <span className="font-semibold text-blue-700">
                              {punto.actual.toLocaleString('es-CO', { maximumFractionDigits: 2 })} MW
                            </span>
                          </p>
                          <p className="flex justify-between gap-4 text-slate-700">
                            <span>Esperado (LSTM):</span>
                            <span className="font-semibold text-emerald-700">
                              {punto.predicted.toLocaleString('es-CO', { maximumFractionDigits: 2 })} MW
                            </span>
                          </p>
                          <p className="flex justify-between gap-4 text-slate-700">
                            <span>Desviación:</span>
                            <span
                              className={`font-bold ${
                                punto.is_anomaly ? 'text-red-600' : 'text-slate-800'
                              }`}
                            >
                              {(punto.deviation_pct * 100).toFixed(2)}%
                            </span>
                          </p>
                        </div>
                        {punto.is_anomaly && (
                          <div className="mt-2 rounded-md bg-red-50 px-2 py-1 font-semibold text-red-700 ring-1 ring-red-200">
                            Alerta temprana: Consumo atípico detectado
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  formatter={(value: string) =>
                    value === 'actual' ? 'Consumo Real (MW)' : 'Consumo Esperado LSTM (MW)'
                  }
                />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  stroke="#059669"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  stroke="#2563EB"
                  strokeWidth={2.2}
                  dot={<AnomalyDot />}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {anomalias.length > 0 && (
            <div className="mt-4 rounded-xl border border-red-100 bg-red-50/60 p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-800">
                <AlertCircle className="h-4 w-4 text-red-600" />
                Eventos atípicos identificados en la serie de muestra
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {anomalias.slice(0, 8).map((ev) => (
                  <span
                    key={ev.timestamp}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-xs ring-1 ring-red-200"
                  >
                    <span className="h-2 w-2 rounded-full bg-red-600" />
                    <strong>{ev.timestamp}:</strong> Real{' '}
                    {ev.actual.toLocaleString('es-CO', { maximumFractionDigits: 0 })} MW vs. Esperado{' '}
                    {ev.predicted.toLocaleString('es-CO', { maximumFractionDigits: 0 })} MW (
                    <span className="font-bold text-red-700">
                      {(ev.deviation_pct * 100).toFixed(1)}%
                    </span>
                    )
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
