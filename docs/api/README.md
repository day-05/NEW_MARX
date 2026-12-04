# Contratos de API

La única puerta pública es `http://localhost:3000` (o `WEB_PORT`). Nginx sirve `frontend/public` y reenvía `/api` y `/uploads` al gateway. Ningún servicio interno está publicado en el host.

## Convenciones

- Autenticación: `Authorization: Bearer <JWT>`. Roles: `1` administración, `2` trabajadora.
- El gateway descarta las cabeceras internas recibidas del cliente y resuelve la sesión contra `auth-service`. Solo después agrega `X-Usuario-Id`, `X-Usuario-Rol` y `X-Trabajador-Id`. El catálogo exige el token interno configurado y aplica los roles a ese perfil.
- El gateway asigna `X-Correlation-Id` a cada solicitud. Registra la ruta sin parámetros de consulta y oculta el DNI y el correo en las rutas correspondientes. Los errores de comunicación son `502` y los timeouts son `504`.
- Formato de error: `{ "ok": false, "mensaje": "...", "correlacion": "..." }`.

## Gateway

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/health` | Interno | Salud del gateway. |

## auth-service (`:3001`, interno)

Dueño de `usuarios`, `roles` y `trabajadores`.

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| POST | `/api/usuarios/login` | Público | Inicia sesión y devuelve el JWT. |
| GET | `/api/usuarios/perfil` | Sesión | Perfil de la cuenta autenticada. |
| GET | `/api/usuarios` | Admin | Lista de usuarios. |
| GET | `/api/usuarios/email/:email` | Admin | Busca por correo. |
| GET | `/api/usuarios/solo-admin` | Admin | Comprueba el rol de administración. |
| GET | `/api/usuarios/admin-trabajador` | Admin o trabajadora | Comprueba acceso al panel. |
| GET | `/api/usuarios/:id` | Admin | Usuario por identificador. |
| GET | `/api/trabajadores` | Admin | Lista de trabajadoras. |
| GET | `/api/trabajadores/:id` | Admin | Trabajadora por identificador. |
| POST | `/api/trabajadores` | Admin | Alta de trabajadora y su cuenta. |
| PUT | `/api/trabajadores/:id` | Admin | Actualiza datos y especialidad. |
| PUT | `/api/trabajadores/:id/conceder-acceso` | Admin | Reactiva el acceso. |
| PUT | `/api/trabajadores/:id/denegar-acceso` | Admin | Bloquea el acceso. |
| POST | `/internal/sesion` | Token interno | Resuelve la sesión para el gateway. |
| GET | `/health` | Interno | Salud y conexión SQL. |

## catalog-service (`:3002`, interno)

Dueño de `servicios`, `productos`, `movimientos_inventario` y `consumo_productos`.

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/api/servicios` | Público | Catálogo activo. |
| GET | `/api/servicios/gestion` | Admin | Catálogo completo para gestión. |
| POST | `/api/servicios` | Admin | Crea un servicio. |
| PUT | `/api/servicios/:id` | Admin | Actualiza un servicio. |
| DELETE | `/api/servicios/:id` | Admin | Desactiva un servicio. |
| GET | `/api/productos` | Público | Productos disponibles. |
| GET | `/api/productos/gestion` | Admin | Productos para gestión. |
| GET | `/api/productos/atencion` | Admin o trabajadora | Productos para atención. |
| GET | `/api/productos/inventario` | Admin | Existencias. |
| GET | `/api/productos/movimientos` | Admin | Movimientos de inventario. |
| POST | `/api/productos` | Admin | Crea un producto con foto opcional. |
| POST | `/api/productos/:id/stock` | Admin | Registra entrada de stock. |
| PUT | `/api/productos/:id` | Admin | Actualiza precio y datos. |
| PATCH | `/api/productos/:id/reactivar` | Admin | Reactiva un producto. |
| DELETE | `/api/productos/:id` | Admin | Desactiva un producto. |
| GET | `/api/productos/:id/movimientos` | Admin | Movimientos de un producto. |
| GET | `/api/tienda/productos` | Público | Catálogo de la tienda. |
| GET | `/api/tienda/productos/:id` | Público | Detalle de producto. |
| GET | `/api/tienda/recomendaciones` | Público | Recomendaciones por presupuesto. |
| POST | `/api/tienda/cotizacion` | Público | Cotiza una bolsa y valida stock. |
| GET | `/health` | Interno | Salud y conexión SQL. |

## backend legacy (`:3000`, interno)

Conserva los dominios aún no extraídos. El prefijo `/uploads` sirve comprobantes solo a través del gateway.

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET/POST | `/api/clientes` | Sesión / reserva | Búsqueda por DNI (admin) y registro de clientes. |
| POST | `/api/citas/verificar-reserva` | Público | Disponibilidad por fecha, hora y servicios. |
| POST | `/api/citas/verificar-disponibilidad` | Público | Consulta de horarios. |
| GET | `/api/citas` | Admin o trabajadora | Agenda según rol. |
| GET | `/api/citas/:id/detalle` | Admin o trabajadora | Detalle de la cita. |
| POST | `/api/citas` | Reserva autorizada | Registra la solicitud de cita. |
| POST | `/api/citas/:id/servicios` | Admin o trabajadora | Agrega un servicio a una cita confirmada. |
| PATCH | `/api/citas/:id/estado` | Admin o trabajadora | Cambia el estado de la cita. |
| PATCH | `/api/citas/:id/asignacion` | Admin | Asigna trabajadora. |
| POST | `/api/pagos` | Reserva autorizada | Registra el adelanto con comprobante. |
| GET | `/api/pagos/pendientes` | Admin | Pagos por validar. |
| PUT | `/api/pagos/:id/aprobar` | Admin | Aprueba el adelanto. |
| PUT | `/api/pagos/:id/rechazar` | Admin | Rechaza el adelanto. |
| GET | `/api/configuracion` | Público | Configuración del establecimiento. |
| PUT | `/api/configuracion` | Admin | Guarda la configuración. |
| GET | `/api/boletas` | Admin o trabajadora | Boletas emitidas. |
| POST | `/api/boletas` | Admin o trabajadora | Emite la boleta de una cita atendida. |
| POST | `/api/tienda/pedidos` | Público | Registra un pedido. |
| GET | `/api/tienda/pedidos/:numero` | Clave privada | Seguimiento del pedido. |
| GET | `/api/tienda/yape` | Público | Estado del cobro Yape. |
| GET | `/api/tienda/gestion/*` | Admin | Pedidos, indicadores, categorías y Yape. |
| POST | `/api/productos/consumo` | Sesión | Descuenta stock al atender (pendiente de mover a catálogo). |
| POST | `/api/lia/chat` | Público | Puente hacia LÍA. |
| GET | `/api/lia/health` | Público | Salud del motor. |
| GET | `/api/lia/lab/evaluacion` | Admin | Métricas del laboratorio. |
| POST | `/api/lia/lab/chat` | Admin | Chat con traza para el laboratorio. |
| GET | `/uploads/*` | Público o admin | Fotos públicas. Los comprobantes requieren administración. |

## LÍA (`:8001`, interno)

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/health` | Interno | Salud del agente. |
| POST | `/chat` | Interno | Conversación con memoria por sesión. |
| GET | `/lab/evaluacion` | Token interno | Métricas reales de los modelos. |
| POST | `/lab/chat` | Token interno | Conversación con traza de decisión. |

LÍA no consulta SQL: usa las API de negocio a través del gateway (`NEGOCIO_URL=http://gateway:3000`).
