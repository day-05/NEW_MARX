# Relevo de YulisaSpa y LÍA

La rama `feature/finalizacion-yulisaspa` parte de `d33b513`. El historial y los cambios sin commit se respaldaron antes de crear esta copia. La rama `desarrollo` conserva el trabajo original. El ancestro común es `2673899`. Los bloques publicados del gateway y de catálogo con permisos SQL están en `befed83` y `fcf7a47`.

## Inicio de la demostración

Usa el [arranque local del README](README.md). La copia de integración de este equipo está en `D:\Proyectos\YulisaSpa\.integracion`. El proyecto Compose aislado es `yulisaspa-integracion`. La portada se abre en `http://127.0.0.1:3090/index.html` y SQL Server escucha en `127.0.0.1:14330`. Conserva los archivos `.env.demo` entre arranques. `docker compose stop` conserva los volúmenes.

Entra con `admin@example.test` o `trabajadora@example.test` y la contraseña generada en el archivo local `.env.qa`. El laboratorio se abre en `/lia-lab.html` con administración. `scripts/preparar-permisos-demo.ps1` inicializa las cuentas limitadas de SQL antes de arrancar el perfil completo.

## Dónde continuar

- `frontend/public/` contiene la interfaz que sirve Nginx. El gateway reenvía las API y los adjuntos. Auth gestiona identidad y equipo. Catalog gestiona servicios y productos. [Arquitectura](docs/arquitectura/README.md)
- `backend/src/` conserva los flujos transaccionales de clientes, reservas, pedidos, adelantos y boletas. Las tres cuentas SQL tienen permisos distintos en una misma instancia.
- `lia-service/` contiene la memoria, las herramientas, el procesamiento de español, el entrenamiento y las decisiones. El chat aprobado conserva su presentación. [Evidencia académica](docs/evidencias-ia/validacion-recepcion.md)
- `database/seeds/` contiene el esquema y catálogo ficticios. La demostración tiene 54 servicios, 36 productos y tres modalidades de precio. La tienda admite comprobantes ficticios. El cobro real requiere datos oficiales configurados de forma privada.
- La [guía vigente de QA](docs/qa/recepcion.md) reúne comandos y resultados. El [historial de QA](docs/qa/README.md) contiene verificaciones de etapas anteriores. Para reproducir el caso de agenda usa manicure clásica con el 10 de enero de 2030 a las 11:00 y después consulta las 13:30 en la misma sesión.
- Las verificaciones en Chrome cubren los recorridos completos de cita y compra de demostración. Los registros de tienda con prefijo `D-` y las boletas con prefijo `BD-` quedan disponibles para mostrar la entrega y su historial. Las capturas se guardan localmente en `.qa-local`.
- Las pruebas de LÍA cubren solicitudes ajenas con y sin agenda activa, mensajes ambiguos, cambio a productos, cancelación de la consulta y repetición de aclaraciones. Usa `lia-service/test_conversacion.py` para la regresión localizada y `backend/tests/lia.integracion.cjs` para comprobar las trazas con SQL.
- La normalización de servicios usa `database/seeds/refinar-servicios-demo.sql`. El README aplica este script después de las cargas iniciales. Conserva los identificadores, precios, tiempos y modalidades. La portada indica que el catálogo aislado es académico.
- `database/seeds/refinar-productos-demo.sql` completa categorías y corrige textos de fichas en SQL de demostración. La tienda reutiliza la imagen registrada si existe y distingue visualmente las fichas que requieren una foto y presentación verificadas. Los comandos de prueba de la bolsa y entrega están en la guía de QA.
- La prueba de sustentación `tests/conversations/objetivos-utilidad.cjs` verifica contexto, importes acumulados, stock consultado y traza del laboratorio en Chrome. Los resultados detallados quedan en `.qa-local/lia-objetivos-utilidad.json`. [Evidencia académica](docs/evidencias-ia/validacion-recepcion.md)

## Ejecución de desarrollo

Express y FastAPI también pueden iniciarse en terminales separadas para depurar. Desde `backend/` ejecuta `node --env-file=.env.demo src/app.js`. Desde la raíz y con el entorno virtual del README ejecuta `.venv/Scripts/python.exe -m uvicorn main:app --app-dir lia-service --host 127.0.0.1 --port 8001 --env-file .env.demo --no-access-log`. Ese flujo omite el gateway y conserva su propio almacenamiento de archivos. Para pruebas de integración usa Compose.

## Pendientes

El acceso a `/mis-citas.html` usa correo o teléfono y un código de un solo uso que administración entrega tras comprobar presencialmente la identidad. En la demo se ensayó con identidades ficticias y sin envíos externos. `tests/integration/portal-cliente.cjs` reproduce el recorrido con token de 15 minutos y citas propias.

La auditoría se abre en el detalle de una cita en Agenda. Las transacciones nuevas registran tipo de actor, operación, fecha, estado y resultado en SQL. Aplica primero `004_auditoria_citas_demo.sql` mediante el script del README. La recuperación medida queda en [evidencias](docs/evidencias-ia/recuperacion-cierre.json).

El HTTPS de demostración está en el puerto 3443. `scripts/tls-demo.ps1` genera certificados locales y se verifica con `tests/integration/seguridad-cierre.cjs`. Si expira una sesión de equipo después de 30 minutos, inicia sesión de nuevo. [Alcance de seguridad](docs/SEGURIDAD_CIERRE_LOCAL.md)

El cierre final probó 19 turnos, la verificación de fórmulas en Chrome y el portal con los JWT actualizados. Usa la [información final](docs/INFORMACION_FINAL_INFORME.md) para las URLs y la sustentación y el [estado de cierre](docs/ESTADO_EJECUCION_PROMPT.md) para los pendientes.

El seguimiento añade precondiciones verificables, la sustitución del IDF, normalización de utilidad, navegación por nodo y las cuatro gráficas de Mamdani. Ejecuta `node --env-file=.env.qa tests/e2e/laboratorio-calculos.cjs` contra Compose. Las métricas anteriores permanecen como muestras separadas.

`clientes-service` ya atiende `/api/clientes` y el canje del portal. Antes de iniciar el perfil completo prepara su usuario de SQL demo. La segunda extracción debe mover citas y las operaciones de agenda del portal, conservando pagos y su transacción en Express.

El [encargo prioritario](docs/PROMPT_PRIORITARIO_FINALIZACION.md) verificó contexto, laboratorio y los controles nuevos de agenda. La memoria conserva el total y el saldo de la selección. La prueba focalizada verificó 17 turnos. [Continuación](docs/PROMPT_CONTINUACION.md)

Para mostrar el recorrido del laboratorio, consulta «Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos». Permite inspeccionar los valores operativos de las cuatro técnicas numéricas. Las funciones trapezoidal y gaussiana están en la simulación didáctica independiente.

La agenda de administración permite reprogramar y cancelar. Los requerimientos parciales y no medidos se detallan en la [matriz](docs/MATRIZ_TRAZABILIDAD_REQUERIMIENTOS.md). El [informe técnico](docs/INFORMACION_FINAL_INFORME.md) reúne versiones, resultados y comandos.

La regresión final sobre `f258b0f` aprobó los 140 turnos de LÍA y los 24 escenarios de navegador. Reservas, pedidos y pagos siguen en Express. Las garantías que debe conservar su extracción y el primer corte de solo lectura están en la [arquitectura](docs/arquitectura/README.md). LÍA requiere evaluación con mensajes reales anonimizados. Su memoria caduca a los 30 minutos y se reinicia con FastAPI. El informe original y `todos.zip` siguen pendientes para contrastar el temario.

## Actualización local del 4 de diciembre de 2026

Se recuperaron 18 commits desde d33b513 hasta 45d85aa en feature/finalizacion-yulisaspa. La instalación nueva y autorizada usa yulisaspa-integracion, HTTP 3090, HTTPS 3443 y SQL 14330. Los nueve contenedores quedaron saludables. Se comprobaron Agenda y Clientes por gateway, permisos SQL, 24 controles de reservas y pagos, portal y auditoría, reserva hasta boleta en Chrome, laboratorio a dos anchos y 20 consultas de latencia con p95 de 106 ms. Pasaron 21 pruebas Python y 16 Node. Los modelos se conservaron.

La recuperación de LÍA, SQL y Express conservó los 54 servicios y la bitácora. Las mediciones son locales y sin carga. El estado académico conserva las limitaciones documentadas de cifrado en reposo, comunicación interna y disponibilidad. El cierre integral del prompt continúa pendiente de consolidar las capturas definitivas y ampliar el detalle de cada fila de trazabilidad.

El informe verificable está en docs/qa/actualizacion-2026-12-04.md y la guía de exposición en docs/GUIA_DEMOSTRACION.md. Para continuar, consolida las capturas reales de .qa-local/actualizacion-2026-12-04 tras revisarlas para evitar datos privados y completa la matriz de trazabilidad con archivo, endpoint, caso, resultado y evidencia por requisito. Consulta git log -1 para identificar el commit de esta actualización.
