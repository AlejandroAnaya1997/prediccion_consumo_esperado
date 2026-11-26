ARTEFACTOS DEL MODELO LSTM (COMPAÑÍA ENERGÉTICA DE OCCIDENTE - CEO)
===================================================================

Pegue manualmente en esta carpeta (public/model/) los tres archivos generados y descargados desde Google Colab:

1. lstm_ceo.onnx       -> Modelo LSTM exportado en formato ONNX (entrada float32 "input" [1, 24, 1], salida float32 "output" [1, 1]).
2. model_config.json   -> Parámetros de configuración, umbral de alerta y métricas de evaluación del modelo LSTM.
3. sample_series.json  -> Serie temporal de muestra con lecturas reales, pronóstico LSTM, porcentaje de desviación e indicador de anomalía.

Nota: Los archivos model_config.json y sample_series.json incluidos inicialmente son marcadores de posición temporales para permitir la visualización inmediata del tablero antes de sobrescribirlos con los artefactos definitivos.
