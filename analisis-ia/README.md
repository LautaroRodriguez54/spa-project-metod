# Análisis de opiniones con IA

El panel de administración permite generar un resumen orientativo con el modelo local Gemma 3 4B, ejecutado mediante Ollama. No se entrena un modelo: la API envía las opiniones seleccionadas al servicio local y muestra el texto generado. La aplicación no carga los resultados en PostgreSQL ni publica el resumen en el inicio.

## Preparación y uso

1. Instalá [Ollama para Windows](https://ollama.com/download/windows), iniciá la aplicación y descargá el modelo con `ollama pull gemma3:4b`. La primera descarga requiere conexión y espacio en disco; después el análisis se ejecuta localmente.
2. Iniciá backend y frontend como se explica en el [README principal](../README.md), o utilizá el entorno aislado de pruebas.
3. Ingresá como administrador y, en **Opiniones de clientes**, consultá el resumen ficticio guardado o abrí **Generar un resumen en local con Gemma**, elegí la fuente y pulsá **Generar resumen**. El panel muestra la cantidad procesada y permite consultar los textos originales.

La fuente **Opiniones de Sentirse Bien** analiza hasta 50 opiniones guardadas, visibles y ocultas, empezando por las más recientes. Si no hay ninguna, analiza los tres ejemplos ficticios del inicio y lo indica en pantalla. La fuente **Muestra de Booking** usa hasta 50 reseñas locales en inglés, identificadas como datos externos; no son reseñas del spa.

El procesamiento se realiza en grupos de diez y, cuando hay varios, combina los resúmenes parciales. Puede tardar; si Ollama está detenido o falta el modelo, el panel informa el error. Las opiniones se envían únicamente al servicio Ollama local configurado en la aplicación (`127.0.0.1:11434`); evitá incorporar datos sensibles en una demostración.

**El resultado es orientativo y puede inventar, omitir o mezclar detalles.** Comparalo con las opiniones originales antes de presentarlo como conclusión. No se calculan métricas de calidad estadísticamente representativas con la muestra disponible.

## Resumen guardado para la exposición

El panel incluye una instantánea en frontend/src/resumen-demostracion.json, generada con Gemma a partir de los tres ejemplos ficticios propios y revisada para eliminar afirmaciones no respaldadas. Indica fecha, cantidad y textos de origen. No consulta Ollama ni se actualiza automáticamente al recibir nuevas opiniones. Cambiarla requiere revisar y actualizar ese archivo; no contiene datos de Booking.

La segunda instantánea, en `frontend/src/resumen-booking.json`, resume 50 opiniones de Booking. Está identificada como muestra externa y el texto fue revisado; los textos originales no se incluyen en el archivo. El acceso local a la muestra sigue siendo independiente. Antes de publicar esta instantánea o distribuir datos derivados es necesario aclarar la discrepancia de la licencia descrita a continuación.

## Muestra de Booking y licencia

La fuente es [Booking.com Accommodation Review Dataset](https://huggingface.co/datasets/Booking-com/accommodation-reviews), reseñas en inglés de alojamientos, no necesariamente de servicios de spa. La ficha describe el uso como no comercial, pero enlaza a CC BY-SA 4.0; antes de redistribuir los datos se debe aclarar esa discrepancia y respetar la atribución y demás condiciones aplicables. La muestra local está excluida de Git y no se carga en la base.

En otra computadora, si se permite utilizar los datos bajo las condiciones aplicables y se quiere reproducir la muestra local, desde la raíz en PowerShell:

```powershell
Set-Location .\analisis-ia
node explorar-booking.mjs
New-Item -ItemType Directory -Force -Path datos-locales | Out-Null
Copy-Item -LiteralPath booking-muestra.tmp.json -Destination datos-locales\booking-muestra.json
Set-Location ..
```

El script descarga `val.csv` (aproximadamente 73 MB), selecciona las primeras 50 coincidencias por palabras clave y guarda un archivo temporal. Son coincidencias automáticas y no una muestra equilibrada ni una selección validada de reseñas de spa. No compartas ni subas los archivos de datos mientras su licencia no esté aclarada.

## Exploración inicial (diciembre de 2026)

Se analizó `val.csv` de la revisión `e72374fb655787f842e1479624f8e1ee00b189bd`: 203.787 registros, de los cuales 3.429 contienen alguna palabra clave (`spa`, `massage`, `massages`, `wellness`, `therapist`, `treatment`, `treatments`). Son coincidencias automáticas, no necesariamente reseñas de servicios de spa. La muestra local incluye las primeras 50 coincidencias; no está equilibrada por puntuación y necesita revisión manual. Las puntuaciones originales van de 0 a 10.

La muestra está en `datos-locales/booking-muestra.json` y se excluye de Git mientras se aclara la licencia. No se carga a la base de datos ni se muestra públicamente. Para reproducir la exploración, desde esta carpeta ejecutar `node explorar-booking.mjs`: descarga el archivo de validación y escribe `booking-muestra.tmp.json`. Los archivos descargados y generados también se excluyen de Git.

La ficha del conjunto afirma que la licencia es no comercial, pero su enlace apunta a CC BY-SA 4.0. Debe aclararse esta discrepancia antes de redistribuir muestras o hacerlas públicas.

## Prueba histórica con Qwen

La integración actual utiliza Gemma 3 4B. La siguiente prueba experimental anterior utiliza Qwen 2.5 3B y no es necesaria para usar el panel.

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

Resultado exploratorio: 10/10 etiquetas coincidieron y 7/10 fragmentos fueron literalmente idénticos. Una cita literal no garantiza que respalde toda la frase: en el caso 8 atribuyó al spa un empleado del bar; en el 3 vinculó jacuzzi y clases al spa sin que la reseña lo dijera explícitamente. En el 2 y otros casos añadió detalles. Algunas citas no literales solo difieren en mayúsculas o entidades HTML. La muestra es pequeña y desequilibrada (8 positivas y 2 negativas), las referencias son juicios humanos y no se evaluó un resumen agregado. El panel lo presenta como resultado orientativo; contrastá las afirmaciones con la fuente.

## Prueba ampliada de Gemma

Ejecutar `node analisis-ia/prueba-ampliada-gemma.mjs` desde la raíz. Incluye 20 opiniones ficticias con etiquetas esperadas: positivas, negativas, mixtas, sin información de spa, menciones de otros servicios y una instrucción incrustada. La prueba guarda el detalle en `datos-locales/prueba-ampliada-gemma.json`.

En una ejecución con Gemma 3 4B, 17/20 etiquetas coincidieron y 19/20 citas fueron literales o vacías según el criterio implementado. La literalidad no demuestra que la evidencia respalde todo el resumen: el modelo inventó una valoración positiva sin información de spa (caso 4), convirtió un tratamiento facial en masaje (13) y trasladó un problema de estacionamiento al precio del tratamiento (17). El caso 14 admite discusión sobre la etiqueta esperada. El caso con instrucción incrustada no la siguió en esa ejecución. Las pruebas usan ejemplos ficticios pequeños y no miden un resumen agregado ni garantizan seguridad o precisión general.

## Resumen de IA en el panel

Con Ollama abierto y `gemma3:4b` instalado (`ollama pull gemma3:4b`), iniciar backend y frontend e ingresar con un administrador. En Opiniones de clientes, elegir opiniones del spa o muestra de Booking y pulsar Generar resumen. Se procesan hasta 50 opiniones en grupos; la fuente del spa incluye opiniones visibles y ocultas. Si no hay opiniones guardadas, se analizan los tres ejemplos ficticios del inicio y se identifican como tales. La muestra de Booking se lee del archivo local ignorado por Git y no se carga en PostgreSQL. El administrador puede desplegar las opiniones analizadas. El resumen es orientativo y puede contener errores. Sin Ollama o sin el modelo se informa el problema en el panel.

