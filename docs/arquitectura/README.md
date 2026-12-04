# Componentes y contratos

## Arquitectura de cierre

El gateway conserva el enrutamiento recibido en `d33b513`. Auth y Catalog son servicios Express independientes. FastAPI ejecuta LÍA. Agenda y Clientes son módulos del backend Express con contratos propios. Las transacciones que coordinan citas, pagos y auditoría comparten la conexión SQL.

```mermaid
flowchart LR
    Navegador -->|HTTPS local opcional 3443| Frontend[Frontend Nginx]
    Frontend -->|/api y /uploads| Gateway[Gateway Express]
    Gateway --> Auth[Auth y personal]
    Gateway --> Catalog[Catálogo e inventario]
    Gateway --> Legacy[Backend Express]
    subgraph Modulos[Dominios dentro del backend Express]
      Clientes[Clientes y portal verificado]
      Agenda[Agenda y Citas]
      Pagos[Pedidos, pagos y boletas]
    end
    Legacy --- Clientes
    Legacy --- Agenda
    Legacy --- Pagos
    Auth --> SQL[SQL Server de demostración]
    Catalog --> SQL
    Legacy --> SQL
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
| `backend` | Clientes, reservas, órdenes, pagos, boletas y configuración | Interno `3000` |
| `lia` | Agente FastAPI | Interno `8001` |
| `sql` | SQL Server 2025 | `127.0.0.1:14330` |

Los puertos de frontend y SQL se publican en loopback. El backend puede servir los estáticos para desarrollo, pero el flujo completo usa el gateway.

| Dominio | Implementación actual | Dependencia pendiente |
| --- | --- | --- |
| Autenticación, usuarios, roles y trabajadoras | Servicio Auth | El backend anterior consulta identidad y asignación en SQL |
| Servicios, productos, categorías y stock | Servicio Catalog por gateway | El consumo en citas y la reserva de stock en pedidos comparten transacciones con el backend |
| Clientes y portal | Backend, `/api/clientes` y `/api/portal-cliente` | Emisión presencial y canje en SQL. El acceso a agenda se limita en el repositorio a la titular. |
| Agenda y Citas | Backend, `/api/citas` | Revalidación, bloqueo y bitácora se ejecutan juntos. |
| Pedidos y seguimiento | Backend | Guarda pedido, detalle y stock en una sola transacción |
| Adelantos, pagos, comprobantes y boletas | Backend | La aprobación cambia estados de citas y pedidos. Los archivos están en el volumen del entorno |
| Configuración del estudio | Backend | Contrato usado por el portal y la administración |
| Conversación e inferencia | LÍA | APIs de negocio por HTTP. Memoria local al proceso |

SQL está compartido. Compose asigna cuentas independientes a Auth, Catalog y al backend. La migración `001_usuarios_por_servicio.sql` y `scripts/preparar-permisos-demo.ps1` habilitan estas cuentas únicamente en la base de demostración. Auth administra identidad y personal. Catalog administra el catálogo y consulta una vista agregada para estimar existencias. El backend conserva las escrituras transaccionales de reservas, pedidos y pagos y puede actualizar solo la columna `stock` de productos. La verificación SQL comprueba los permisos concedidos y denegados. Separar las escrituras de reservas, pedidos o pagos requiere conservar las garantías de sus transacciones actuales. [Verificación SQL](../qa/recepcion.md)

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
| Express | POST /api/portal-cliente/sesion | Código único y contacto registrado |
| Express | GET /api/portal-cliente/citas y PATCH /api/portal-cliente/citas/:id | JWT de la titular |
| Express | GET /api/citas/:id/auditoria | Administración |

El chat devuelve `respuesta` y un `enlace` opcional con `ruta` y `etiqueta`. El diagnóstico agrega `traza`. Express valida el cuerpo y la sesión, espera hasta cinco segundos por defecto y devuelve 503 ante fallos del motor. FastAPI limita a cinco segundos las consultas de negocio. La memoria se serializa por sesión y separa laboratorio y chat público. Caduca después de 30 minutos y se pierde al reiniciar FastAPI. LÍA solo recibe una señal booleana de acceso verificado. El identificador y el token del cliente se procesan en Express.

## Pipeline

`nlp.py` normaliza acentos y variantes léxicas y extrae restricciones, fechas y horas. El clasificador TF-IDF propone una intención con regresión logística. `objetivo_para` aplica el contexto y prioridades explícitas. `dialogo.py` agrupa y presenta el catálogo. `agente.py` selecciona acciones y coordina herramientas, agenda y respuesta. `decision.py` conserva las reglas, utilidad, Greedy, A*, Mamdani y Sugeno para seleccionar alternativas.

La memoria conserva objetivo, dominio, categoría, identificadores, candidatos mostrados, restricciones, fecha, hora y dato pendiente. La navegación por categorías usa precios exactos y las comparaciones se resuelven directamente. Los algoritmos de utilidad intervienen en recomendaciones sujetas a presupuesto, duración y compatibilidad.

## Datos

Los repositorios son el límite de acceso a SQL. Las citas relacionan cliente, detalles de servicios, pagos, asignación y atención. Los pedidos relacionan productos, cantidades, importes, movimientos y comprobantes. La limpieza demo actualiza un nombre conservando su clave e inserta servicios por nombre con comprobación de existencia. El esquema existente y sus relaciones permanecen en `YulisaSpaDB_Docker_Demo.sql` y `backend/sql`.

## Límites de esta etapa

La revisión del 4 de diciembre conserva reservas, pedidos y pagos en Express. El bloqueo de agenda se aplica dentro de la transacción de `crearCita`. El pedido protege idempotencia y existencias con bloqueos SQL, y la aprobación, la boleta y la cancelación de tienda comparten el repositorio y sus transacciones. El adelanto de cita puede cambiar el estado de la reserva. [Citas](../../backend/src/repositories/citas.repository.js) · [Pedidos](../../backend/src/repositories/tienda.repository.js) · [Pagos](../../backend/src/repositories/pagos.repository.js)

La primera extracción viable es una consulta de disponibilidad de solo lectura con el contrato actual. La creación de cita debe conservar su comprobación bajo bloqueo. Para extraer pedidos y pagos quedan por definir quién confirma cada transición, cómo se recupera un fallo después de aprobar un pago y cómo se garantiza una sola boleta y reposición al reintentar. Las pruebas de aceptación incluyen concurrencia de citas, existencias insuficientes, pagos duplicados, cancelaciones y pérdida parcial de comunicación.

Clientes tiene un repositorio dedicado al canje y una audiencia de token separada. Un despliegue independiente debe conservar el límite entre validar la identidad y ejecutar una operación de agenda. El canje y el uso de citas propias siguen detrás de Express en este cierre. [Recuperación comprobada](../evidencias-ia/recuperacion-cierre.json) · [Seguridad y TLS](../SEGURIDAD_CIERRE_LOCAL.md)

La clasificación de categorías usa patrones lingüísticos explícitos. Quedan por ampliar el reconocimiento aproximado, las intenciones múltiples formales y el conjunto independiente de conversaciones espontáneas. Los registros estructurados y el tratamiento uniforme de errores de todos los dominios requieren trabajo adicional. Las trazas actuales permiten inspeccionar herramientas y decisiones desde el laboratorio.
