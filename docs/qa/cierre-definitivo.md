# Cierre técnico de la demostración académica

Evaluación del 4 de diciembre de 2026. Base funcional `db75434` de `feature/finalizacion-yulisaspa`. Este bloque consolida las evidencias, la trazabilidad y el procedimiento de entrega sobre la arquitectura validada.

## Resultado

La demostración local está preparada para sustentación con las limitaciones declaradas en la matriz. En los recorridos comprobados funcionan cinco microservicios de aplicación, gateway, frontend y backend residual, con SQL Server compartido y permisos por dominio. Los nueve contenedores están saludables. La prueba de versión cotejó 11 huellas SHA-256, incluido el modelo persistido, y los bytes del JavaScript que entrega HTTP.

## Pruebas de este bloque

| Caso | Resultado y evidencia |
| --- | --- |
| Capturas del portal y laboratorio | 31 capturas mediante Chrome y DevTools, con índice de ruta y descripción |
| Diagnóstico de contenedores, versión y auditoría | Tres capturas de informes técnicos generados con resultados reales. La auditoría se contrastó con la API administrativa |
| Compra ficticia | Bolsa, stock, cotización, comprobante simulado, aprobación, preparación, entrega y seguimiento aprobados. El pedido D- se conserva como demostración |
| Portal de clientes y auditoría | Alta idempotente, contacto, códigos vencidos o reutilizados, citas propias, reprogramación, cancelación, permisos y LÍA aprobados |
| Reserva en Chrome y SQL | Reserva, adelanto ficticio, aprobación, asignación, atención y boleta aprobados. Los datos temporales del recorrido se retiraron |
| Laboratorio | 16 términos IDF, tres nodos A*, utilidad, cuatro gráficas por inferencia, centroide y Sugeno contrastados con el motor a 1280 y 390 px |
| Versión ejecutada | Once archivos coincidentes, JavaScript HTTP idéntico y nueve servicios saludables |
| Cifrado en reposo | Consulta actual de sys.databases devuelve is_encrypted=0 para YulisaSpaDB |

Las [41 capturas finales](../evidencias-ia/capturas-finales/README.md) incluyen las vistas adicionales generadas durante compra y reserva. La captura protege campos de contraseña, código y clave de seguimiento. Los registros visibles son ficticios. Los archivos JSON públicos contienen resultados agregados. Credenciales, certificados, respaldos y autorizaciones permanecen en los archivos locales ignorados por Git.

## Evidencia conservada de los bloques anteriores

La actualización del mismo día aprobó 21 pruebas Python, 16 Node, ocho respuestas de enrutamiento, permisos SQL y 24 controles de reserva. La comprobación posterior aprobó 24 escenarios de navegador y 19 turnos focalizados con traza. Estas ejecuciones se conservan como evidencia previa de la misma base funcional. La prueba actual de capturas utilizó el helper de Chrome actualizado para proteger credenciales. [Actualización](actualizacion-2026-12-04.md)

La muestra local de 20 consultas obtuvo 20 respuestas HTTP 200, p95 de 106 ms y máximo de 146 ms. La recuperación midió LÍA en 3,74 s, SQL hasta catálogo en 12,89 s y Express hasta API en 4,32 s. Conservó los 54 servicios y la bitácora. Estos resultados pertenecen al bloque de actualización y no se contabilizan como pruebas nuevas. [Resultados originales](../evidencias-ia/actualizacion-2026-12-04/)

## Alcance y decisión de cierre

La matriz detalla 18 requisitos con archivo, endpoint, prueba, resultado y limitación. Conserva 14 cumplidos en el alcance ensayado, tres parciales y uno sin evaluar para su objetivo final.

- La disponibilidad por colaboradora se consulta, pero la reserva conserva bloqueo global y falta una relación de especialidad por servicio. Se mantiene parcial RF-04 para preservar la garantía transaccional actual.
- Los JWT tienen expiración, firma y ámbitos comprobados. Otros canales Express conservan una credencial interna compartida y HTTP interno. RNF-01 permanece parcial.
- TLS 1.3 está verificado en el borde con CA local. TDE está desactivado y la protección del volumen no está acreditada. RNF-02 permanece parcial. Habilitar TDE requiere custodia de certificados, respaldo protegido y ensayo de restauración.
- El objetivo de 99 % requiere una ventana representativa de operación. RNF-07 permanece sin evaluar. Los reinicios controlados acreditan recuperación.
- LÍA orienta y consulta las API. Las escrituras se confirman en el formulario o en el portal de citas autenticado. La titularidad de la demo depende de verificación presencial y código entregado por un operador.
- Las métricas del modelo V3 son sintéticas. La generalización a conversaciones espontáneas requiere una evaluación adicional.

Estas limitaciones deben exponerse durante la sustentación. No se identificaron errores críticos pendientes en los recorridos ejecutados. La aceptación académica depende de que el curso admita los cumplimientos parciales descritos.

## Reproducción

El README prepara una instalación nueva. La guía de demostración inicia la instalación existente y describe los ejemplos. Para verificar las evidencias de este bloque utiliza lo siguiente con Chrome instalado.

```powershell
$env:YULISA_QA_URL = 'http://127.0.0.1:3090'
$env:YULISA_QA_DIR = '.qa-local/cierre-definitivo'
$env:YULISA_QA_DOCKER = '1'
& .\tests\integration\version-ejecutada.ps1
node --env-file=.env.qa tests/e2e/capturas-finales.cjs
node --env-file=.env.qa tests/e2e/bolsa.cjs --compra-demo --administrar-demo
node --env-file=backend/.env.demo --env-file=.env.qa tests/integration/portal-cliente.cjs --auditoria
node --env-file=.env.qa tests/e2e/capturas-diagnostico.cjs
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/reserva-browser.cjs --auditoria
node --env-file=.env.qa tests/e2e/laboratorio-calculos.cjs
```

La prueba de compra conserva un pedido ficticio y consume las existencias correspondientes. Ejecuta las pruebas de escritura secuencialmente en la base demo. Para publicar las evidencias revisa las capturas y copia únicamente los resultados seleccionados. El índice registra el SHA-256 de cada imagen entregada.
