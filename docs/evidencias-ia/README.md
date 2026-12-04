# Evidencias de LÍA

## Arquitectura y contrato

El navegador envía `{ mensaje, sesion }` a `POST /api/lia/chat` en Express. `sesion` es un UUID por conversación y `mensaje` admite hasta 400 caracteres. Express reenvía al motor FastAPI en loopback. La respuesta contiene `respuesta` y un `enlace` opcional al formulario de reservas, catálogo, tienda o seguimiento. El motor llama a rutas conocidas de Express para leer servicios, configuración, productos, stock y conflictos de agenda. La página de reservas conserva el registro y el adelanto.

`GET /api/lia/health` verifica el arranque del motor. Las rutas `GET /api/lia/lab/evaluacion` y `POST /api/lia/lab/chat` exigen sesión administrativa en Express y un token entre procesos para FastAPI. El chat público devuelve solo la respuesta y el enlace. Las trazas del laboratorio usan su propia memoria y aparecen en la respuesta de cada turno, sin crear un historial central. Cada sesión guarda entidades seleccionadas durante un máximo de 30 minutos. El límite del proceso es de 500 sesiones.

## NLP y aprendizaje supervisado

El dataset contiene ejemplos sintéticos redactados en español peruano. [El corpus original](../../lia-service/intenciones.json) conserva su prueba histórica de 34 ejemplos. [La ampliación](../../lia-service/intenciones-v2.json) lleva el entrenamiento a 350 mensajes y añade un segundo conjunto reservado de 51 preguntas. El entrenamiento rechaza duplicados exactos normalizados entre las particiones. La representación combina TF-IDF de palabras de orden 1–2 y caracteres de orden 3–5. La semilla es 42 y la validación cruzada estratificada usa cinco pliegues del conjunto de entrenamiento.

La regresión logística usa `C=12`; Naive Bayes multinomial, `alpha=0.2`; Random Forest, 150 árboles; SVM, kernel lineal. El motor usa regresión logística, probabilidad máxima y un umbral inicial de .20. Reglas de enrutamiento corrigen operaciones explícitas y recuperan el objetivo cuando llega un dato faltante. Las métricas corresponden al clasificador aislado. [Métricas de los cuatro modelos](metricas.json)

| Modelo | V1 histórico · accuracy / F1 macro | V2 histórico · accuracy / F1 macro | V1 independiente · accuracy / F1 macro | V2 independiente · accuracy / F1 macro |
| --- | ---: | ---: | ---: | ---: |
| Regresión logística | 0.618 / 0.584 | 0.794 / 0.788 | 0.804 / 0.792 | 0.882 / 0.858 |
| Naive Bayes | 0.588 / 0.561 | 0.794 / 0.790 | 0.843 / 0.825 | 0.882 / 0.858 |
| SVM lineal | 0.618 / 0.582 | 0.824 / 0.816 | 0.804 / 0.793 | 0.882 / 0.861 |
| Random Forest | 0.559 / 0.543 | 0.735 / 0.714 | 0.627 / 0.636 | 0.706 / 0.703 |

Cada clase tiene dos ejemplos históricos y tres en la prueba independiente. Una sola predicción cambia aproximadamente tres puntos de accuracy histórico o dos en el conjunto independiente. Las cifras describen preguntas sintéticas y pueden reflejar proximidad semántica. El archivo de métricas incluye las huellas del corpus, las predicciones reservadas, matrices de confusión, precisión, recall, F1 y tiempos. LÍA carga la regresión logística para conservar las probabilidades del clasificador que muestra el laboratorio. [Métricas de V1](../qa/metricas-v1.json) · [Métricas de V2](metricas.json)

## Utilidad y reglas

Para cada alternativa factible, `U(a) = .40·compatibilidad + .20·presupuesto + .15·preferencias + .15·disponibilidad + .10·duración`. Los criterios están en [0, 1]. La preferencia mide la cobertura de categorías pedidas. Compatibilidad favorece la hidratación si la persona menciona cabello seco y el catálogo anuncia hidratación. Disponibilidad vale 1 para stock suficiente o agenda verificada y .5 si falta fecha u hora de atención. Ante un empate de utilidad se elige el costo menor.

El costo acumulado se expresa en céntimos. Se descartan alternativas que exceden el presupuesto o el tiempo indicados, carecen de stock, tienen un cruce de agenda o juntan alisado y coloración sin evaluación previa. Las reglas R1–R6 tienen origen, prioridad y explicación. La precaución sobre alisado y coloración es una propuesta académica sometida a revisión del estudio. La cotización verifica cantidades mayores a una en Express. Una disponibilidad positiva conduce al formulario con fecha, hora y servicios. El resultado indica que la confirmación requiere validar el adelanto.

## Greedy y A*

En pedidos de dos categorías de servicios, el estado inicial es una selección vacía. Cada acción agrega un servicio de la siguiente categoría, conserva el costo acumulado y respeta presupuesto, tiempo y compatibilidad. La meta es cubrir ambas categorías al costo mínimo. A* abre por `f = g + h`. `g` es el precio acumulado y `h` suma el menor precio de catálogo de cada categoría faltante, ignorando restricciones. La heurística subestima o iguala el costo restante, y agregar un servicio cuesta al menos el mínimo de su categoría. Con precios no negativos y el catálogo fijo durante la búsqueda, la primera meta extraída por A* es de costo mínimo. Greedy abre por `h`, con desempate por `g`. Ambos reportan estados y tiempo. La decisión del agente utiliza la máxima utilidad entre las alternativas factibles. La búsqueda de costo mínimo se muestra como comparación académica.

## Mamdani y Sugeno

Cada holgura se calcula como `max(0, 1 - consumo/límite)`. El límite cero usa una holgura cero. Los valores en [0, 1] se fusifican con funciones triangulares de ancho .5 a cada lado, centradas en 0, .5 y 1. Las reglas relacionan las holguras justa, moderada y amplia con adecuaciones centradas en .2, .5 y .8. Mamdani aplica recorte mínimo, agregación máxima y centroide sobre 101 puntos, con triángulos de ancho .2 a cada lado. Sugeno de orden cero utiliza esos tres centros como consecuentes y calcula un promedio ponderado. La primera inferencia entra al criterio presupuestal y la segunda al criterio temporal. El laboratorio traza las pertenencias calculadas por el motor y muestra los grados y ambas salidas.

## Conversaciones de integración

La suite consulta Express, FastAPI y SQL Server en la instancia aislada. Entre los casos figuran recomendación, reducción de presupuesto, cambio de preferencia, límite de duración, combinación incompatible, combinación de productos, stock sin unidades y agenda ocupada y libre. Las trazas registran las herramientas ejecutadas y la decisión. Las cuentas ficticias permitieron verificar acceso administrativo y el rechazo para la trabajadora o una sesión ausente. [Trazas de las 18 preguntas](conversaciones-demo.json)

Chrome verificó la respuesta del chat en móvil, el acceso por el formulario, la evaluación y una traza del laboratorio, además del catálogo de la tienda. [Chat móvil](chat-movil.png) · [Laboratorio](laboratorio-escritorio.png) · [Tienda](tienda-escritorio.png)
