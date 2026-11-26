import React, { useState, useRef } from 'react';
import {
  FileSpreadsheet,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  FileDown,
  Users,
} from 'lucide-react';
import {
  descargarPlantillaPruebaExcel,
  descargarReporteAlertasExcel,
  ejecutarAuditoriaMasivaLSTM,
  leerArchivoClientesExcel,
  ResumenAuditoriaMasiva,
} from '../services/excelService';
import { ModelConfig } from '../services/lstmService';

interface ExcelAuditTabProps {
  config: ModelConfig;
}

export const ExcelAuditTab: React.FC<ExcelAuditTabProps> = ({ config }) => {
  const inputExcelRef = useRef<HTMLInputElement | null>(null);

  const [arrastrando, setArrastrando] = useState(false);
  const [nombreArchivo, setNombreArchivo] = useState<string>('');
  const [procesandoLote, setProcesandoLote] = useState(false);
  const [resumen, setResumen] = useState<ResumenAuditoriaMasiva | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const procesarArchivoMasivo = async (archivo: File) => {
    setErrorMsg(null);
    setResumen(null);
    setNombreArchivo(archivo.name);
    setProcesandoLote(true);

    try {
      const clientes = await leerArchivoClientesExcel(archivo);
      const resultadoMasivo = await ejecutarAuditoriaMasivaLSTM(clientes, config);
      setResumen(resultadoMasivo);
    } catch (err) {
      const detalle =
        err instanceof Error ? err.message : 'Error inesperado al auditar el archivo.';
      setErrorMsg(detalle);
    } finally {
      setProcesandoLote(false);
    }
  };

  const manejarCambioArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void procesarArchivoMasivo(file);
    e.target.value = '';
  };

  const manejarDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setArrastrando(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void procesarArchivoMasivo(file);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado de plantilla de prueba para municipios del Cauca */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Formato de Crítica de Facturación por Lotes (Cauca)
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Incluye 5 suscriptores simulados en Popayán, Timbío, Santander de Quilichao, Puerto
            Tejada y Piendamó combinando consumos normales, un pico atípico y una caída abrupta.
          </p>
        </div>

        <button
          type="button"
          onClick={descargarPlantillaPruebaExcel}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-blue-300 bg-white px-4 py-2.5 text-xs font-semibold text-blue-800 shadow-xs transition hover:bg-blue-50"
        >
          <Download className="h-4 w-4" />
          Descargar plantilla Excel de prueba (.xlsx)
        </button>
      </div>

      {/* Zona Drag & Drop para Excel o CSV */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={manejarDrop}
        onClick={() => inputExcelRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
          arrastrando
            ? 'border-blue-600 bg-blue-50'
            : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50'
        }`}
      >
        <input
          ref={inputExcelRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={manejarCambioArchivo}
          className="hidden"
        />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-900">
          Arrastre su archivo consolidado (.xlsx, .xls o .csv) o haga clic para cargar
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Cada fila representa un suscriptor con su código NIC/Cuenta, Municipio y al menos 4
          lecturas cronológicas en kWh.
        </p>
        {nombreArchivo && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Archivo seleccionado: {nombreArchivo}
          </p>
        )}
      </div>

      {procesandoLote && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-center text-sm font-semibold text-blue-900">
          Ejecutando inferencia LSTM por lotes en el navegador...
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-950">
          {errorMsg}
        </div>
      )}

      {/* Resultados de auditoría masiva */}
      {resumen && (
        <div className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Total Auditados</p>
                  <p className="text-2xl font-bold text-slate-900">{resumen.totalClientes}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
                <div className="rounded-lg bg-emerald-100 p-2.5 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-emerald-800">Consumos Normales</p>
                  <p className="text-2xl font-bold text-emerald-900">{resumen.clientesNormales}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50/50 p-4 shadow-xs">
                <div className="rounded-lg bg-red-100 p-2.5 text-red-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-red-800">Alertas Detectadas</p>
                  <p className="text-2xl font-bold text-red-900">{resumen.clientesConAlerta}</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => descargarReporteAlertasExcel(resumen)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
            >
              <FileDown className="h-4 w-4" />
              Descargar reporte de alertas (.xlsx)
            </button>
          </div>

          {/* Tabla ejecutiva con semáforo */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3.5">NIC / Cuenta</th>
                    <th className="px-4 py-3.5">Suscriptor</th>
                    <th className="px-4 py-3.5">Municipio</th>
                    <th className="px-4 py-3.5 text-right">Esperado LSTM</th>
                    <th className="px-4 py-3.5 text-right">Real Facturado</th>
                    <th className="px-4 py-3.5 text-right">% Desviación</th>
                    <th className="px-4 py-3.5">Semáforo y Diagnóstico</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resumen.resultados.map((fila) => {
                    const r = fila.resultadoLSTM;
                    return (
                      <tr
                        key={fila.idCliente}
                        className={r.esAnomalia ? 'bg-red-50/40 hover:bg-red-50/70' : 'hover:bg-slate-50'}
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                          {fila.idCliente}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {fila.nombreCliente}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {fila.municipio}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-emerald-700">
                          {r.esperado.toFixed(1)} kWh
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                          {r.actual.toFixed(1)} kWh
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-bold ${
                            r.esAnomalia ? 'text-red-600' : 'text-slate-700'
                          }`}
                        >
                          {(r.desviacionPct * 100).toFixed(2)}%
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              r.esAnomalia
                                ? 'bg-red-100 text-red-800 ring-1 ring-red-200'
                                : 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200'
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                r.esAnomalia ? 'bg-red-600' : 'bg-emerald-600'
                              }`}
                            />
                            {r.tipoAnomalia}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
