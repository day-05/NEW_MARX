# Auditoría funcional de YulisaSpa

3 de diciembre de 2026 · Rama `desarrollo` · Chrome y SQL Server 2025 de demostración en local.

## Incidencias, causas y correcciones

| Hallazgo | Reproducción o comprobación | Corrección |
| --- | --- | --- |
| La clienta perdía el acceso al carrito al salir de la tienda | Desde Chrome en 390 × 844 se agregó un shampoo, se cerró la bolsa y se abrió Inicio. El control no existía en la portada. [Captura original](bolsa-antes.png) | El botón de tienda queda accesible al desplazarse. La portada, reserva, seguimiento y checkout enlazan a la bolsa y muestran el contador. La bolsa ofrece agregar, quitar, aumentar, reducir y vaciar. |
| La bolsa podía guardar cantidades superiores a las existencias | El control anterior solo limitaba a 99 y consultaba la disponibilidad booleana del producto. | Cada aumento valida la nueva cantidad con la cotización del servidor. Chrome confirmó el rechazo al superar las ocho unidades del aceite del catálogo de prueba. |
| El carrito se compartía entre sesiones del mismo navegador | La implementación anterior usaba una llave única en `localStorage`. | La bolsa de visitante vive en la pestaña y persiste al recargar o cambiar de página. Las cuentas de equipo tienen una bolsa local por cuenta. Chrome comprobó que cerrar sesión devuelve la bolsa de visitante y que las dos cuentas ven selecciones distintas. El carrito antiguo se recupera como bolsa de visita. |
| Las reservas aceptaban precio unitario del formulario y omitían la hora de fin | Revisado en el repositorio de citas. Sin hora final, un cruce podía quedar fuera de la consulta. | El servidor vuelve a leer el precio y la duración de los servicios activos. Guarda la hora final y verifica cruces dentro de una transacción serializada por fecha. La consulta intenta reconstruir la hora final de citas antiguas con sus detalles. |
| La consulta pública por DNI devolvía el registro de la clienta | Revisado en el controlador y la ruta anteriores. | Se restringió la lectura por DNI a administración. El formulario público valida los datos presentados y recibe una autorización de alcance limitado para solicitar la cita. El alta de cita emite otra autorización para el adelanto. Las consultas públicas de agenda devuelven disponibilidad sin enumerar las citas en conflicto. |
| El adelanto aceptaba extensiones del archivo original y podía dejar comprobantes al fallar | Revisado en el middleware de carga y el controlador. | Se limita tamaño y cantidad, se verifica firma y formato de imagen, se usa un nombre aleatorio y se retira el archivo al fallar. Se eliminó el registro de contenido de la carga. SQL admite un solo adelanto vigente por cita. |
| El chat confundía compras, cantidades, alternativas y preguntas de carrito | En la ronda inicial respondieron según expectativa 70 de 85 turnos. Por ejemplo, una consulta de shampoo podía recomendar aceite. [Ronda inicial](lia-antes.json) | Se añadieron variantes peruanas, selección por tipo de producto, ayuda para carrito, memoria de la última recomendación y descarte de alternativas rechazadas. El parser acepta presupuestos al final de una frase con punto. El laboratorio muestra duración y turnos de la prueba, además de los dos conjuntos de evaluación. |

La compra se recorrió con varios artículos, un pedido `D-` y un comprobante simulado. Se consultó su estado por el navegador. La comprobación de tienda en SQL usa una transacción de prueba y verificó su reversión. [Bolsa móvil](bolsa-movil.png) · [Confirmación de compra ficticia](pedido-demo.png)

## Evidencias reproducibles

La ronda final registró **168 verificaciones ejecutadas, 168 aprobadas y 0 fallidas**, con un **100 %** en los casos ejecutados. Las rondas de diagnóstico se conservan por separado. Una verificación puede reunir varias aserciones, como el recorrido completo de compra. [Resumen exportable en JSON](resumen-final.json) · [CSV](resumen-final.csv)

| Grupo de verificación | Ejecutadas | Aprobadas |
| --- | ---: | ---: |
| Conversaciones en Chrome | 85 | 85 |
| Navegación, roles, interfaz y conectividad en Chrome | 24 | 24 |
| Integración del asistente y sus herramientas | 18 | 18 |
| Catálogo, personal y configuración desde administración | 16 | 16 |
| API de reservas y adelantos | 12 | 12 |
| Pruebas unitarias de motor y autenticación | 7 | 7 |
| Caída y recuperación de FastAPI, y persistencia SQL | 3 | 3 |
| Bolsa, compra ficticia y seguimiento en Chrome | 1 | 1 |
| Reserva, aprobación, asignación, atención y boleta en Chrome | 1 | 1 |
| Suite transaccional de tienda | 1 | 1 |

| Evidencia | Alcance |
| --- | --- |
| [Sistema en JSON](sistema.json) · [CSV](sistema.csv) | Casos del sistema en navegador, roles, navegación, buscador, filtros, diálogos, laboratorio, pérdida de conexión y cinco resoluciones. Incluye errores HTTP y excepciones observadas. |
| [Inventario de controles](inventario-controles.json) | Botones, enlaces, campos y selectores capturados por página y estado. Los controles condicionales requieren abrir su vista para aparecer en el inventario. |
| [Carrito](bolsa.json) · [Operaciones administrativas](catalogo-admin.json) | Flujo de compra, altas y edición de servicios, productos y categorías, entrada de stock, desactivación, modificación de cuenta y acceso de una trabajadora y publicación de configuración. |
| [LÍA en JSON](lia-conversaciones.json) · [CSV](lia-conversaciones.csv) | 60 consultas independientes en la interfaz y 10 conversaciones con 25 turnos adicionales. Cada fila incluye pregunta, criterio esperado, respuesta observada, tiempo y veredicto. |
| [Reserva y adelanto por API](reservas-api.json) · [Reserva por navegador](reserva-navegador.json) | Privacidad, validación, tarifa del catálogo, disponibilidad y concurrencia. El recorrido en Chrome cubrió comprobante ficticio, aprobación, asignación, atención y generación de boleta. |
| [Estabilidad](estabilidad.json) | LÍA devolvió un error controlado mientras FastAPI estaba detenido y volvió a responder al restablecerlo. El catálogo conservó sus identificadores, precios y estado de disponibilidad tras reiniciar únicamente el contenedor SQL de YulisaSpa. |
| [V1 reproducida](metricas-v1.json) · [V2 y matrices](../evidencias-ia/metricas.json) | Cuatro modelos, mismas 34 preguntas históricas, más un conjunto separado de 51 preguntas sintéticas evaluado en ambas versiones. El modelo V2 usa 350 ejemplos de entrenamiento. |

Capturas de portada en [1920 × 1080](portada-1920.png), [1366 × 768](portada-1366.png), [768 × 1024](portada-768.png), [390 × 844](portada-390.png) y [360 × 800](portada-360.png). [Laboratorio](laboratorio-qa.png)

[Reserva desde Chrome](reserva-enviada-demo.png) · [Boleta ficticia](boleta-atencion-demo.png)

## Evaluación de LÍA

En V1 hubo confusiones entre horario, ubicación y contacto, entre pedidos y pagos, y entre reservas y cambios de cita. Se amplió la variedad de vocabulario y estructuras, preservando las particiones de evaluación. En ejecución, un pedido explícito de stock o disponibilidad sigue el flujo correspondiente y consulta sus fuentes, aunque la predicción del clasificador sea distinta.

| Regresión logística | Accuracy | F1 macro |
| --- | ---: | ---: |
| V1 en el conjunto histórico | 61,8 % | 0,584 |
| V2 en el conjunto histórico | 79,4 % | 0,788 |
| V1 en el conjunto independiente | 80,4 % | 0,792 |
| V2 en el conjunto independiente | 88,2 % | 0,858 |

El objetivo de superar 85 % se alcanzó en el conjunto independiente sintético. La evaluación histórica quedó por debajo. La auditoría conversacional mide el comportamiento del agente completo con sus herramientas y reglas, y usa criterios funcionales que admiten aclaraciones cuando faltan datos.

La pregunta «¿Qué alternativa me recomiendas?» sin información previa pasó a exigir una aclaración. La ronda inicial registró 70 aciertos con el criterio original. Con el criterio final aplicado a su respuesta guardada, la misma ronda tendría 69. Los dos criterios quedan explícitos en los archivos de evidencia.

## Reproducción

Inicia la base y los servicios siguiendo [RELEVO.md](../../RELEVO.md). Las pruebas de navegador usan Chrome con un perfil nuevo y el protocolo DevTools. La variable `YULISA_DEMO_LOGIN_PASSWORD` se obtiene de la contraseña ficticia ya definida para el entorno.

```powershell
$env:YULISA_DEMO_LOGIN_PASSWORD = Read-Host 'Contraseña ficticia'
node qa/bolsa.cjs --compra-demo
node qa/conversaciones.cjs
node qa/sistema.cjs
node --env-file=backend/.env.demo qa/reserva-browser.cjs
node --env-file=backend/.env.demo qa/catalogo-admin.cjs
node --test backend/tests/auth.unit.cjs
.\.venv\Scripts\python.exe -m unittest discover -s lia-service -v
node backend/tests/lia.integracion.cjs
Push-Location backend
node --env-file=.env.demo tests/reservas.integracion.cjs
node --env-file=.env.demo tests/tienda.integracion.cjs
Pop-Location
```

Para evaluar estabilidad, ejecuta `node qa/estabilidad.cjs --motor-caido` con Express activo y FastAPI detenido, seguido de `--motor-activo` al restablecer FastAPI. Guarda el catálogo con `node qa/estabilidad.cjs --sql-antes`, reinicia solo el servicio SQL del entorno demo y comprueba con `--sql-despues`.

## Archivos de esta auditoría

- Carrito y checkout en `frontend/tienda.html`, `frontend/checkout.html`, `frontend/seguimiento.html`, `frontend/index.html`, `frontend/reservar.html`, `frontend/css/tienda.css`, `frontend/css/estilos.css`, `frontend/js/tienda-comun.js`, `frontend/js/tienda.js`, `frontend/js/checkout.js` y `frontend/js/tienda-seguimiento.js`.
- Reserva y privacidad en `frontend/js/reservar.js`, controladores de citas, clientes y pagos, rutas de clientes y pagos, repositorios de citas y pagos, `backend/src/utils/auth.js` y `backend/src/middlewares/uploadVoucher.js`.
- LÍA y laboratorio en `lia-service/agente.py`, `nlp.py`, `entrenar.py`, el corpus `intenciones-v2.json`, el modelo persistido y `frontend/js/lia.js`, `frontend/js/lia-lab.js` y `frontend/lia-lab.html`.
- Automatización en `qa/`, `backend/tests/reservas.integracion.cjs`, `backend/tests/auth.unit.cjs` y `lia-service/test_motor.py`. Las evidencias y las instrucciones están en `docs/qa/`, `docs/evidencias-ia/`, `PROGRESO.md` y `RELEVO.md`.

## Alcance pendiente

- La evaluación lingüística con mensajes reales anonimizados sigue pendiente. Los 51 ejemplos independientes y las conversaciones del navegador son sintéticos.
- El cobro real por Yape depende de la configuración del estudio. El visitante reserva y compra como invitado. El inicio de sesión probado corresponde a las cuentas de equipo.
- El inventario cubre los estados recorridos. Queda comprobar las variantes de rechazo y reenvío de adelantos de citas desde Chrome, además de recuperación de una autorización de adelanto tras cerrar la pestaña. La suite transaccional sí probó rechazo y reenvío de comprobantes de tienda.
- La protección de la reserva verifica los datos presentados y otorga permisos temporales por operación. Verificar la titularidad con un código de correo requeriría un servicio adicional.
