# Validación de LÍA en la recepción

## Agente y entorno

| Elemento PEAS | Implementación |
| --- | --- |
| Rendimiento | Cumplir presupuesto, duración y existencias, conservar el contexto y registrar la fuente de la decisión |
| Entorno | Usuario del portal, cartera de productos y tratamientos de demostración, agenda y hora de Lima |
| Actuadores | Respuestas, preguntas aclaratorias y enlaces a catálogo, tienda, seguimiento o formulario de reserva |
| Sensores | Texto, sesión, catálogo y disponibilidad consultados por API |

El entorno es dinámico y parcialmente observable. Precio, stock y agenda pueden cambiar entre turnos. El agente calcula recomendaciones y ofrece enlaces. La reserva y la compra requieren una operación posterior del usuario.

## Decisión

El estimador de regresión logística usa TF-IDF de palabras y caracteres. Las reglas conversacionales evalúan el propósito explícito, entidades y contexto. El catálogo indica si un precio es fijo, referencial o por cotizar. En los últimos dos casos, LÍA explica la estimación o remite a evaluación. La reserva directa exige importe fijo.

La puntuación de una alternativa factible es `0.40 C + 0.20 P + 0.15 F + 0.15 A + 0.10 D`, con criterios en la escala de cero a uno. C corresponde a compatibilidad estética, P a holgura presupuestaria, F a cobertura de preferencias, A a disponibilidad conocida y D a duración. Se desempata con el menor coste. Presupuesto, stock, tratamientos que requieren evaluación, duración máxima y agenda son reglas previas a la puntuación.

Greedy y A* cubren categorías pendientes eligiendo un servicio por paso. El coste acumulado es la suma de importes fijos. La heurística suma el menor importe fijo de cada categoría pendiente. A* usa la suma del coste y la heurística. Greedy prioriza solo la heurística. La resolución termina con una combinación factible o una cola vacía. Una prueba compara A* con enumeración exhaustiva para nueve combinaciones de presupuesto y tiempo. El resultado de menor coste informa el laboratorio. La recomendación comercial sigue el máximo de utilidad entre candidatos factibles.

Mamdani corta las salidas triangulares de holgura a la fuerza de cada regla, las agrega por máximo y calcula el centroide discreto. Sugeno promedia los consecuentes constantes 0.2, 0.5 y 0.8 ponderados por la pertenencia. Se utilizan para presupuesto y duración, respectivamente.

## Reproducción

La comparación se ejecutó con el dataset sintético V3 y dependencias fijadas en el contenedor de LÍA, sin red. La prueba independiente histórica es un conjunto sintético del repositorio. Naive Bayes obtuvo mayor F1 macro en ese conjunto. La selección operativa de regresión logística se conserva por compatibilidad con la interfaz de probabilidades y la validación de reglas. [Resultados reencontrados](medicion-recepcion.json)

La evaluación de HTTP usa `tests/conversations/recepcion.cjs`. Consulta precios y modalidades al catálogo en funcionamiento y verifica enlaces, estados y respuestas en conversaciones de la misma sesión. Las transcripciones y resultados por turno se guardan en `.qa-local/lia-recepcion.json` y CSV. Las primeras ejecuciones se conservan como regresiones del mismo conjunto y se cuentan por separado.

## Validación de objetivos y contexto · 4 de diciembre de 2026

La traza distingue la intención estimada de la decisión final. Para continuar una agenda usa entidades de fecha u hora, una referencia de catálogo o una solicitud explícita. Una petición ajena interrumpe el objetivo anterior. Un fragmento ambiguo requiere aclaración, y cancelar el objetivo conversacional conserva las citas y los pedidos ya registrados. Esta decisión anterior al motor de utilidad reduce las consultas de agenda sin evidencia.

Pasaron 20 pruebas Python con el modelo persistido, 23 mensajes de integración por el gateway y 140 turnos de la suite de recepción. Los 140 turnos reutilizan el conjunto de verificación de la recepción para medir regresiones. Los casos nuevos se reproducen con `lia-service/test_conversacion.py` y `backend/tests/lia.integracion.cjs`. Se conserva la evaluación publicada de los cuatro modelos y sus matrices de confusión.

## Evidencia de sustentación

La regresión focalizada ejecutó 13 turnos sobre la API de demostración y comparó la traza visible en Chrome con la traza de la misma consulta al laboratorio. La combinación de productos se comprobó contra importes publicados y existencias consultadas para 2 unidades de shampoo y 1 de mascarilla. La prueba recalculó la utilidad a partir de los cinco pesos y verificó que la selección obtiene el máximo entre las alternativas factibles. Se conserva la medición previa del clasificador y sus cuatro modelos. Esta prueba evalúa decisiones conversacionales y trazabilidad.

| Técnica | Alcance verificado |
| --- | --- |
| TF-IDF y regresión logística | El laboratorio muestra la predicción del modelo y su confianza. Las reglas contextuales y las entidades pueden cambiar el objetivo final. |
| Sistema experto y utilidad | Aplica restricciones de presupuesto, existencias, duración, precio y compatibilidad. El laboratorio muestra descartes y el cálculo ponderado. |
| Greedy y A* | Exploran estados cuando una consulta combina dos categorías de servicios con precios fijos. A* busca costo mínimo bajo restricciones y Greedy usa la heurística. Para productos se enumeran los grupos solicitados y se elige por utilidad. |
| Mamdani y Sugeno | En la utilidad, Mamdani se aplica a la holgura del presupuesto y Sugeno a la del tiempo. Se muestran las entradas, pertenencias y salidas cuando hay datos para calcularlas. |
| Comparación y lenguaje | Se comparan atributos registrados y se conserva la categoría. Falta un atributo verificable de exclusividad. La extracción de cantidades usa patrones de español y admite hasta cuatro tipos de producto por consulta. |

En el entorno de demostración, desde el directorio del proyecto:

```powershell
$env:YULISA_QA_URL = "http://127.0.0.1:3090"
$env:YULISA_QA_DIR = ".qa-local"
node --env-file=.env.qa tests/conversations/objetivos-utilidad.cjs
```

Los artefactos locales son `lia-objetivos-utilidad.json` y `lia-laboratorio-objetivos.png`.
