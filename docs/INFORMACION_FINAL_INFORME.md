# Información técnica para el informe

## Ejecución y arquitectura

La demostración usa Compose con Nginx 1.27, Node.js 24, Express 5.2.1, SQL Server 2025 y LÍA en Python 3.11 y FastAPI 0.115.12. scikit-learn 1.6.1, Uvicorn 0.34.2 y HTTPX 0.28.1. Auth (3001), Catalog (3002), Agenda (3003), Clientes (3004) y el backend de pagos y pedidos (3000) usan cuentas diferenciadas en el mismo SQL aislado. Gateway (3000) y LÍA (8001) solo se exponen en la red interna. [Arranque](../README.md) · [Componentes](arquitectura/README.md) · [Demostración](DEMO_MICROSERVICIOS.md)

| Operación | Ruta |
| --- | --- |
| Inicio local y laboratorio | `/index.html` y `/lia-lab.html`, base `http://127.0.0.1:3090` |
| Portal HTTPS verificado | `https://127.0.0.1:3443/index.html`, tras confiar explícitamente en la CA local |
| Citas de la clienta y agenda de administración | `/mis-citas.html` y `/admin-citas.html` |
| Chat y diagnóstico | `POST /api/lia/chat`, `POST /api/lia/lab/chat`, `GET /api/lia/lab/evaluacion`. Las dos últimas requieren administración. |
| Catálogo y stock | `GET /api/servicios`, `GET /api/tienda/productos`, `POST /api/tienda/cotizacion` |
| Clientes y titularidad | `POST /api/clientes`, `POST /api/portal-cliente/codigos` y `POST /api/portal-cliente/sesion` en Clientes |
| Citas y bitácora | `POST /api/citas`, `POST /api/citas/verificar-reserva`, `PATCH /api/citas/:id/agenda`, `GET /api/portal-cliente/citas`, `PATCH /api/portal-cliente/citas/:id` y `GET /api/citas/:id/auditoria` en Agenda |

## Agente y entorno

| PEAS | Alcance de LÍA |
| --- | --- |
| Rendimiento | Resolver la intención, conservar contexto y maximizar utilidad dentro del presupuesto, tiempo y disponibilidad verificados |
| Entorno | Conversación en español, catálogo, inventario y agenda local del estudio |
| Actuadores | Texto, aclaraciones y enlaces a formularios, catálogo, reserva y citas propias. Las transacciones quedan en Express. |
| Sensores | Texto, sesión, respuestas de APIs de negocio y señal de acceso verificado obtenida de Express |

El entorno es parcialmente observable, secuencial y dinámico. El texto puede ser ambiguo y el stock o la agenda pueden cambiar entre turnos. El agente híbrido procesa el texto en `nlp.py`, clasifica con TF-IDF y regresión logística, aplica contexto y objetivos en `agente.py`, y usa reglas y optimización en `decision.py`. `herramientas.py` consulta el negocio por HTTP. FastAPI conserva el contexto por UUID durante 30 minutos.

## Modelo y decisiones

V3 utiliza 384 ejemplos de entrenamiento y 17 clases. Se reservaron 34 ejemplos históricos y 51 sintéticos independientes. TF-IDF combina palabras de uno a dos términos y caracteres de tres a cinco. El IDF suavizado es `ln((1+N)/(1+DF))+1`. Con el IDF persistido y `N=384`, el laboratorio muestra el `DF` equivalente y la sustitución `TF × IDF / norma L2` por rama. La puntuación de la regresión logística es `z = b + Σ TF-IDFᵢ × coefᵢ` y softmax la convierte en probabilidad. La intención final incorpora el contexto. Se conservó el modelo V3. [Métricas y matrices](evidencias-ia/metricas.json)

Se mantiene regresión logística como clasificador operativo inicial por continuidad del diseño, probabilidades por clase y trazabilidad de coeficientes en el laboratorio. Naive Bayes obtuvo mayor exactitud independiente en la evaluación conservada. El cierre de arquitectura preservó esa comparación y el modelo operativo. La evaluación histórica de regresión logística obtuvo 85,3 % de exactitud y 0,847 de F1 macro. Los ejemplos sintéticos reservados tienen un alcance distinto de las conversaciones utilizadas para ajustar el diálogo.

| Modelo | Exactitud independiente | F1 macro independiente |
| --- | ---: | ---: |
| Regresión logística | 90,2 % | 0,878 |
| Naive Bayes | 92,2 % | 0,896 |
| SVM lineal | 88,2 % | 0,861 |
| Random Forest | 68,6 % | 0,709 |

- Utilidad `0,40 compatibilidad + 0,20 presupuesto + 0,15 preferencias + 0,15 disponibilidad + 0,10 duración`. Los criterios están en `[0,1]`. Desempata el menor costo. R1 descarta exceso de presupuesto, R2 falta de stock, R3 incompatibilidad, R4 exceso de tiempo, R6 agenda ocupada y R7 precio por determinar. R5 favorece hidratación según necesidad.
- Greedy ordena por `h(n)` y A* por `g(n)+h(n)`, donde `g` es costo acumulado y `h` suma el menor precio fijo por categoría pendiente. `h` subestima o iguala el costo pendiente al omitir restricciones adicionales. A* fue contrastado con enumeración en la prueba del motor. Ambas búsquedas se aplican a dos categorías de servicios. El comercio enumera grupos de productos y maximiza utilidad.
- Pertenencia operativa `μ(x)=max(0,1−|x−c|/0,5)` con `c∈{0,0,5,1}` y holgura `x∈[0,1]`. Mamdani usa mínimo para implicación, máximo para agregación y centroide en 101 puntos. Las salidas triangulares tienen centros `0,2`, `0,5`, `0,8` y semiancho `0,2`. Sugeno de orden cero usa esos centros como consecuentes y divide `Σ fuerza×consecuente` por `Σ fuerza`. El agente usa Mamdani para presupuesto y Sugeno para tiempo. Trapezoidal y gaussiana son simulaciones didácticas.
- La trapezoidal didáctica usa `max(0,min(1,(0,45−|x−c|)/0,30))` y la gaussiana usa `exp(−0,5((x−c)/0,18)²)`. El simulador calcula sus cruces positivos y permite inspeccionar un punto del centroide `y × μ(y)`. Los cuatro gráficos separan entrada, salidas, implicación y agregado.

## Verificación y sustentación

En el laboratorio utiliza «Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos». Recorre PLN, objetivo, utilidad y reglas, Greedy/A*, Mamdani y Sugeno. Las matrices y gráficos cambian por modelo y conjunto. Las trazas de búsqueda conservan hasta 30 iteraciones y muestran hasta 12 nodos abiertos por paso. [Traza verificada](evidencias-ia/traza-laboratorio-local.json)

- Para clasificación y memoria, pregunta por productos y después indica un presupuesto. Contrasta la predicción y el objetivo final y consulta el total tras elegir.
- Para utilidad y stock, pide dos shampoos y una mascarilla con S/ 180. Examina R2, las cantidades, el total por línea y las alternativas descartadas. La disponibilidad se verifica por API.
- Para pertenencia y comparación, selecciona `trapezoidal` o `gaussiana` y cambia la holgura. La inferencia operativa se muestra por separado con triángulos.
- Para observar precondiciones, consulta «Quiero reservar manicure clásica». En una búsqueda de dos categorías, selecciona el nodo expandido para saltar a su iteración y examinar las listas abierta y cerrada.
- Para titularidad, abre `/mis-citas.html` con un código obtenido en una verificación presencial o ejecuta la prueba con una identidad ficticia. La bitácora se consulta desde el detalle en Agenda.

```powershell
$env:YULISA_QA_URL = 'http://127.0.0.1:3090'
$env:YULISA_QA_DIR = '.qa-local'
$env:YULISA_QA_DOCKER = '1'
node --env-file=.env.qa tests/conversations/objetivos-utilidad.cjs
node --env-file=.env.qa tests/e2e/laboratorio-calculos.cjs
node tests/e2e/latencia-lia.cjs
node --env-file=backend/.env.demo --env-file=.env.qa tests/integration/portal-cliente.cjs --auditoria
node --env-file=.env.qa tests/integration/seguridad-cierre.cjs
& .\tests\integration\recuperacion-cierre.ps1
```

Las mediciones corresponden a Chrome y SQL de demostración locales. Pasaron 19 turnos focalizados y 20 de 20 consultas del widget quedaron por debajo de tres segundos, con mediana de 69,5 ms y p95 de 120 ms. En reinicios individuales LÍA recuperó salud en 2,27 s, SQL hasta catálogo en 20,10 s y Express hasta la API en 4,36 s. El borde HTTPS utilizó TLS 1.3 con la CA verificada. El objetivo de 99 % y el cifrado en reposo siguen pendientes. Este proyecto es una demostración académica local. [Laboratorio](evidencias-ia/laboratorio-cierre.json) · [Latencia final](evidencias-ia/latencia-widget-cierre.json) · [Recuperación](evidencias-ia/recuperacion-cierre.json) · [Seguridad](SEGURIDAD_CIERRE_LOCAL.md) · [Matriz de 18 requisitos](MATRIZ_TRAZABILIDAD_REQUERIMIENTOS.md)

La comprobación visual de seguimiento probó 1280 y 390 píxeles y contrastó IDF, utilidad, A* y los resultados difusos con la traza real. Se preservan las mediciones anteriores de agenda, conversación y latencia con su alcance original. [Cálculos verificados](evidencias-ia/laboratorio-calculos.json) · [Muestra anterior con p95 de 172 ms](evidencias-ia/latencia-widget-local.json)

En la extracción se verifica el enrutamiento con la cabecera `X-Yulisa-Servicio`, el bloqueo de la reserva concurrente y la bitácora. LÍA consulta disponibilidad y guía al formulario o al portal verificado. El visitante realiza las escrituras desde esas interfaces. [Evidencia de rutas](evidencias-ia/servicios-clientes-agenda.json) · [Prueba de permisos](../database/scripts/verificar-dominios-demo.sql)

## Cierre académico del 4 de diciembre de 2026

La extracción de Agenda y Clientes quedó verificada por gateway, permisos SQL, portal autorizado, concurrencia, pagos y auditoría. La entrega amplía las evidencias de c5a556d y conserva 44 capturas reales, once huellas de archivos ejecutados y la matriz detallada de los 18 requisitos. Los modelos V3 se conservaron. El cierre técnico de la demo está completado con los cumplimientos parciales y límites descritos en la matriz. La recepción comercial requiere una validación posterior.

Consulta el informe de cierre en docs/qa/cierre-definitivo.md y la guía en docs/GUIA_DEMOSTRACION.md. Las muestras anteriores conservan su fecha y alcance. La latencia de 106 ms en p95 y los tiempos de recuperación corresponden al bloque de actualización, con pruebas locales sin carga concurrente.
## Comprobación de sincronización — 4 de diciembre de 2026

La rama oficial y local estaban en `9f37595` al iniciar; `45d85aa` era anterior y no se sustituyó Agenda, Clientes ni el laboratorio. Respaldo local `respaldo/local-20261204-9f37595`. Se conservó modelo V3 de 384 ejemplos, idéntico al contenedor (SHA-256 `45c29bdaec79ae26e58e0b73c27800450eee9b2afe355d9c6f0620546d1f33d1`). Exactitud 90,2 % y F1 macro 0,878 pertenecen a 51 ejemplos sintéticos, no a evaluación comercial.

Esta sesión comprobó nueve contenedores, 11 huellas, permisos SQL, 16 pruebas Node, 21 Python, ocho rutas, 19 turnos, portal y auditoría, reserva hasta boleta, compra ficticia, TLS y laboratorio matemático en escritorio/móvil. No se repitió la disponibilidad a largo plazo ni se aplicaron migraciones. `addbf15` estabiliza la prueba de la bolsa. Evidencia QA nueva privada en `.qa-local/`; las anteriores conservan su fecha.
