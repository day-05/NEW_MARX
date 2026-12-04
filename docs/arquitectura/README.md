# Componentes y contratos

## Arquitectura de cierre

El gateway distribuye las rutas a Auth, Catalog, Agenda, Clientes y el backend de pagos y pedidos. Los cuatro servicios de negocio se ejecutan como procesos Express independientes. LÍA se ejecuta en FastAPI. Agenda y el backend reutilizan SQL Server para coordinar citas, pagos y auditoría.

```mermaid
flowchart LR
    Navegador -->|HTTPS local opcional 3443| Frontend[Frontend Nginx]
    Frontend -->|/api y /uploads| Gateway[Gateway Express]
    Gateway --> Auth[Auth y personal]
    Gateway --> Catalog[Catálogo e inventario]
    Gateway --> Clientes[Clientes y portal verificado]
    Gateway --> Agenda[Agenda y Citas]
    Gateway --> Legacy[Backend Express]
    Auth --> SQL[SQL Server de demostración]
    Catalog --> SQL
    Clientes -->|yulisa_clientes| SQL
    Agenda -->|yulisa_agenda| SQL
    Legacy -->|pagos, pedidos y auditoría| SQL
    Legacy -->|JWT HS256 de 30 s por operación| Lia[LÍA FastAPI]
    Lia -->|catálogo y agenda| Gateway
```

## Servicios en Docker Compose

| Servicio | Responsabilidad | Puerto publicado |
| --- | --- | --- |
| `frontend` | Estáticos (HTML, CSS, JS) y proxy `/api` y `/uploads` | `127.0.0.1:3090` en demo, HTTPS opcional en `127.0.0.1:3443` |
| `gateway` | Enrutamiento, resolución de sesiones y proxy | Interno `3000` |
| `auth-service` | Usuarios, roles y trabajadoras | Interno `3001` |
| `catalog-service` | Servicios, productos, catálogo e inventario | Interno `3002` |
| `agenda-service` | Disponibilidad, citas, asignación, reprogramación, cancelación y lectura de la bitácora | Interno `3003` |
| `clientes-service` | Registro, consulta administrativa y verificación de titularidad | Interno `3004` |
| `backend` | Pedidos, pagos, boletas, consumo de productos, configuración y puente de LÍA | Interno `3000` |
| `lia` | Agente FastAPI | Interno `8001` |
| `sql` | SQL Server 2025 | `127.0.0.1:14330` |

Los puertos de frontend y SQL se publican en loopback. El backend puede servir los estáticos para desarrollo, pero el flujo completo usa el gateway.

| Dominio | Implementación actual | Dependencia pendiente |
| --- | --- | --- |
| Autenticación, usuarios, roles y trabajadoras | Servicio Auth | El backend anterior consulta identidad y asignación en SQL |
| Servicios, productos, categorías y stock | Servicio Catalog por gateway | El consumo en citas y la reserva de stock en pedidos comparten transacciones con el backend |
| Clientes y titularidad | `clientes-service`, `/api/clientes`, `/api/portal-cliente/codigos` y `/api/portal-cliente/sesion` | Emite un JWT de 15 minutos tras canjear el código presencial. El canje usa el bloqueo de acceso en SQL. |
| Agenda y Citas | `agenda-service`, `/api/citas` y `/api/portal-cliente/citas` | Escrituras y auditoría comparten transacción. La ruta de la titular valida JWT y alcance antes de acceder a la cita. |
| Pedidos y seguimiento | Backend | Guarda pedido, detalle y stock en una sola transacción |
| Adelantos, pagos, comprobantes y boletas | Backend | La aprobación cambia estados de citas y pedidos. Los archivos están en el volumen del entorno |
| Configuración del estudio | Backend | Contrato usado por el portal y la administración |
| Conversación e inferencia | LÍA | APIs de negocio por HTTP. Memoria local al proceso |

SQL está compartido con cuentas diferenciadas. `005_permisos_clientes_demo.sql` concede alta de clientes y acceso a los códigos. `006_permisos_agenda_demo.sql` concede escrituras de citas y detalles, consulta de las columnas necesarias y bitácora de solo inserción. El backend conserva el permiso de actualizar únicamente `citas.estado` para aprobar adelantos en su transacción. El checkout usa `clientes` al resolver pedidos. Los dos servicios nuevos validan la credencial interna del gateway y consumen identidad de equipo ya verificada por Auth. [Verificación SQL](../../database/scripts/verificar-dominios-demo.sql)

El servicio inteligente consulta exclusivamente las operaciones públicas controladas de negocio. La disponibilidad y los importes se obtienen de SQL mediante Express. El agente genera un enlace al formulario. La creación de cita y validación del adelanto permanecen en el módulo de reservas.

## Rutas

| Componente | Operación | Acceso |
| --- | --- | --- |
| Express | POST /api/lia/chat | Mensaje de 1 a 400 caracteres y UUID de sesión |
| Express | GET /api/lia/health | Salud del motor |
| Express | POST /api/lia/lab/chat | Administración |
| Express | GET /api/lia/lab/evaluacion | Administración |
| FastAPI | GET /health | Red interna en Compose |
| FastAPI | POST /chat | Red interna y JWT acotado a `POST:/chat` |
| FastAPI | /lab/chat y /lab/evaluacion | JWT acotado a la operación, emitido después de verificar administración |
| Clientes | POST /api/clientes y GET /api/clientes/dni/:dni | Alta y verificación de datos, consulta por DNI solo de administración |
| Clientes | POST /api/portal-cliente/codigos y POST /api/portal-cliente/sesion | Emisión administrativa y canje con contacto registrado |
| Agenda | POST /api/citas/verificar-reserva y POST /api/citas | Consulta pública y registro con autorización de reserva |
| Agenda | GET /api/portal-cliente/citas y PATCH /api/portal-cliente/citas/:id | JWT de la titular |
| Agenda | GET /api/citas/:id/auditoria | Administración |

El chat devuelve `respuesta` y un `enlace` opcional con `ruta` y `etiqueta`. El diagnóstico agrega `traza`. Express valida el cuerpo y la sesión, espera hasta cinco segundos por defecto y devuelve 503 ante fallos del motor. FastAPI limita a cinco segundos las consultas de negocio. La memoria se serializa por sesión y separa laboratorio y chat público. Caduca después de 30 minutos y se pierde al reiniciar FastAPI. LÍA solo recibe una señal booleana de acceso verificado. El identificador y el token del cliente se procesan en Express.

## Pipeline

`nlp.py` normaliza acentos y variantes léxicas y extrae restricciones, fechas y horas. El clasificador TF-IDF propone una intención con regresión logística. `objetivo_para` aplica el contexto y prioridades explícitas. `dialogo.py` agrupa y presenta el catálogo. `agente.py` selecciona acciones y coordina herramientas, agenda y respuesta. `decision.py` conserva las reglas, utilidad, Greedy, A*, Mamdani y Sugeno para seleccionar alternativas.

La memoria conserva objetivo, dominio, categoría, identificadores, candidatos mostrados, restricciones, fecha, hora y dato pendiente. La navegación por categorías usa precios exactos y las comparaciones se resuelven directamente. Los algoritmos de utilidad intervienen en recomendaciones sujetas a presupuesto, duración y compatibilidad.

## Datos

Los repositorios son el límite de acceso a SQL. Las citas relacionan cliente, detalles de servicios, pagos, asignación y atención. Los pedidos relacionan productos, cantidades, importes, movimientos y comprobantes. La limpieza demo actualiza un nombre conservando su clave e inserta servicios por nombre con comprobación de existencia. El esquema existente y sus relaciones permanecen en `YulisaSpaDB_Docker_Demo.sql` y `backend/sql`.

## Límites de esta etapa

Las imágenes Agenda y Clientes reutilizan los controladores REST y repositorios existentes. Hay procesos y cuentas separados en una misma instancia SQL. El bloqueo de agenda se aplica dentro de `crearCita` y de la reprogramación. El backend sigue coordinando el adelanto y la transición de estado en SQL, así como el stock, idempotencia y boletas de tienda. Separar las bases físicas requeriría rediseñar estas garantías. [Citas](../../backend/src/repositories/citas.repository.js) · [Pedidos](../../backend/src/repositories/tienda.repository.js) · [Pagos](../../backend/src/repositories/pagos.repository.js)

LÍA orienta y ofrece enlaces. El visitante confirma el registro y la reserva en el formulario y opera sobre sus citas en el portal autenticado. El bloqueo global y el modelo de especialidades, los canales internos y las mediciones de disponibilidad de largo plazo conservan sus límites. [Demostración](../DEMO_MICROSERVICIOS.md) · [Seguridad y TLS](../SEGURIDAD_CIERRE_LOCAL.md)

La clasificación de categorías usa patrones lingüísticos explícitos. Quedan por ampliar el reconocimiento aproximado, las intenciones múltiples formales y el conjunto independiente de conversaciones espontáneas. Los registros estructurados y el tratamiento uniforme de errores de todos los dominios requieren trabajo adicional. Las trazas actuales permiten inspeccionar herramientas y decisiones desde el laboratorio.

## Actualización local del 4 de diciembre de 2026

Se recuperaron 18 commits desde d33b513 hasta 45d85aa en feature/finalizacion-yulisaspa. La instalación nueva y autorizada usa yulisaspa-integracion, HTTP 3090, HTTPS 3443 y SQL 14330. Los nueve contenedores quedaron saludables. Se comprobaron Agenda y Clientes por gateway, permisos SQL, 24 controles de reservas y pagos, portal y auditoría, reserva hasta boleta en Chrome, laboratorio a dos anchos y 20 consultas de latencia con p95 de 106 ms. Pasaron 21 pruebas Python y 16 Node. Los modelos se conservaron.

La recuperación de LÍA, SQL y Express conservó los 54 servicios y la bitácora. Las mediciones son locales y sin carga. El estado académico conserva las limitaciones documentadas de cifrado en reposo, comunicación interna y disponibilidad. El cierre integral del prompt continúa pendiente de consolidar las capturas definitivas y ampliar el detalle de cada fila de trazabilidad.

El informe verificable está en docs/qa/actualizacion-2026-12-04.md y la guía de exposición en docs/GUIA_DEMOSTRACION.md. Para continuar, consolida las capturas reales de .qa-local/actualizacion-2026-12-04 tras revisarlas para evitar datos privados y completa la matriz de trazabilidad con archivo, endpoint, caso, resultado y evidencia por requisito. Consulta git log -1 para identificar el commit de esta actualización.
