# Matriz de trazabilidad de YulisaSpa

Alcance de verificación al 4 de diciembre de 2026. Las pruebas utilizan Docker Compose y SQL Server de demostración. Los resultados de laboratorio corresponden al modelo V3 y a flujos locales controlados.

| ID | Requerimiento | Implementación | Prueba y evidencia | Estado |
| --- | --- | --- | --- | --- |
| MS-RF-01 | Catálogo completo de servicios | Catalog publica `/api/servicios` con 54 tratamientos demo y tres modalidades | [Chrome y datos](qa/recepcion.md) | Verificado para demo. Cobertura comercial oficial pendiente de validación del estudio. |
| MS-RF-02 | Filtro por categoría y precio | Categorías y máximo de precio fijo en la portada | [Prueba en Chrome](../tests/e2e/precios.cjs) | Verificado. Rangos y cotizaciones se muestran al retirar el filtro fijo. |
| MS-RF-03 | Combinaciones dentro del presupuesto | Planificador y regla R1 sobre suma acumulada | [Traza operativa](evidencias-ia/traza-laboratorio-local.json) | Verificado. |
| MS-RF-04 | Disponibilidad por colaborador y servicio | `/api/citas/verificar-reserva` calcula la duración real y puede acotar a una trabajadora activa | [Prueba en SQL](../backend/tests/reservas.integracion.cjs) | Verificado como consulta de cruces. El registro y la reprogramación revalidan la agenda global. La especialidad no está relacionada por servicio en SQL. |
| MS-RF-05 | Registro sin colisiones | `crearCita` consulta dentro de la transacción con bloqueo de fecha | [Dos solicitudes concurrentes](../backend/tests/reservas.integracion.cjs) | Verificado. |
| MS-RF-06 | Reprogramación con revalidación | `PATCH /api/citas/:id/agenda`, solo administración. Revalida el turno y conserva duración y pagos | [API](../backend/tests/reservas.integracion.cjs) y [Chrome](../tests/e2e/reserva-browser.cjs) | Verificado. |
| MS-RF-07 | Cancelación de citas | Misma ruta administrativa. Comprueba estado activo y bloquea la aprobación que reactivaría la cita | [Permisos, cancelación y turno liberado](../backend/tests/reservas.integracion.cjs) | Verificado para administración. La revisión financiera queda con el equipo. |
| MS-RF-08 | Cliente recurrente mediante teléfono o correo | El formulario coteja DNI, nombre y correo y devuelve autorización de reserva acotada | [Búsqueda privada y datos discordantes](../backend/tests/reservas.integracion.cjs) | Parcial. Falta identificación por contacto con verificación de titularidad. |
| MS-RF-09 | Registrar nuevos clientes | `POST /api/clientes` valida datos y crea autorización de reserva | [Registro y reserva en Chrome](../tests/e2e/reserva-browser.cjs) | Verificado. |
| MS-RF-10 | Procesar texto y responder coherentemente | PLN en español, clasificador y resolución contextual | [17 turnos focalizados](../tests/conversations/objetivos-utilidad.cjs) | Verificado en los casos ensayados. |
| MS-RF-11 | Memoria de sesión | FastAPI mantiene el estado por UUID durante 30 minutos | [Presupuesto, combinación, total y cambio de objetivo](../tests/conversations/objetivos-utilidad.cjs) | Verificado durante una instancia activa. La memoria se reinicia con FastAPI. |
| MS-RNF-01 | JWT de vida corta | Tokens de reserva y adelanto de 30 minutos, JWT de equipo de 8 horas. Comunicación interna por token en red privada | [Autorización de reserva](../backend/tests/reservas.integracion.cjs) y [configuración JWT](../backend/src/utils/auth.js) | Parcial. El token interno no es un JWT de vida corta. |
| MS-RNF-02 | TLS y cifrado en reposo | HTTP en loopback y SQL de desarrollo | [Topología](arquitectura/README.md) | Sin evidencia de cifrado en reposo ni TLS para este entorno local. |
| MS-RNF-03 | Prevención transaccional de duplicados | Bloqueo de fecha y revalidación en SQL antes de modificar cita | [Concurrencia y reprogramación](../backend/tests/reservas.integracion.cjs) | Verificado. |
| MS-RNF-04 | 95 % de respuestas ≤ 3 s | Widget → Nginx → gateway → Express → FastAPI y APIs de negocio | [Medición local de 20 turnos](evidencias-ia/latencia-widget-local.json) | 20/20 dentro del umbral en la muestra. Rendimiento operativo bajo carga pendiente. |
| MS-RNF-05 | Sanitización y validación | Validaciones de fechas, cantidades, autenticación, argumentos SQL y salida del chat como texto | [Validaciones](../backend/tests/reservas.integracion.cjs) y [widget](../frontend/public/js/lia.js) | Verificado en los flujos ensayados. |
| MS-RNF-06 | Auditoría de citas | Eventos JSON de creación, cambios de estado, reprogramación y cancelación en Express | [Emisión estructurada](../backend/src/controllers/citas.controller.js) | Parcial. Falta persistencia y retención de auditoría con control de acceso. |
| MS-RNF-07 | Disponibilidad del 99 % en atención | Healthchecks y recuperación local | [Pruebas de reinicio](qa/recepcion.md) | Sin SLI longitudinal durante el horario de atención. |

Auth y Catalog son servicios separados. Agenda/Citas y Clientes siguen en Express y comparten SQL con los dominios transaccionales. La extracción de consultas de disponibilidad es el primer corte previsto. [Responsabilidades y dependencias](arquitectura/README.md)
