import React from 'react';
import { Zap, CheckCircle2, AlertTriangle, RefreshCw, ShieldCheck } from 'lucide-react';
import { EstadoModelo, ModelConfig } from '../services/lstmService';

interface HeaderProps {
  estadoModelo: EstadoModelo;
  mensajeModelo?: string;
  config: ModelConfig;
  onReintentarCarga: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  estadoModelo,
  mensajeModelo,
  config,
  onReintentarCarga,
}) => {
  const modeloActivo = estadoModelo === 'listo';

  return (
    <header className="space-y-4">
      {/* Banner informativo amarillo si aún no se ha copiado lstm_ceo.onnx */}
      {(estadoModelo === 'faltante' || estadoModelo === 'error') && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-950 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold text-amber-900">
                {mensajeModelo || 'Falta pegar lstm_ceo.onnx en public/model/'}
              </p>
              <p className="mt-0.5 text-sm text-amber-800">
                El tablero ejecutivo, las métricas y la serie de muestra están activos. Para habilitar
                la inferencia LSTM en vivo en el Centro de Auditoría, copie{' '}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs font-semibold">
                  lstm_ceo.onnx
                </code>{' '}
                dentro de{' '}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs font-semibold">
                  public/model/
                </code>{' '}
                y presione reintentar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onReintentarCarga}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 sm:self-center"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reintentar carga
          </button>
        </div>
      )}

      {/* Encabezado ejecutivo institucional */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white shadow-lg">
        <div className="px-6 py-7 sm:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold tracking-wide text-blue-200 ring-1 ring-blue-400/30">
                <Zap className="h-3.5 w-3.5 text-amber-400" />
                COMPAÑÍA ENERGÉTICA DE OCCIDENTE (CEO) · OPERACIÓN CAUCA
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Pronóstico de Consumo Esperado y Alerta Temprana de Facturación Atípica
              </h1>

              <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                <strong className="font-semibold text-white">Contexto operativo:</strong> La variación
                abrupta en lecturas comerciales y residenciales en el Cauca genera reclamos por
                facturación (PQR), reprocesos de crítica de lectura y pérdidas no técnicas.{' '}
                <strong className="font-semibold text-white">Solución implementada:</strong> Un modelo
                secuencial <strong className="text-blue-300">LSTM</strong> entrenado y ejecutado 100%
                en el navegador estima la demanda esperada a partir del historial del suscriptor y
                activa alertas preventivas antes de emitir el cobro.
              </p>
            </div>

            {/* Tarjeta de estado del motor LSTM en el navegador */}
            <div className="flex flex-col gap-2.5 rounded-xl bg-white/10 p-4 backdrop-blur-sm ring-1 ring-white/15 lg:min-w-[270px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-300">
                  Motor LSTM en Navegador
                </span>
                {estadoModelo === 'cargando' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-400/20 px-2.5 py-1 text-xs font-semibold text-blue-200">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Cargando...
                  </span>
                ) : modeloActivo ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/40">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    Activo (ONNX Web)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/40">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    Pendiente .onnx
                  </span>
                )}
              </div>

              <div className="border-t border-white/10 pt-2.5 text-xs text-slate-300 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Versión del modelo:</span>
                  <span className="font-mono font-semibold text-white">{config.model_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Ventana temporal:</span>
                  <span className="font-semibold text-white">{config.window_size} períodos</span>
                </div>
                <div className="flex items-center gap-1.5 pt-1 text-[11px] text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Procesamiento local sin envío a servidores</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
