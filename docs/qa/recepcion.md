# Validación de la integración

Las pruebas se ejecutaron entre el 3 y el 4 de diciembre de 2026 contra `yulisaspa-integracion`, con siete contenedores, una base SQL de demostración y Chrome local. La línea base recuperada es `d33b513`. Las correcciones del gateway están en `befed83` y el bloque de catálogo, LÍA y permisos SQL está en `fcf7a47`. Este archivo y las pruebas versionadas acompañan los cambios que validan.

| Evidencia | Verificación | Resultado | Uso en el informe |
| --- | --- | --- | --- |
| `catalogo-precios-escritorio.png`, `catalogo-precios-movil.png`, `catalogo-productos-movil.png` | Navegación y precios a 1440 y 390 píxeles | 54 servicios, 36 productos y tres modalidades sin desbordamiento horizontal | Catálogo e interfaz |
| `lia-recepcion.{json,csv}` | LÍA mediante gateway, Express, FastAPI y SQL Server | 100 consultas aisladas y 20 diálogos de dos turnos. 140 de 140 turnos aprobados. Cero coincidencias textuales normalizadas con el entrenamiento | Agente y verificación |
| `medicion-recepcion.json` | Ejecución de cuatro clasificadores | 384 ejemplos de entrenamiento, 34 históricos y 51 sintéticos independientes | Evaluación y matrices de confusión |
| `validacion-recepcion.md` | Modelo PEAS, función de utilidad y trazas | 17 pruebas del motor, incluida comparación de A* con referencia exhaustiva | Diseño del agente |
| `verificar-permisos-demo.sql` | Permisos asignados a las cuentas del motor SQL | Comprobaciones positivas y negativas de Auth, Catalog y backend | Infraestructura y seguridad |
| `microservicios.cjs`, `lia.integracion.cjs`, `servicio-precio.unit.cjs` | API y compatibilidad de precios | 8 resultados de Node aprobados, con 18 mensajes dentro de la suite de LÍA | Integración |
| `reserva-navegador.json`, `reserva-enviada-demo.png`, `boleta-atencion-demo.png` | LÍA, reserva móvil, adelanto ficticio, aprobación, asignación y atención | Cita atendida y boleta emitida. Datos y adjunto de prueba retirados | Gestión y reservas |
| `reservas-api.json`, `bolsa.json` | Reserva y compra con LÍA detenida | 12 comprobaciones de reserva y adelanto. Bolsa, checkout y seguimiento funcionaron. Salud de LÍA respondió 503 | Dependencias de servicios |
| `tienda.integracion.cjs` | Stock, precios, idempotencia, permisos, rechazo, aprobación, cancelación, reembolso y vencimiento | Integración con API y SQL. El rollback dejó sin registros ni adjuntos temporales | Tienda e inventario |
| `pedido-entregado-admin-demo.png`, `pedido-entregado-seguimiento-demo.png` | Checkout móvil, revisión ampliada, preparación, recojo y entrega en escritorio, y seguimiento móvil | Una clave incorrecta impidió ver el pedido. Con la clave correcta se mostró el estado Entregado y su boleta interna. El pedido sigue marcado como demostración | Tienda y seguimiento |
| `sistema.{json,csv}`, `laboratorio-qa.png`, `portada-*.png` | Navegación de visita, administración y trabajadora en cinco resoluciones | 24 de 24 escenarios, cero excepciones JavaScript registradas | Interfaz y roles |
| `catalogo-admin.cjs` | Alta y edición de servicios y productos, stock, personal y configuración | 16 operaciones de administración verificadas en Chrome y SQL | Gestión del estudio |

Las capturas y las transcripciones nuevas se generan localmente en `.qa-local/`. El repositorio incluye las pruebas y las [métricas de modelos](../evidencias-ia/medicion-recepcion.json). Los resultados conversacionales evalúan los casos de esta suite. La evaluación con mensajes reales anonimizados sigue pendiente.

El catálogo detenido devolvió 504 mientras portada y configuración devolvieron 200. La consulta de perfil sin sesión conservó 401. La recuperación dejó los siete contenedores saludables. Las cuentas de ejecución verificadas fueron `yulisa_auth`, `yulisa_catalog` y `yulisa_legacy`.

Al reiniciar el contenedor SQL se conservaron los 54 servicios, los 36 productos y los dos pedidos de demostración entregados. Las consultas de servicios y productos, y la salud de LÍA, respondieron 200 después del reinicio.

## Revisión de las fichas · 4 de diciembre de 2026

El bloque de servicios `42e05a5` unificó categorías y mejoró textos sin cambiar los 54 identificadores, importes, modalidades ni duraciones. En tienda se compararon identificadores, precios, stock e imágenes de 36 productos antes y después de ajustar las fichas en SQL. Las seis fichas sin categoría recibieron una según su uso. Chrome verificó el aviso académico, el detalle sin foto y el recorrido de bolsa a entrega y seguimiento. Las capturas nuevas en `.qa-local/` incluyen `tienda-detalle-sin-foto-movil.png`.

La regresión consolidada sobre `f258b0f` aprobó 8 resultados de Node, 23 mensajes de integración de LÍA, los 140 turnos de la suite de recepción y 24 escenarios de Chrome con cero excepciones JavaScript registradas. Las pruebas nuevamente aprobadas reutilizan los conjuntos de la recepción. [Evidencia de LÍA](../evidencias-ia/validacion-recepcion.md)

## Comandos

Con el [entorno local iniciado](../../README.md), ejecuta desde la raíz del worktree.

```powershell
$env:WEB_PORT = "3090"
$env:YULISA_QA_URL = "http://127.0.0.1:3090"
$env:BASE_URL = $env:YULISA_QA_URL
$env:YULISA_QA_DIR = Join-Path (Get-Location) ".qa-local"
$env:YULISA_QA_DOCKER = "1"
$env:NODE_PATH = (Resolve-Path backend/node_modules).Path
node --env-file=backend/.env.demo --env-file=.env.qa --test tests/integration/microservicios.cjs backend/tests/lia.integracion.cjs services/catalog-service/tests/servicio-precio.unit.cjs
node tests/conversations/recepcion.cjs
node tests/e2e/precios.cjs
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/reserva-browser.cjs
node --env-file=backend/.env.demo --env-file=.env.qa backend/tests/reservas.integracion.cjs
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/bolsa.cjs --compra-demo --administrar-demo
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/sistema.cjs
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/catalogo-admin.cjs
Push-Location backend
node --env-file=.env.demo tests/tienda.integracion.cjs
Pop-Location
```

Para repetir la comprobación de permisos sin modificar registros, ejecuta dentro del SQL aislado.

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo cp database/scripts/verificar-permisos-demo.sql sql:/tmp/verificar-permisos-demo.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -d YulisaSpaDB -f 65001 -i /tmp/verificar-permisos-demo.sql'
```
