# Estado del encargo prioritario

Numeración de [PROMPT_PRIORITARIO_FINALIZACION.md](PROMPT_PRIORITARIO_FINALIZACION.md). Los informes anteriores conservan su propia numeración.

| Secciones | Estado | Archivos y verificación | Próxima acción |
| --- | --- | --- | --- |
| 1 y 2 | Verificadas | La rama estaba limpia y `fetch` confirmó `1197ee2`. Se usa el Compose aislado. | Mantener la copia de integración. |
| 3 | Verificada | `lia-service/agente.py`, `nlp.py` y `tests/conversations/objetivos-utilidad.cjs`. 20 pruebas Python, 17 turnos con SQL demo y traza en Chrome. | Mantener la cobertura al cambiar el laboratorio. |
| 4.1–4.9 | Verificadas con alcance | `laboratorio.py`, `decision.py` y `lia-lab.*`. Seis pruebas del motor y 17 turnos. Chrome validó TF-IDF, búsqueda por pasos, centroide, Sugeno, controles y matriz. | Mantener separadas la traza real y la simulación. |
| 5 | Verificada con pendientes | `citas.controller.js`, `citas.repository.js`, `pagos.repository.js`, `admin-citas.js` y `app.js`. Chrome verificó precio y agenda. La API aprobó 24 comprobaciones. | Resolver identificación por contacto con verificación de titularidad, auditoría durable y métricas de operación cuando corresponda. |
| 6 y 7 | Verificadas para demo | 17 turnos, 6 pruebas de motor del laboratorio, reprogramación visual y 20 muestras del widget. Evidencias en `docs/evidencias-ia/`. | Reproducir la consulta de sustentación con el modelo V3. |
| 8 y 9 | Verificadas por bloque | Conversación en `f9218db`, laboratorio en `ce154fc`. El bloque de agenda y evidencias se identifica en `git log -1` por el mensaje `feat: cerrar agenda demo y validar requisitos prioritarios`. | Usar `git log -1` y verificar el hash remoto antes de retomar. |

## Encargo de cierre definitivo

| Sección | Estado | Archivos, prueba y siguiente paso |
| --- | --- | --- |
| 1 | Verificada | `84feb67` recuperado por avance rápido. Los tres bloques anteriores permanecen disponibles. |
| 2 | Verificada en demo | Migración `003`, `portal-cliente.routes.js`, `mis-citas.html`, puente de LÍA. Respaldo comprobado y `tests/integration/portal-cliente.cjs` aprobado. |
| 3 | Verificada | Migración `004`, repositorio y visualización en Agenda. `portal-cliente.cjs --auditoria`, `reserva-browser.cjs --auditoria` y recuperación validan permisos, cambios y persistencia. |
| 5 | Verificada para recuperación | LÍA devolvió 503 en la parada y Catalog mantuvo 200. Reinicios medidos de LÍA, SQL y Express. La ventana de observación no certifica 99 %. |
| 4 | Verificada con alcance | JWT, entrada NLU y TLS 1.3 comprobados por `seguridad-cierre.cjs` y las pruebas unitarias. TDE figura en `0`; protección del volumen sin verificar. Auditoría publicada en `5d17f9f`. |
| 6 | Verificada con pendientes | `docs/arquitectura/README.md` muestra Catalog, Auth y LÍA separados. Agenda y Clientes conservan las transacciones y límites de Express. El corte de solo lectura se documentó. |
| 7–9 | Verificadas | Cálculos TF-IDF y softmax, métricas por clase y sustitución difusa. Pasaron 19 turnos, portal y auditoría con JWT, y 20 mediciones del widget. Los hashes de las imágenes ejecutadas coincidieron. |
| 10–11 | Verificadas con alcance | Matriz de 18 requisitos e informe técnico final. 14 cumplidos, 3 parciales y 1 no evaluado. |
| 12–14 | Preparadas para relevo | Seguridad publicada en `7d76388`. El bloque inmediato se identifica como `docs: cerrar trazabilidad y verificar cálculos de LÍA`. Consultar `git log -1` y el hash remoto. |

## Seguimiento académico

| Sección | Estado | Verificación y siguiente acción |
| --- | --- | --- |
| 1 | Verificada | Base remota `736b5f1`. `laboratorio.py`, `decision.py` y `lia-lab.*` completan IDF, objetivos, normalización, selección de nodos y etapas de Mamdani. Seis pruebas del motor, Chrome a 1280/390 y cotejo de archivos ejecutados. |
| 2–3 | Verificadas con alcance | Se conservaron RF-08, RF-09, RNF-06 y sus pruebas anteriores. Se revisaron acceso sin sesión y permisos SQL sin repetir las suites de agenda y latencia. |
| 4–5 | Documentadas | Informe, matriz y evidencia reproducible. El último bloque se identifica con `git log -1` y se coteja en GitHub. Los próximos pasos de producción están en el prompt de continuación. |

## Extracción incremental de dominios

| Sección | Estado | Verificación y próxima acción |
| --- | --- | --- |
| 1–2 · Clientes | Verificada | Base `c3eded6`, proceso independiente en 3004, rutas probadas por gateway, identidad real de demostración por portal y permisos propios. |
| 1–2 · Agenda | Siguiente | Conectar Agenda REST y citas propias por gateway. Reusar el bloqueo SQL de fecha, la reprogramación y la auditoría compartida. |

## Actualización local del 4 de diciembre de 2026

Se recuperaron 18 commits desde d33b513 hasta 45d85aa en feature/finalizacion-yulisaspa. La instalación nueva y autorizada usa yulisaspa-integracion, HTTP 3090, HTTPS 3443 y SQL 14330. Los nueve contenedores quedaron saludables. Se comprobaron Agenda y Clientes por gateway, permisos SQL, 24 controles de reservas y pagos, portal y auditoría, reserva hasta boleta en Chrome, laboratorio a dos anchos y 20 consultas de latencia con p95 de 106 ms. Pasaron 21 pruebas Python y 16 Node. Los modelos se conservaron.

La recuperación de LÍA, SQL y Express conservó los 54 servicios y la bitácora. Las mediciones son locales y sin carga. El estado académico conserva las limitaciones documentadas de cifrado en reposo, comunicación interna y disponibilidad. El cierre integral del prompt continúa pendiente de consolidar las capturas definitivas y ampliar el detalle de cada fila de trazabilidad.

El informe verificable está en docs/qa/actualizacion-2026-12-04.md y la guía de exposición en docs/GUIA_DEMOSTRACION.md. Para continuar, consolida las capturas reales de .qa-local/actualizacion-2026-12-04 tras revisarlas para evitar datos privados y completa la matriz de trazabilidad con archivo, endpoint, caso, resultado y evidencia por requisito. Consulta git log -1 para identificar el commit de esta actualización.
