# Matriz de trazabilidad de YulisaSpa

Alcance de verificación al 4 de diciembre de 2026. Las pruebas utilizan Docker Compose y SQL Server de demostración. Los resultados de laboratorio corresponden al modelo V3 y a flujos locales controlados.

| ID | Requerimiento | Implementación | Prueba y evidencia | Estado |
| --- | --- | --- | --- | --- |
| MS-RF-01 | Catálogo completo de servicios | `catalog-service`, `GET /api/servicios`, 54 tratamientos demo y tres modalidades | [Chrome y datos](qa/recepcion.md) | Cumplido en demo. Catálogo comercial sujeto a aprobación del estudio. |
| MS-RF-02 | Filtro por categoría y precio | `app.js`, categorías y máximo de precio fijo en `/index.html` | [Prueba en Chrome](../tests/e2e/precios.cjs) | Cumplido. Rangos y cotizaciones se muestran al retirar el filtro fijo. |
| MS-RF-03 | Combinaciones dentro del presupuesto | `decision.py`, R1 y utilidad, `POST /api/lia/chat` | [Cálculos verificados en Chrome](evidencias-ia/laboratorio-calculos.json) · [Traza operativa](evidencias-ia/traza-laboratorio-local.json) | Cumplido. |
| MS-RF-04 | Disponibilidad por colaborador y servicio | `agenda-service`, `/api/citas/verificar-reserva`, duración real y trabajadora activa | [Prueba en SQL](../backend/tests/reservas.integracion.cjs) · [Ruta y LÍA](evidencias-ia/servicios-clientes-agenda.json) | Parcial. La consulta filtra cruces por trabajadora. El registro revalida la agenda global y falta el vínculo de especialidad por servicio. |
| MS-RF-05 | Registro sin colisiones | `agenda-service`, `crearCita` y bloqueo de fecha, `POST /api/citas` | [Dos solicitudes concurrentes](../backend/tests/reservas.integracion.cjs) | Cumplido. |
| MS-RF-06 | Reprogramación con revalidación | `modificarAgenda`, `PATCH /api/citas/:id/agenda` y `PATCH /api/portal-cliente/citas/:id`. Conserva duración y pagos | [Portal](../tests/integration/portal-cliente.cjs) · [Agenda](../tests/e2e/reserva-browser.cjs) | Cumplido para administración y citas futuras de la titular. |
| MS-RF-07 | Cancelación de citas | Mismas rutas, con comprobación de estado y protección frente a aprobación tardía | [Portal](../tests/integration/portal-cliente.cjs) · [Pagos](../backend/tests/reservas.integracion.cjs) | Cumplido. La revisión financiera queda con el equipo. |
| MS-RF-08 | Cliente recurrente por teléfono o correo | Clientes canjea el código presencial y Agenda exige JWT acotado al leer y modificar citas propias | [Canje, permisos, navegador y LÍA](../tests/integration/portal-cliente.cjs) | Cumplido para el proceso presencial. Verificación en la demo con identidades ficticias. |
| MS-RF-09 | Registrar nuevos clientes | `clientes-service`, `POST /api/clientes`, cotejo por DNI y datos registrados | [Alta repetida conserva el identificador](../tests/integration/portal-cliente.cjs) | Cumplido. |
| MS-RF-10 | Procesar texto y responder coherentemente | `nlp.py`, clasificador y resolución contextual, `POST /api/lia/chat` | [Conversaciones focalizadas](../tests/conversations/objetivos-utilidad.cjs) | Cumplido en los casos ensayados. |
| MS-RF-11 | Memoria de sesión | FastAPI guarda estado por UUID durante 30 minutos | [Memoria y sesiones](../tests/integration/seguridad-cierre.cjs) | Cumplido durante una instancia. La memoria se reinicia con FastAPI. |
| MS-RNF-01 | JWT de vida corta | JWT de portal 15 min, equipo y reserva 30 min, Express → LÍA 30 s por ruta | [Validación JWT](SEGURIDAD_CIERRE_LOCAL.md) | Parcial. Otros servicios siguen confiando en una credencial interna compartida. |
| MS-RNF-02 | TLS y cifrado en reposo | HTTPS local en Nginx con CA propia | [TLS 1.3 y alcance](SEGURIDAD_CIERRE_LOCAL.md) | Parcial. TLS verificado en el borde. TDE desactivado y volumen sin verificación. |
| MS-RNF-03 | Prevención transaccional de duplicados | Bloqueo de fecha y revalidación SQL | [Concurrencia y reprogramación](../backend/tests/reservas.integracion.cjs) | Cumplido. |
| MS-RNF-04 | 95 % de respuestas ≤ 3 s | Widget → Nginx → gateway → Express → FastAPI y APIs de negocio | [Medición local de 20 turnos](evidencias-ia/latencia-widget-cierre.json) | Cumplido en la muestra local sin carga. Pendiente evaluación de carga y operación real. |
| MS-RNF-05 | Sanitización y validación | Validación antes de NLU, roles, cantidades y fechas, SQL parametrizado y render de texto | [JWT y NLU](../tests/integration/seguridad-cierre.cjs) · [Reservas](../backend/tests/reservas.integracion.cjs) | Cumplido en los flujos ensayados. |
| MS-RNF-06 | Auditoría de citas | Agenda y el backend registran cambios en `dbo.auditoria_citas` dentro de la transacción. `GET /api/citas/:id/auditoria` requiere administración | [Permisos y eventos](../tests/integration/portal-cliente.cjs) · [Persistencia](evidencias-ia/recuperacion-cierre.json) | Cumplido para las operaciones verificadas. Retención operativa pendiente. |
| MS-RNF-07 | Disponibilidad del 99 % en atención | Compose tiene healthchecks y reinicio `unless-stopped` | [Tiempos de recuperación](evidencias-ia/recuperacion-cierre.json) | No evaluado para el objetivo del 99 %. Se comprobó recuperación sin pérdida de datos. |

**Totales** · 14 cumplidos en el alcance documentado, 3 parciales, 0 no cumplidos y 1 no evaluado para su objetivo final.

El seguimiento conservó los resultados de 17 turnos, 24 controles de agenda y la muestra de 20 de 20 consultas con p95 de 172 ms. La demostración conserva RF-08, RF-09 y RNF-06 desde los bloques de titularidad y auditoría publicados después de `84feb67`. La regresión fue focalizada en los cálculos y los controles de acceso. [Muestra histórica de latencia](evidencias-ia/latencia-widget-local.json) · [Estado de ejecución](ESTADO_EJECUCION_PROMPT.md)

Auth, Catalog, Agenda y Clientes son procesos separados. Comparten SQL con permisos diferenciados y exponen sus contratos públicos por el gateway. El backend conserva pedidos, pagos y boletas. [Responsabilidades y dependencias](arquitectura/README.md)

## Actualización local del 4 de diciembre de 2026

Se recuperaron 18 commits desde d33b513 hasta 45d85aa en feature/finalizacion-yulisaspa. La instalación nueva y autorizada usa yulisaspa-integracion, HTTP 3090, HTTPS 3443 y SQL 14330. Los nueve contenedores quedaron saludables. Se comprobaron Agenda y Clientes por gateway, permisos SQL, 24 controles de reservas y pagos, portal y auditoría, reserva hasta boleta en Chrome, laboratorio a dos anchos y 20 consultas de latencia con p95 de 106 ms. Pasaron 21 pruebas Python y 16 Node. Los modelos se conservaron.

La recuperación de LÍA, SQL y Express conservó los 54 servicios y la bitácora. Las mediciones son locales y sin carga. El estado académico conserva las limitaciones documentadas de cifrado en reposo, comunicación interna y disponibilidad. El cierre integral del prompt continúa pendiente de consolidar las capturas definitivas y ampliar el detalle de cada fila de trazabilidad.

El informe verificable está en docs/qa/actualizacion-2026-12-04.md y la guía de exposición en docs/GUIA_DEMOSTRACION.md. Para continuar, consolida las capturas reales de .qa-local/actualizacion-2026-12-04 tras revisarlas para evitar datos privados y completa la matriz de trazabilidad con archivo, endpoint, caso, resultado y evidencia por requisito. Consulta git log -1 para identificar el commit de esta actualización.
