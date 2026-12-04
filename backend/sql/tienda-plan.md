# Activación de la tienda en YulisaSpaDB

Al 3 de diciembre de 2026, la base tiene stock, imagen por producto, DNI único de clientes y movimientos de inventario. Los pagos y boletas requieren una cita. La configuración no contiene un número ni un QR designado para recibir pagos por Yape.

## Migración aplicada

- [tienda-propuesta.sql](tienda-propuesta.sql) comprueba el nombre de la base y aplica todos los cambios dentro de una transacción. Agrega categorías y una referencia opcional en productos. Agrega pedidos, detalles con precios históricos, intentos de pago, eventos y documentos de venta de tienda.
- Agrega a los movimientos un identificador de pedido opcional. Un movimiento de tienda no corresponde a una cita. Los índices impiden registrar dos salidas o dos reposiciones del mismo producto para el mismo pedido.
- Los catálogos, citas, pagos y boletas existentes conservan sus datos. Las categorías empiezan vacías, los productos históricos quedan sin categoría asignada y los movimientos históricos mantienen su referencia de cita.
- SQL Server verificó el respaldo completo con `RESTORE VERIFYONLY WITH CHECKSUM` antes de ejecutar. La migración solo añade estructuras y conserva los registros previos. El script no contiene cargas de prueba ni actualizaciones masivas.

## Compra y estados

1. El checkout envía ID y cantidad. El servidor toma el precio y el stock actuales y los verifica nuevamente dentro de la transacción de creación, con bloqueos de actualización por producto en orden ascendente de ID. La cotización pública es informativa y no reserva existencias.
2. El backend identifica o registra a la clienta por el DNI único. Si ya existe, vincula su ID y conserva el contacto declarado para el pedido, sin devolver datos previos del padrón ni sobrescribirlos a partir de una visita anónima. El contrato de reservas permanece disponible.
3. En una transacción se crea el pedido pendiente de pago, se registra cada línea y se descuenta el stock vendible, con su movimiento de salida. El número identifica el pedido. Un secreto de seguimiento de al menos 256 bits autoriza la consulta. Se guarda el hash del secreto, se compara en tiempo constante y se limita la frecuencia de consultas. El secreto se envía en un encabezado, fuera de la URL, y la respuesta pública se limita a número, estado, importes y recojo. El cliente reutiliza su clave de idempotencia y su secreto si debe reintentar el envío. El servidor rechaza una clave repetida con un contenido distinto.
4. El comprobante enviado pasa el pedido a pendiente de validación. Usar recepción multipart con límites de tamaño y validar formato real. El archivo queda fuera del directorio público, con nombre de servidor, y se entrega solo al rol administrador por una ruta dedicada. Cada intento es idempotente. Antes de aprobar, administración comprueba transferencia, destino, importe y referencia de operación en Yape. La aprobación registra responsable, crea el documento de venta y cambia a pagado en la misma transacción. El rechazo permite reintentar dentro de un nuevo plazo de pago.
5. Administración cambia pagado a listo para recojo y después a entregado. El pedido que vence pendiente de pago se cancela y repone stock en la misma transacción, con un único movimiento de entrada. Un comprobante pendiente de validación se revisa antes de liberar existencias. En un pedido pagado y sin entregar, la cancelación exige que administración registre un reembolso verificado. Entonces anula el documento y repone stock. La tarea de vencimientos debe ejecutarse periódicamente y antes de crear pedidos cuando existan reservas vencidas.

## Integración prevista

| Operación | Ruta |
|---|---|
| Catálogo público y herramientas futuras de LÍA | `GET /api/tienda/productos?q=…` y `GET /api/tienda/productos/:id` |
| Cotización informativa | `POST /api/tienda/cotizacion` |
| Compras sin cuenta y consulta con secreto | `POST /api/tienda/pedidos` y `GET /api/tienda/pedidos/:numero` |
| Envío de comprobante | `POST /api/tienda/pedidos/:numero/comprobante` |
| Alternativas de producto dentro de un presupuesto en soles | `GET /api/tienda/recomendaciones?presupuesto=…&q=…` |
| Gestión de pedidos y categorías | `/api/tienda/gestion/pedidos` y `/api/tienda/gestion/categorias` con sesión y rol administrador |
| Configuración de Yape e indicadores | `/api/tienda/gestion/yape` y `GET /api/tienda/gestion/indicadores` con sesión y rol administrador |

En administración, la aprobación y el recojo se gestionan en Pedidos de tienda. Las boletas internas y las ventas netas se mantienen separadas de las citas. El documento interno no sustituye una boleta fiscal. La reserva de existencias dura 30 minutos durante el estado pendiente de pago. El proceso de Express revisa vencimientos cada minuto en ejecución normal.

## Configuración local

- En Pedidos de tienda, abre Yape y registra el titular, el número y el QR oficiales. Puedes cargar un archivo JPG, PNG o WEBP o pegar la imagen original en la zona de configuración. El checkout real y la carga de comprobantes se bloquean mientras falte cualquiera de esos datos.
- En localhost, el checkout permite elegir Demostración. Usa el número de pedido con prefijo `D-`, boleta con prefijo `BD-`, un comprobante simulado y un cupo independiente inicial de 20 unidades por producto. Sus pedidos aparecen en la pestaña Demostración y sus importes quedan fuera de los indicadores reales. El QR de texto de demostración no contiene un destino de pago. Los pedidos de práctica aprovechan las tablas existentes, sin migraciones.
- Express guarda la configuración y los comprobantes en `backend/.tienda/`, fuera de las rutas estáticas y de Git. En un despliegue, limita el acceso a esa carpeta a la cuenta del servicio y respáldala aparte. El respaldo de SQL Server conserva referencias y registros.
- Desde `backend`, `node tests/tienda.integracion.cjs` ejecuta el flujo HTTP con SQL Server dentro de una transacción que revierte los registros de prueba. El número, las imágenes y los contactos etiquetados como QA se usan en almacenamiento temporal. Ninguna comprobación realiza una transferencia real.
