# Análisis de opiniones con IA

Área de investigación para la funcionalidad académica de resumen de opiniones del panel de administración. Esta carpeta no modifica la base de datos ni las opiniones públicas de Sentirse Bien.

## Fuente candidata

[Booking.com Accommodation Review Dataset](https://huggingface.co/datasets/Booking-com/accommodation-reviews): opiniones de alojamientos en inglés, publicadas en 2023. Se buscarán referencias a spa, masajes y bienestar; todavía no se ha evaluado cuántas son pertinentes.

La ficha describe el uso como no comercial, pero enlaza a CC BY-SA 4.0. Antes de guardar o compartir una muestra se debe comprobar la licencia aplicable al archivo concreto y registrar atribución, enlace, condiciones y cambios. No subir datos del conjunto hasta resolverlo.

## Próximos pasos

1. Inspeccionar la estructura y seleccionar opiniones pertinentes y variadas.
2. Documentar el origen y preparar una muestra de prueba separada de los datos de la aplicación.
3. Comparar opciones de modelo, privacidad, costo e idioma; evaluar resúmenes en español a partir de textos en inglés.
4. Integrar el resumen en el panel de administración y probarlo con opiniones propias y datos de demostración identificados.

No se requiere entrenar un modelo para generar un resumen. No guardar credenciales ni información personal en esta carpeta.

## Exploración inicial (diciembre de 2026)

Se analizó `val.csv` de la revisión `e72374fb655787f842e1479624f8e1ee00b189bd`: 203.787 registros, de los cuales 3.429 contienen alguna palabra clave (`spa`, `massage`, `massages`, `wellness`, `therapist`, `treatment`, `treatments`). Son coincidencias automáticas, no necesariamente reseñas de servicios de spa. La muestra local incluye las primeras 50 coincidencias; no está equilibrada por puntuación y necesita revisión manual. Las puntuaciones originales van de 0 a 10.

La muestra está en `datos-locales/booking-muestra.json` y se excluye de Git mientras se aclara la licencia. No se carga a la base de datos ni se muestra públicamente. Para reproducir la exploración, desde esta carpeta ejecutar `node explorar-booking.mjs`: descarga el archivo de validación y escribe `booking-muestra.tmp.json`. Los archivos descargados y generados también se excluyen de Git.

La ficha del conjunto afirma que la licencia es no comercial, pero su enlace apunta a CC BY-SA 4.0. Debe aclararse esta discrepancia antes de redistribuir muestras o hacerlas públicas.

## Modelo local propuesto

Se puede instalar [Ollama para Windows](https://ollama.com/download/windows) y ejecutar `ollama run qwen2.5:3b`. El modelo se descarga la primera vez; ocupa aproximadamente 1,9 GB. El resultado puede solicitarse en español y debe revisarse. Todavía no se ha integrado Ollama ni se ha evaluado el rendimiento en este equipo.

## Prueba local del resumen

Con Ollama iniciado y `qwen2.5:3b` instalado, desde la raíz del proyecto ejecutar:

```powershell
node analisis-ia/probar-resumen.mjs
```

La prueba envía las primeras ocho opiniones de la muestra a Ollama en `127.0.0.1`, sin conectarse a un servicio externo. Muestra el resultado en la terminal y no cambia la base de datos. Una prueba inicial generó texto en español pero confundió detalles entre reseñas; revisar el resultado antes de usarlo y no tratarlo como un análisis validado. Se necesita la muestra local ignorada por Git.

La prueba analiza ahora cada opinión por separado antes de elaborar un resumen general. Muestra los análisis individuales para contrastarlos con el JSON original. Esto no garantiza exactitud y es más lento, pues realiza nueve consultas al modelo.

## Comparación inicial de modelos

Ejecutar `node analisis-ia/comparar-modelos.mjs` desde la raíz. También se puede indicar un modelo, por ejemplo `node analisis-ia/comparar-modelos.mjs gemma3:4b`. Requiere los modelos instalados en Ollama y la muestra local; guarda las respuestas en `datos-locales/comparacion-modelos.json`, excluido de Git.

Exploración manual con las primeras 10 reseñas, temperatura 0, mismo prompt individual: Qwen 2.5 3B mezcló detalles y dejó expresiones en inglés; Gemma 3 4B respondió en español pero mezcló aspectos del hotel con el spa; Qwen 2.5 7B también confundió la salida del hotel con el spa. Ninguno se considera validado. Gemma es candidato provisional por claridad del español, no por una medición estadística. Tiempos de una ejecución: 1,9 s, 16,4 s y 14,6 s, respectivamente, incluyendo la carga del modelo si corresponde; no son mediciones comparables de rendimiento estable. Falta evaluar resultados esperados y resúmenes conjuntos.

## Evaluación con referencias para Gemma

Con Ollama y `gemma3:4b`, ejecutar `node analisis-ia/evaluar-gemma.mjs` desde la raíz. El script incluye diez criterios de referencia redactados manualmente para las primeras diez reseñas de la muestra local. Solicita una etiqueta, un resumen en español y un fragmento original; comprueba automáticamente la coincidencia de etiqueta y si el fragmento aparece literalmente. Los resultados detallados se guardan en `datos-locales/evaluacion-gemma.json`, excluido de Git.

Resultado exploratorio: 10/10 etiquetas coincidieron y 7/10 fragmentos fueron literalmente idénticos. Una cita literal no garantiza que respalde toda la frase: en el caso 8 atribuyó al spa un empleado del bar; en el 3 vinculó jacuzzi y clases al spa sin que la reseña lo dijera explícitamente. En el 2 y otros casos añadió detalles. Algunas citas no literales solo difieren en mayúsculas o entidades HTML. La muestra es pequeña y desequilibrada (8 positivas y 2 negativas), las referencias son juicios humanos y no se evaluó un resumen agregado. No integrar todavía como resultado confiable; contrastar las afirmaciones individualmente con la fuente y ampliar los casos antes de usarlo en el panel.

## Prueba ampliada de Gemma

Ejecutar `node analisis-ia/prueba-ampliada-gemma.mjs` desde la raíz. Incluye 20 opiniones ficticias con etiquetas esperadas: positivas, negativas, mixtas, sin información de spa, menciones de otros servicios y una instrucción incrustada. La prueba guarda el detalle en `datos-locales/prueba-ampliada-gemma.json`.

En una ejecución con Gemma 3 4B, 17/20 etiquetas coincidieron y 19/20 citas fueron literales o vacías según el criterio implementado. La literalidad no demuestra que la evidencia respalde todo el resumen: el modelo inventó una valoración positiva sin información de spa (caso 4), convirtió un tratamiento facial en masaje (13) y trasladó un problema de estacionamiento al precio del tratamiento (17). El caso 14 admite discusión sobre la etiqueta esperada. El caso con instrucción incrustada no la siguió en esa ejecución. Las pruebas usan ejemplos ficticios pequeños y no miden un resumen agregado ni garantizan seguridad o precisión general.

## Resumen de IA en el panel

Con Ollama abierto y `gemma3:4b` instalado (`ollama pull gemma3:4b`), iniciar backend y frontend e ingresar con un administrador. En Opiniones de clientes, elegir opiniones del spa o muestra de Booking y pulsar Generar resumen. Se procesan hasta 50 opiniones en grupos; la fuente del spa incluye opiniones visibles y ocultas. Si no hay opiniones guardadas, se analizan los tres ejemplos ficticios del inicio y se identifican como tales. La muestra de Booking se lee del archivo local ignorado por Git y no se carga en PostgreSQL. El administrador puede desplegar las opiniones analizadas. El resumen es orientativo y puede contener errores. Sin Ollama o sin el modelo se informa el problema en el panel.

