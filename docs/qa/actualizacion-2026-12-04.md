# Actualización local y verificación focalizada

Evaluación del 4 de diciembre de 2026 sobre la base de código `45d85aa`, descargada desde `origin/feature/finalizacion-yulisaspa`. La copia anterior estaba limpia en `d33b513`, con 18 commits de diferencia. La rama local sigue la rama remota. La actualización conserva los archivos privados de entorno.

## Entorno

Demo nueva en el proyecto Compose `yulisaspa-integracion`. SQL utiliza un volumen nuevo e independiente. Se cargaron esquema, catálogo, modalidades y refinamientos ficticios. Se autorizaron las migraciones y los permisos por dominio. Los respaldos de las migraciones 003 y 004 pasaron `RESTORE VERIFYONLY WITH CHECKSUM` y se conservaron en `.qa-local/respaldos`.

## Correcciones locales

- El test de rutas del gateway esperaba Agenda en el backend residual. Se actualizó para verificar Agenda y Clientes en sus destinos independientes.
- Compose carecía de los cuatro montajes SQL que utiliza la instalación del README. Se añadieron con acceso de lectura.
- Se retiró el entrenamiento de los comandos ordinarios de verificación del README. Los modelos existentes se conservaron.

## Resultados nuevos

| Verificación | Resultado |
| --- | --- |
| Python, motor y diálogo | 21 pruebas aprobadas |
| Node, rutas, transporte, catálogo y autorización | 16 pruebas aprobadas |
| Enrutamiento de dominios extraídos | 8 respuestas verificadas |
| Permisos SQL de Clientes, Agenda y backend | Script aprobado |
| Reservas, concurrencia, agenda y pagos | 24 controles aprobados |
| Portal de citas | Alta idempotente, contacto, códigos vencidos o reutilizados, citas propias, reprogramación, cancelación y LÍA comprobados |
| Auditoría | Persistencia, lectura administrativa e inserción sin permiso de edición o borrado comprobadas |
| Chrome, reserva | Adelanto ficticio, aprobación, asignación, atención y boleta comprobados |
| Chrome, laboratorio | 16 términos IDF, tres nodos A*, cuatro gráficas por inferencia y cálculos de centroide/Sugeno comprobados a 1280 y 390 px |
| Seguridad | TLS 1.3 con validación de CA local, JWT de equipo de 1800 segundos, validación NLU y aislamiento de sesiones comprobados |
| Latencia del widget | 20 muestras, 20 respuestas HTTP 200, cero errores, p95 de 106 ms, máximo de 146 ms |

La latencia corresponde a Chrome, loopback y Compose sin carga concurrente. Las métricas históricas del clasificador se conservan. Las nuevas mediciones anteriores corresponden a ejecución e integración.

Las transcripciones, capturas de Chrome, resultados y claves de la instalación están separadas en `.qa-local`. Solo se publican resultados agregados. La contraseña de equipo se genera en `.env.qa`.

## Alcance del cierre

La matriz académica conserva sus limitaciones de comunicación interna, cifrado en reposo y disponibilidad observada. El p95 de esta muestra local no acredita rendimiento bajo carga. El cierre completo del prompt requiere consolidar las capturas definitivas y completar el detalle de trazabilidad solicitado en cada fila de la matriz. Los resultados históricos permanecen identificados por su fecha y alcance.
