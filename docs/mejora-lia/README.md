# Auditoría y mejora de LÍA

Línea base **bf3e52f3e2b6a9bbc5a0db018c282778df787680**, rama independiente **mejora/lia-catalogo-y-dialogo**. La evaluación utilizó la demostración Docker de nueve contenedores y los catálogos públicos de la instalación local. Se preservaron el informe académico, los datasets, las métricas y el binario V3. El respaldo local de los archivos del modelo y sus huellas está en el directorio ignorado .qa-local/lia-base-bf3e52f.

## Diagnóstico y corrección

| Componente auditado | Hallazgo y cambio |
| --- | --- |
| Clasificación | El clasificador sugería una intención general. Una intención como precio o servicios no indica qué elemento menciona la persona. Se conserva el modelo y se decide el objetivo con evidencia contextual. |
| Normalización y entidades | La aplicación normalizaba tildes, cantidades, fechas y horas, pero la consulta por categoría se resolvía antes que una mención exacta. El resolver consulta nombres activos, prioriza tramos completos, permite alias, conectores opcionales y errores de una edición. Los empates se presentan como opciones. |
| Catálogo y contexto | Un nombre específico ganaba solo en rutas concretas y podía conservarse una categoría obsoleta. La resolución se ejecuta antes de la navegación. Cada ficha responde con el precio publicado, modalidad, duración o descripción correspondiente. Una consulta general abre el catálogo por categorías. Un «sí» después de ofrecer agenda conserva el tratamiento. |
| Selección y cambios | La selección explícita se conserva al modificar presupuesto. Un nuevo elemento inequívoco reemplaza el anterior. Las consultas contextuales vuelven a validar el identificador contra el catálogo activo. Una hora inválida no reutiliza una hora anterior. |
| Respuestas y operaciones | Las consultas de precio, duración, descripción, stock y comparación se separan de la recomendación. Una cita solo puede solicitarse en su formulario. Para gestionar una cita existente se dirige al portal de titularidad. Los precios referenciales y de cotización no se convierten en reservas con importe fijo. |
| Integración | Las herramientas siguen consultando servicios, productos, cotización y agenda vía Gateway. Los dos catálogos se pueden leer en paralelo. Las fallas de las herramientas se señalan sin simular una respuesta válida. FastAPI no accede a SQL. |
| Laboratorio | Presenta resolución, método, candidatos, identificadores, estado anterior y actualizado, objetivo, precondiciones y acción final. Conserva TF-IDF, probabilidades, reglas, ranking, árboles e inferencia. La simulación de pertenencias sigue identificada como didáctica. |

## Clasificador

V3 conserva las **17 clases**, 384 mensajes de ajuste, 34 de prueba histórica, 51 de evaluación independiente previa y una validación cruzada de cinco pliegues estratificados con semilla 42. El pipeline une TF-IDF de palabras de uno y dos términos y de caracteres char_wb de tres a cinco. Ambos componentes aplican IDF suavizado y normalización L2 por rama. La aplicación conserva el umbral de 0,20 en sus rutas de respaldo. Ese número filtra candidatos estadísticos y no representa confianza calibrada de una decisión de negocio.

La siguiente comparación corresponde a los resultados archivados de V3. CV es la media del F1 macro de cinco pliegues. Los tiempos de inferencia se tomaron del conjunto independiente.

| Estimador | Hiperparámetros declarados | Histórica exactitud / F1 macro | Independiente exactitud / F1 macro | CV | Ajuste ms | Inferencia ms |
| --- | --- | --- | --- | ---: | ---: | ---: |
| Regresión logística | C=12, max_iter=500, semilla 42 | 0,8529 / 0,8471 | 0,9020 / 0,8777 | 0,7538 | 670,80 | 0,3376 |
| Naive Bayes multinomial | alpha=0,2 | 0,8235 / 0,8196 | 0,9216 / 0,8958 | 0,7517 | 90,76 | 0,3015 |
| SVM lineal | semilla 42 | 0,8529 / 0,8471 | 0,8824 / 0,8609 | 0,7600 | 133,31 | 0,5884 |
| Random Forest | 150 árboles, semilla 42, n_jobs=1 | 0,5882 / 0,5434 | 0,6863 / 0,7092 | 0,5665 | 1940,90 | 0,6447 |

V3 se evaluó también con **34 frases sintéticas nuevas**, dos por clase, separadas del entrenamiento y de los conjuntos históricos. La máxima similitud de secuencia con los registros anteriores fue 0,7708 y no hubo duplicados exactos tras normalizar. Acertó **30/34**, con precisión macro 0,8725, sensibilidad macro 0,8824 y F1 macro 0,8588. La evidencia incluye distribución por clase, medición de inferencia, matriz y errores. Dos solicitudes externas se clasificaron como gestión de cita, una solicitud de contacto como recomendación y una solicitud de reserva como precio. Las decisiones sobre operaciones registradas siguen dependiendo de reglas y mecanismos de autorización. El tamaño de esta muestra limita la comparación.

Se conserva el modelo porque el fallo de ficha, selección y formato ocurrió después de la clasificación. La comparación de conversaciones usa el mismo artefacto antes y después de corregir esas capas. La regresión logística sigue permitiendo inspeccionar el logit, sus contribuciones y las probabilidades sin cambiar los resultados de la entrega académica.

- [Dataset adicional de evaluación](../../lia-service/evaluacion-catalogo-v3.json)
- [Métricas originales y matrices](../evidencias-ia/metricas.json)
- [Evaluación nueva sin ajuste](evidencias/clasificador-v3.json)

## Conversaciones y criterios de aceptación

| Escenario | Control y evidencia |
| --- | --- |
| Cobertura | 54 servicios y 36 productos puestos a prueba mediante 990 comprobaciones generadas. Se exige aprobar cada escenario del catálogo activo. |
| Fichas | La identificación exige los nombres esperados y excluye elementos ajenos. Precio, duración y descripción se contrastan con el catálogo. La existencia exige una respuesta breve. |
| Contexto | Se exige aprobar cada conversación natural, incluido cambio de tema, aceptación, seguimiento de precio, ambigüedad, cancelación, referencias y fallos. Las pruebas de identidad documentan bajas y altas dinámicas. |
| Recomendaciones | Las alternativas rechazadas quedan sin utilidad. El ganador maximiza la suma ponderada y el desempate favorece el menor costo. Se verifican todos los pares de servicios y productos del catálogo, además de los rankings por categoría. |
| Agenda y stock | Las pruebas exhaustivas leen el catálogo real y usan transporte controlado para reproducir cruces, tiempos no válidos, disponibilidad, stock insuficiente y caídas de API. Las pruebas Chrome consultan también los servicios y SQL de la demo. |
| Seguridad | El chat no registra ni cancela citas directamente. La prueba comprueba el enlace a Mis citas, el rechazo de solicitudes fuera de dominio y el comportamiento ante fallas. Los controles JWT, rutas y roles no se modificaron. |
| Rendimiento | Los resultados separan latencia del motor con transporte controlado y latencia observada en Chrome local. La muestra del navegador es secuencial y considera hasta 3 s por turno. |

Las pruebas dinámicas cubren nombres exactos, grafías, nombres sin conectores, una errata reproducible, existencia, precios, comparaciones, duración, reserva, agenda, stock, características y combinaciones. Se agregan diálogos independientes para evitar medir solo plantillas repetidas. Las matrices contienen respuestas esperadas y aprobaciones por elemento. No hubo escrituras de prueba en la base.

La línea base aprobó 445 de 990 comprobaciones y 18 de 28 conversaciones. La revisión aprobó 990 de 990 comprobaciones, 28 de 28 conversaciones y 26 pruebas unitarias. Los 20 turnos de Chrome devolvieron HTTP 200, con media de 91,31 ms, mediana de 91,64 ms y p95 de 93,80 ms. Se contrastaron 1431 pares de servicios, 630 pares de productos y 63 escenarios de ranking por categoría.

Los pesos operativos siguen siendo compatibilidad 0,40, presupuesto 0,20, preferencias 0,15, disponibilidad 0,15 y duración 0,10. Se verificó que presupuesto, stock, tiempo, agenda y precio referencial actúan como restricciones. El laboratorio conservó la combinación **Corte y peinado + Manicure clásica**, **S/ 75**, **70 min** y utilidad aproximada de **0,7160884354**. Greedy y A* exploran combinaciones por categoría. La recomendación se elige por utilidad y la búsqueda se puede inspeccionar por separado. Las funciones triangulares son operativas. Las formas trapezoidal y gaussiana son comparativas del simulador.

- [Matriz de cobertura y comparación](evidencias/catalogo.json)
- [Conversaciones controladas](evidencias/conversaciones.json)
- [Navegador y latencia](evidencias/chrome.json)
- [Laboratorio matemático](evidencias/laboratorio-calculos.json)
- [Captura del chat](evidencias/lia-ficha-cambio.png)
- [Captura de resolución en laboratorio](evidencias/lia-laboratorio-resolucion.png)
- [Captura de inferencia](evidencias/laboratorio-fases-mamdani.png)

## Reproducción

Desde el árbol de trabajo de la demo, con la configuración privada existente. Los comandos siguientes no entrenan modelos ni cambian la base de datos.

    $env:WEB_PORT = '3090'
    $env:YULISA_QA_URL = 'http://127.0.0.1:3090'
    $env:YULISA_QA_DIR = '.qa-local/lia-calidad'
    docker compose -p yulisaspa-integracion --env-file .env.demo -f compose.yaml -f compose.tls.yaml --profile completo up -d --no-deps --build --wait lia frontend
    docker compose -p yulisaspa-integracion --env-file .env.demo exec -T lia python -m unittest discover
    docker compose -p yulisaspa-integracion --env-file .env.demo exec -T lia python auditar_catalogo.py --exigir
    docker compose -p yulisaspa-integracion --env-file .env.demo exec -T lia python auditar_clasificador.py
    node --env-file=.env.qa tests/e2e/lia-catalogo.cjs

Las pruebas históricas de objetivos/utilidad y laboratorio se ejecutaron en la instalación verificada de loopback 3090. Se ajustó en memoria solo la comprobación preliminar que comparaba la descripción visual con el texto original de la demo, pues la instalación conserva una portada personalizada. Los cálculos, aserciones de negocio y credenciales de los ensayos se conservaron.

## Archivos y límites

- **catalogo.py y orientacion.py** resuelven entidades activas, significado contextual y modo de respuesta.
- **agente.py, dialogo.py y laboratorio.py** organizan la memoria, las respuestas, las categorías publicadas y las trazas.
- **lia-lab.js** muestra la traza ampliada sin cambios en el widget público.
- **test_catalogo.py, auditar_catalogo.py, auditar_clasificador.py, evaluacion-catalogo-v3.json y tests/e2e/lia-catalogo.cjs** añaden pruebas de regresión y evaluación.

El catálogo activo se vuelve a consultar según el turno. Con aproximadamente 90 registros se comprobó la latencia local, sin una prueba de carga. El parecido ortográfico está acotado a una edición y el vocabulario de alias es conservador. Dos fichas publicadas con el mismo nombre pueden requerir una descripción más específica. Los ejemplos sintéticos no acreditan rendimiento en conversaciones espontáneas ni calibración probabilística. La disponibilidad mostrada puede cambiar antes de que la persona complete una reserva.
