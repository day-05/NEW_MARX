# Matriz de trazabilidad de YulisaSpa

Cierre académico local del 4 de diciembre de 2026 sobre db75434. Los casos se ejecutan exclusivamente en la demo aislada. Se conservan 14 requisitos cumplidos en su alcance, tres parciales y uno no evaluado para su objetivo final.

Las comprobaciones de actualización están en [el informe](qa/actualizacion-2026-12-04.md). Las evidencias agregadas se conservan en [actualización](evidencias-ia/actualizacion-2026-12-04/). Las nuevas capturas se indexan en [capturas finales](evidencias-ia/capturas-finales/README.md). Las métricas del clasificador pertenecen al modelo V3 persistido.

## MS-RF-01

| Campo | Detalle |
| --- | --- |
| Descripción | Catálogo completo |
| Componente responsable | Catalog |
| Archivo o función | services/catalog-service/src/controllers/servicios.controller.js |
| Endpoint | GET /api/servicios |
| Prueba reproducible | tests/e2e/precios.cjs |
| Resultado esperado | Servicios activos con precio fijo, rango o cotización |
| Resultado obtenido | 54 servicios de demostración verificados por integración |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | Aprobación del catálogo comercial pendiente |

## MS-RF-02

| Campo | Detalle |
| --- | --- |
| Descripción | Filtro por categoría y precio |
| Componente responsable | Frontend y Catalog |
| Archivo o función | frontend/public/js/app.js |
| Endpoint | GET /api/servicios |
| Prueba reproducible | tests/e2e/precios.cjs |
| Resultado esperado | Filtrar categorías y excluir precios indeterminados del límite fijo |
| Resultado obtenido | Filtro de categoría y máximo fijo comprobado en Chrome |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | El rango es orientativo y la cotización requiere evaluación |

## MS-RF-03

| Campo | Detalle |
| --- | --- |
| Descripción | Combinaciones dentro del presupuesto |
| Componente responsable | LÍA |
| Archivo o función | lia-service/decision.py · recomendar y evaluar |
| Endpoint | POST /api/lia/chat |
| Prueba reproducible | tests/conversations/objetivos-utilidad.cjs |
| Resultado esperado | Costo acumulado menor o igual al presupuesto |
| Resultado obtenido | 19 turnos y traza de restricciones verificados en Chrome |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en casos ensayados |
| Limitaciones | Precio estimado o por cotizar impide garantizar un límite |

## MS-RF-04

| Campo | Detalle |
| --- | --- |
| Descripción | Disponibilidad por colaborador y servicio |
| Componente responsable | Agenda |
| Archivo o función | backend/src/repositories/citas.repository.js · verificarDisponibilidad |
| Endpoint | POST /api/citas/verificar-reserva |
| Prueba reproducible | backend/tests/reservas.integracion.cjs |
| Resultado esperado | Validar duración, trabajadora activa, especialidad y cruces |
| Resultado obtenido | 24 controles incluyen consulta por colaboradora y servicio |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Parcial |
| Limitaciones | Falta vínculo de especialidad por servicio. La creación revalida agenda global |

## MS-RF-05

| Campo | Detalle |
| --- | --- |
| Descripción | Registro sin colisiones |
| Componente responsable | Agenda |
| Archivo o función | backend/src/repositories/citas.repository.js · crearCita y bloquearFecha |
| Endpoint | POST /api/citas |
| Prueba reproducible | backend/tests/reservas.integracion.cjs |
| Resultado esperado | Una sola cita ante dos solicitudes concurrentes incompatibles |
| Resultado obtenido | La segunda solicitud concurrente se rechaza y el precio se obtiene de SQL |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | Serialización global por fecha |

## MS-RF-06

| Campo | Detalle |
| --- | --- |
| Descripción | Reprogramación con nueva disponibilidad |
| Componente responsable | Agenda |
| Archivo o función | backend/src/repositories/citas.repository.js · modificarAgenda |
| Endpoint | PATCH /api/citas/:id/agenda y PATCH /api/portal-cliente/citas/:id |
| Prueba reproducible | tests/integration/portal-cliente.cjs --auditoria |
| Resultado esperado | Rechazar cruces, liberar turno anterior y auditar |
| Resultado obtenido | Reprogramación propia y administrativa comprobadas |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | Requiere cita futura y autorización válida |

## MS-RF-07

| Campo | Detalle |
| --- | --- |
| Descripción | Cancelación de citas |
| Componente responsable | Agenda y pagos |
| Archivo o función | backend/src/repositories/citas.repository.js · modificarAgenda; backend/src/repositories/pagos.repository.js |
| Endpoint | PATCH /api/citas/:id/agenda y PATCH /api/portal-cliente/citas/:id |
| Prueba reproducible | backend/tests/reservas.integracion.cjs |
| Resultado esperado | Liberar turno y evitar reactivación por aprobación tardía |
| Resultado obtenido | Cancelación y adelanto posterior comprobados |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | Devoluciones requieren revisión del equipo |

## MS-RF-08

| Campo | Detalle |
| --- | --- |
| Descripción | Identificación recurrente por contacto |
| Componente responsable | Clientes |
| Archivo o función | backend/src/routes/portal-cliente.routes.js y backend/src/repositories/cliente-accesos.repository.js |
| Endpoint | POST /api/portal-cliente/sesion |
| Prueba reproducible | tests/integration/portal-cliente.cjs --auditoria |
| Resultado esperado | Canjear código con correo o teléfono registrado y limitar citas propias |
| Resultado obtenido | Contacto, caducidad, reutilización y acceso ajeno comprobados |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido para verificación presencial |
| Limitaciones | Código entregado por operador. Sin proveedores externos de SMS o correo |

## MS-RF-09

| Campo | Detalle |
| --- | --- |
| Descripción | Registro sin duplicados |
| Componente responsable | Clientes |
| Archivo o función | backend/src/repositories/clientes.repository.js · crearCliente |
| Endpoint | POST /api/clientes |
| Prueba reproducible | tests/integration/portal-cliente.cjs |
| Resultado esperado | Alta repetida conserva identificador y exige datos concordantes |
| Resultado obtenido | Alta idempotente y datos discordantes comprobados |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | Identificación inicial por DNI y datos presentados |

## MS-RF-10

| Campo | Detalle |
| --- | --- |
| Descripción | NLU y respuestas coherentes |
| Componente responsable | LÍA |
| Archivo o función | lia-service/nlp.py y lia-service/agente.py |
| Endpoint | POST /api/lia/chat |
| Prueba reproducible | tests/conversations/objetivos-utilidad.cjs |
| Resultado esperado | Entender solicitud, aclarar ambigüedad y responder con APIs |
| Resultado obtenido | 19 turnos y traza comprobados en Chrome |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en casos ensayados |
| Limitaciones | Evaluación con conversaciones reales anonimizadas pendiente |

## MS-RF-11

| Campo | Detalle |
| --- | --- |
| Descripción | Contexto de sesión |
| Componente responsable | LÍA y puente Express |
| Archivo o función | lia-service/main.py · turno; lia-service/agente.py |
| Endpoint | POST /api/lia/chat |
| Prueba reproducible | tests/integration/seguridad-cierre.cjs |
| Resultado esperado | Conservar restricciones y aislar sesiones |
| Resultado obtenido | Memoria por UUID y separación de sesiones comprobadas |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido durante una instancia |
| Limitaciones | TTL de 30 minutos. Reinicio del proceso pierde memoria |

## MS-RNF-01

| Campo | Detalle |
| --- | --- |
| Descripción | JWT corto y comunicación segura |
| Componente responsable | Auth, gateway y LÍA |
| Archivo o función | backend/src/utils/auth.js; lia-service/auth_interna.py |
| Endpoint | POST /api/usuarios/login y canales internos |
| Prueba reproducible | backend/tests/auth.unit.cjs; tests/integration/seguridad-cierre.cjs |
| Resultado esperado | Validar firma, audiencia, alcance y expiración |
| Resultado obtenido | Equipo y reserva de 30 min, portal de 15 min, puente de 30 s comprobados |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Parcial |
| Limitaciones | Otros servicios Express conservan credencial interna compartida y HTTP interno |

## MS-RNF-02

| Campo | Detalle |
| --- | --- |
| Descripción | TLS y cifrado en reposo |
| Componente responsable | Nginx y SQL |
| Archivo o función | scripts/tls-demo.ps1 y compose.tls.yaml |
| Endpoint | HTTPS 127.0.0.1:3443 |
| Prueba reproducible | tests/integration/seguridad-cierre.cjs |
| Resultado esperado | Validar CA y cifrar datos personales en tránsito y reposo |
| Resultado obtenido | TLS 1.3 en borde validado. SQL is_encrypted=0 documentado |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Parcial |
| Limitaciones | TDE desactivado. Canales internos sin TLS. Protección del volumen no verificada |

## MS-RNF-03

| Campo | Detalle |
| --- | --- |
| Descripción | Prevención transaccional de duplicados |
| Componente responsable | Agenda y SQL |
| Archivo o función | backend/src/repositories/citas.repository.js · bloquearFecha |
| Endpoint | POST /api/citas y PATCH /api/citas/:id/agenda |
| Prueba reproducible | backend/tests/reservas.integracion.cjs |
| Resultado esperado | Revalidar disponibilidad bajo bloqueo dentro de la transacción |
| Resultado obtenido | Concurrencia, reprogramación y liberación de turno comprobadas |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | Garantía limitada al modelo global actual |

## MS-RNF-04

| Campo | Detalle |
| --- | --- |
| Descripción | 95 % de consultas en menos de 3 s |
| Componente responsable | Widget y cadena HTTP |
| Archivo o función | tests/e2e/latencia-lia.cjs |
| Endpoint | POST /api/lia/chat |
| Prueba reproducible | tests/e2e/latencia-lia.cjs |
| Resultado esperado | Al menos 19 de 20 consultas menores a 3000 ms |
| Resultado obtenido | 20 de 20, p95 de 106 ms y máximo de 146 ms en muestra del 4 de diciembre |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en muestra local |
| Limitaciones | Loopback sin carga concurrente. Sin garantía operativa |

## MS-RNF-05

| Campo | Detalle |
| --- | --- |
| Descripción | Validación previa a NLU |
| Componente responsable | Gateway, Express y FastAPI |
| Archivo o función | backend/src/routes/lia.routes.js; lia-service/main.py |
| Endpoint | POST /api/lia/chat |
| Prueba reproducible | tests/integration/seguridad-cierre.cjs |
| Resultado esperado | Rechazar sesiones y mensajes inválidos antes de inferencia |
| Resultado obtenido | Validación NLU y render seguro comprobados |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en flujos ensayados |
| Limitaciones | Mantener validación y parametrización al ampliar contratos |

## MS-RNF-06

| Campo | Detalle |
| --- | --- |
| Descripción | Auditoría persistente de citas |
| Componente responsable | Agenda, backend y SQL |
| Archivo o función | backend/src/repositories/auditoria-citas.repository.js |
| Endpoint | GET /api/citas/:id/auditoria |
| Prueba reproducible | tests/integration/portal-cliente.cjs --auditoria; tests/integration/recuperacion-cierre.ps1 |
| Resultado esperado | Registrar creación, modificación y cancelación dentro de transacción |
| Resultado obtenido | Eventos persistidos y lectura administrativa comprobados, bitácora idéntica tras reinicio |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | Cumplido en demo |
| Limitaciones | Retención de largo plazo pendiente. Identificadores QA pueden referir a datos retirados |

## MS-RNF-07

| Campo | Detalle |
| --- | --- |
| Descripción | Disponibilidad objetivo del 99 % |
| Componente responsable | Compose y operación |
| Archivo o función | compose.yaml y tests/integration/recuperacion-cierre.ps1 |
| Endpoint | Healthchecks internos y GET /api/lia/health |
| Prueba reproducible | tests/integration/recuperacion-cierre.ps1 |
| Resultado esperado | Observar disponibilidad durante horario de atención en periodo representativo |
| Resultado obtenido | Recuperación de LÍA 3,74 s, SQL 12,89 s y backend 4,32 s, sin pérdida de catálogo o bitácora |
| Evidencia | docs/qa/actualizacion-2026-12-04.md y scripts citados. Nuevas capturas y cierre en docs/qa/cierre-definitivo.md |
| Estado | No evaluado para objetivo final |
| Limitaciones | La prueba de recuperación no proporciona un porcentaje representativo |
**Sincronización del 4 de diciembre:** la rama oficial `9f37595` ya contenía Agenda, Clientes y las mejoras conversacionales. Se revalidaron nueve contenedores, 16 pruebas Node, 21 Python, ocho rutas, 19 turnos, portal, reserva, laboratorio, tienda y permisos SQL; la prueba de bolsa se estabilizó en `addbf15`. Se conserva el estado de los 18 requisitos: **14 cumplidos en demo, tres parciales y uno no evaluado**. Estos resultados no levantan las limitaciones individuales; no se reentrenó el modelo ni se repitió la suite histórica completa.
