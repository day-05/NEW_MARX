# Componentes y contratos

Express es un backend modular con controladores, rutas y repositorios para identidad, catálogo, inventario, reservas, pedidos, pagos, personal y configuración. Estas operaciones comparten transacciones SQL y autenticación. FastAPI es un servicio independiente para inferencia, memoria, planificación y decisiones de LÍA. El frontend estático se sirve con Nginx en su propio contenedor, que actúa como puerta de entrada y proxy same-origin hacia Express.

```mermaid
flowchart LR
    Navegador --> Frontend[Frontend Nginx]
    Frontend -->|/api y /uploads| Express[API Express]
    Express --> SQL[SQL Server 2025]
    Express -->|chat y diagnóstico| FastAPI[LÍA FastAPI]
    FastAPI -->|catálogo y agenda| Express
```

## Servicios en Docker Compose

| Servicio | Responsabilidad | Puerto publicado |
| --- | --- | --- |
| `frontend` | Estáticos (HTML, CSS, JS) y proxy `/api` y `/uploads` | `127.0.0.1:${WEB_PORT:-3000}` |
| `backend` | API de negocio Express | Interno `3000` |
| `lia` | Agente FastAPI | Interno `8001` |
| `sql` | SQL Server 2025 | `127.0.0.1:14330` |

Solo el frontend queda accesible desde el navegador; backend y LÍA viven en la red interna de Compose. Express conserva la capacidad de servir los estáticos para el desarrollo local sin contenedores.

El servicio inteligente consulta exclusivamente las operaciones públicas controladas de negocio. La disponibilidad y los importes se obtienen de SQL mediante Express. El agente genera un enlace al formulario. La creación de cita y validación del adelanto permanecen en el módulo de reservas.

## Rutas

| Componente | Operación | Acceso |
| --- | --- | --- |
| Express | POST /api/lia/chat | Mensaje de 1 a 400 caracteres y UUID de sesión |
| Express | GET /api/lia/health | Salud del motor |
| Express | POST /api/lia/lab/chat | Administración |
| Express | GET /api/lia/lab/evaluacion | Administración |
| FastAPI | GET /health | Red interna en Compose |
| FastAPI | POST /chat | Red interna en Compose |
| FastAPI | /lab/chat y /lab/evaluacion | Token interno adicional |

El chat devuelve `respuesta` y un `enlace` opcional con `ruta` y `etiqueta`. El diagnóstico agrega `traza`. Express valida el tamaño y la sesión, limita el tiempo a 22 segundos y devuelve 503 ante fallos del motor. Las herramientas de FastAPI tienen un límite de cinco segundos. La memoria se serializa por sesión y separa laboratorio y chat público. Caduca después de 30 minutos y se pierde al reiniciar FastAPI. El diseño actual requiere una instancia del motor para conservar esa memoria.

## Pipeline

`nlp.py` normaliza acentos y variantes léxicas y extrae restricciones, fechas y horas. El clasificador TF-IDF propone una intención con regresión logística. `objetivo_para` aplica el contexto y prioridades explícitas. `dialogo.py` agrupa y presenta el catálogo. `agente.py` selecciona acciones y coordina herramientas, agenda y respuesta. `decision.py` conserva las reglas, utilidad, Greedy, A*, Mamdani y Sugeno para seleccionar alternativas.

La memoria conserva objetivo, dominio, categoría, identificadores, candidatos mostrados, restricciones, fecha, hora y dato pendiente. La navegación por categorías usa precios exactos y las comparaciones se resuelven directamente. Los algoritmos de utilidad intervienen en recomendaciones sujetas a presupuesto, duración y compatibilidad.

## Datos

Los repositorios son el límite de acceso a SQL. Las citas relacionan cliente, detalles de servicios, pagos, asignación y atención. Los pedidos relacionan productos, cantidades, importes, movimientos y comprobantes. La limpieza demo actualiza un nombre conservando su clave e inserta servicios por nombre con comprobación de existencia. El esquema existente y sus relaciones permanecen en `YulisaSpaDB_Docker_Demo.sql` y `backend/sql`.

## Límites de esta etapa

La clasificación de categorías usa patrones lingüísticos explícitos. Quedan por ampliar el reconocimiento aproximado, las intenciones múltiples formales y el conjunto independiente de conversaciones espontáneas. Los registros estructurados y el tratamiento uniforme de errores de todos los dominios requieren trabajo adicional. Las trazas actuales permiten inspeccionar herramientas y decisiones desde el laboratorio.
