# Información técnica para el informe

## Ejecución y arquitectura

La demostración utiliza Compose con Nginx 1.27, Node.js 24, Express 5.2.1, Auth, Catalog, gateway, SQL Server 2025 y LÍA en Python 3.11 y FastAPI 0.115.12. scikit-learn 1.6.1, Uvicorn 0.34.2 y HTTPX 0.28.1. Auth, Catalog y Express se conectan al mismo SQL aislado mediante cuentas de alcance distinto. LÍA consulta HTTP. [Arranque](../README.md) · [Componentes](arquitectura/README.md)

| Operación | Ruta |
| --- | --- |
| Inicio local y laboratorio | `/index.html` y `/lia-lab.html`, base `http://127.0.0.1:3090` |
| Chat y diagnóstico | `POST /api/lia/chat`, `POST /api/lia/lab/chat`, `GET /api/lia/lab/evaluacion`. Las dos últimas requieren administración. |
| Catálogo y stock | `GET /api/servicios`, `GET /api/tienda/productos`, `POST /api/tienda/cotizacion` |
| Clientes y citas | `POST /api/clientes`, `POST /api/citas`, `POST /api/citas/verificar-reserva`, `PATCH /api/citas/:id/agenda` para administración |

## Modelo y decisiones

V3 utiliza 384 ejemplos de entrenamiento y 17 clases. Se reservaron 34 ejemplos históricos y 51 sintéticos independientes. TF-IDF combina palabras de uno a dos términos y caracteres de tres a cinco. Regresión logística conserva la operación. La puntuación observada es `z = b + Σ TF-IDFᵢ × coefᵢ`. El laboratorio separa `z` de `predict_proba` y de la intención finalmente aplicada por contexto. No se reentrenó en esta fase. [Métricas y matrices del conjunto](evidencias-ia/metricas.json)

| Modelo | Exactitud independiente | F1 macro independiente |
| --- | ---: | ---: |
| Regresión logística | 90,2 % | 0,878 |
| Naive Bayes | 92,2 % | 0,896 |
| SVM lineal | 88,2 % | 0,861 |
| Random Forest | 68,6 % | 0,709 |

- Utilidad `0,40 compatibilidad + 0,20 presupuesto + 0,15 preferencias + 0,15 disponibilidad + 0,10 duración`. Los criterios están en `[0,1]`. Desempata el menor costo. R1 descarta exceso de presupuesto, R2 falta de stock, R3 incompatibilidad, R4 exceso de tiempo, R6 agenda ocupada y R7 precio por determinar. R5 favorece hidratación según necesidad.
- Greedy ordena por `h(n)` y A* por `g(n)+h(n)`, donde `g` es costo acumulado y `h` suma el menor precio fijo por categoría pendiente. `h` subestima o iguala el costo pendiente al omitir restricciones adicionales. A* fue contrastado con enumeración en la prueba del motor. Ambas búsquedas se aplican a dos categorías de servicios. El comercio enumera grupos de productos y maximiza utilidad.
- Pertenencia operativa `μ(x)=max(0,1−|x−c|/0,5)` con `c∈{0,0,5,1}` y holgura `x∈[0,1]`. Mamdani usa mínimo para implicación, máximo para agregación y centroide en 101 puntos. Las salidas triangulares tienen centros `0,2`, `0,5`, `0,8` y semiancho `0,2`. Sugeno de orden cero usa esos centros como consecuentes y divide `Σ fuerza×consecuente` por `Σ fuerza`. El agente usa Mamdani para presupuesto y Sugeno para tiempo. Trapezoidal y gaussiana son simulaciones didácticas.

## Verificación y sustentación

En el laboratorio utiliza «Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos». Recorre PLN, objetivo, utilidad y reglas, Greedy/A*, Mamdani y Sugeno. Las matrices y gráficos cambian por modelo y conjunto. Las trazas de búsqueda conservan hasta 30 iteraciones y muestran hasta 12 nodos abiertos por paso. [Traza verificada](evidencias-ia/traza-laboratorio-local.json)

```powershell
$env:YULISA_QA_URL = 'http://127.0.0.1:3090'
$env:YULISA_QA_DIR = '.qa-local'
$env:YULISA_QA_DOCKER = '1'
node --env-file=.env.qa tests/conversations/objetivos-utilidad.cjs
node tests/e2e/latencia-lia.cjs
node --env-file=backend/.env.demo --env-file=.env.qa backend/tests/reservas.integracion.cjs
```

La muestra local del widget registró 20 de 20 respuestas en menos de tres segundos, mediana 77,5 ms y p95 de 172 ms. El resultado corresponde a Chrome en loopback sin carga concurrente. El historial del modelo usa ejemplos sintéticos. La disponibilidad del 99 %, TLS y cifrado en reposo carecen de medición o implementación verificada en esta demostración. [Latencia](evidencias-ia/latencia-widget-local.json) · [Matriz de 18 requisitos](MATRIZ_TRAZABILIDAD_REQUERIMIENTOS.md)
