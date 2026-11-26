# Pronóstico de Consumo Esperado y Alerta Temprana de Facturación Atípica — CEO (Cauca)

Aplicación web ejecutiva 100% estática diseñada para la **Compañía Energética de Occidente (CEO)** en el departamento del Cauca. Ejecuta directamente en el navegador una red neuronal **LSTM** (`lstm_ceo.onnx`) entrenada en Google Colab para pronosticar el consumo eléctrico esperado y detectar desviaciones atípicas antes de la emisión de la factura.

---

## Propósito Ejecutivo

En la operación comercial de distribución de energía eléctrica, los saltos inusuales de lectura generan reclamaciones de facturación (PQR), reprocesos administrativos y posibles pérdidas no técnicas. Esta herramienta permite:

1. **Monitorear la demanda eléctrica** comparando las lecturas reales frente al consumo esperado estimado por el modelo LSTM.
2. **Auditar capturas o recortes de facturas individuales (OCR)** extrayendo automáticamente el historial de consumo en kWh en español con `tesseract.js` y validando el último período facturado.
3. **Ejecutar auditoría masiva por lotes (Excel / CSV)** evaluando múltiples cuentas de municipios del Cauca y generando un reporte descargable con semáforo de priorización operativa.

Toda la inferencia ocurre localmente en el navegador del analista mediante WebAssembly (`onnxruntime-web`), garantizando privacidad de la información comercial sin requerir servidores externos.

---

## Estructura del Repositorio

```text
.
├── .github/workflows/deploy.yml   # Flujo de integración y despliegue automático en GitHub Pages
├── colab/
│   └── README.md                  # Carpeta destinada al cuaderno .ipynb de entrenamiento en Google Colab
├── public/model/
│   ├── README.txt                 # Instrucciones para copiar los artefactos entrenados
│   ├── lstm_ceo.onnx              # Modelo LSTM exportado desde Google Colab (se copia manualmente)
│   ├── model_config.json          # Métricas y umbrales del modelo LSTM
│   └── sample_series.json         # Serie horaria de validación para monitoreo visual
├── src/
│   ├── components/
│   │   ├── Header.tsx             # Encabezado institucional e indicador de estado del modelo
│   │   ├── KpiCards.tsx           # Tarjetas ejecutivas (MAE, RMSE, Umbral y Alertas)
│   │   ├── MonitoringChart.tsx    # Serie interactiva con detección visual de anomalías
│   │   ├── OcrAuditTab.tsx        # Escaneo OCR de tablas de 2 columnas + simuladores Canvas
│   │   └── ExcelAuditTab.tsx      # Crítica masiva por lotes (.xlsx / .csv) y reporte ejecutivo
│   ├── services/
│   │   ├── lstmService.ts         # Inferencia ONNX en navegador con normalización relativa (ventana de 24)
│   │   ├── ocrService.ts          # Extracción OCR en español y generador de capturas de prueba
│   │   └── excelService.ts        # Lectura de plantillas y exportación de reportes Excel
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Instalación de los Artefactos Entrenados en Google Colab

Una vez finalizado el entrenamiento en Google Colab:

1. Copie manualmente en `public/model/` los tres archivos exportados:
   - `lstm_ceo.onnx` (entrada `float32` `"input"` de forma `[1, 24, 1]` y salida `float32` `"output"` de forma `[1, 1]`).
   - `model_config.json`
   - `sample_series.json`
2. Copie el cuaderno `.ipynb` utilizado durante el entrenamiento dentro de la carpeta `colab/`.

> Si `lstm_ceo.onnx` aún no se encuentra en `public/model/`, la aplicación mostrará un aviso preventivo amarillo manteniendo disponible toda la visualización del tablero.

---

## Ejecución Local

Requisitos previos: **Node.js 20+**.

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar entorno de desarrollo
npm run dev

# 3. Generar compilación estática de producción
npm run build
```

---

## Despliegue Automático en GitHub Pages

El proyecto está configurado con `base: '/predicion-consumo-esperado/'` en `vite.config.ts` y cuenta con el flujo `.github/workflows/deploy.yml`:

1. En su repositorio de GitHub llamado **`predicion-consumo-esperado`**, diríjase a **Settings → Pages**.
2. En **Build and deployment → Source**, seleccione **GitHub Actions**.
3. Al hacer `git push` sobre la rama `main` (incluyendo `public/model/lstm_ceo.onnx` y `package-lock.json`), GitHub Actions compilará y publicará automáticamente el portal web.
