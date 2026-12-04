# Demostración local

## Preparación

Inicia Docker Desktop. Para una instalación nueva sigue el README y conserva los archivos privados. Para esta instalación ya inicializada ejecuta desde la raíz.

```powershell
$env:WEB_PORT = '3090'
docker compose -p yulisaspa-integracion --env-file .env.demo -f compose.yaml -f compose.tls.yaml --profile completo up -d --wait --wait-timeout 180
```

La configuración HTTPS requiere haber ejecutado `scripts/tls-demo.ps1`. HTTP abre en `http://127.0.0.1:3090/index.html` y HTTPS en `https://127.0.0.1:3443/index.html`. El certificado pertenece a una CA de demostración local. La prueba automatizada valida esa CA explícitamente.

## Recorrido

1. Abre el portal y pide «¿Qué servicios de manicure tienen?». Comprueba nombres e importes con el catálogo de la interfaz.
2. Pide «Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos». Revisa la propuesta y el total acumulado.
3. En una nueva conversación pide «Quiero reservar manicure clásica el 10/01/2030 a las 11:00». La cita demo provoca un cruce. Continúa con «13:30» y abre el formulario desde el enlace de disponibilidad.
4. Entra como administración con `admin@example.test`. La contraseña de esta instalación se encuentra en el archivo privado `.env.qa`.
5. Abre `/lia-lab.html` y repite la combinación del paso 2. Inspecciona TF-IDF, precondiciones, pesos, ranking, reglas y pasos de búsqueda. Separa las trazas operativas de las simulaciones de funciones de pertenencia.
6. Para mostrar titularidad y cambios de una cita usa el portal de `/mis-citas.html`. Administración entrega el código tras comprobar la identidad presencialmente. Consulta, reprograma y cancela solo la cita ficticia autorizada. Abre la auditoría desde el panel administrativo.
7. Para mostrar reservas y pagos completos reproduce la prueba de Chrome siguiente. Usa exclusivamente comprobantes ficticios.

```powershell
$env:YULISA_QA_URL = 'http://127.0.0.1:3090'
$env:YULISA_QA_DIR = '.qa-local/demostracion'
$env:YULISA_QA_DOCKER = '1'
node --env-file=backend/.env.demo --env-file=.env.qa tests/integration/portal-cliente.cjs --auditoria
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/reserva-browser.cjs --auditoria
node --env-file=.env.qa tests/e2e/laboratorio-calculos.cjs
```

Si la sesión de equipo caduca, inicia sesión nuevamente. Si SQL o una API no responde, consulta `docker compose -p yulisaspa-integracion --env-file .env.demo ps` y los registros del servicio afectado. Conserva los volúmenes durante la recuperación. La medición del widget y las pruebas de recuperación están en `tests/e2e/latencia-lia.cjs` y `tests/integration/recuperacion-cierre.ps1`.

## Ejemplos numéricos y técnicas

| Mensaje o control | Qué mostrar |
| --- | --- |
| Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos | Corte y peinado más manicure clásica, S/ 75 y 70 minutos en el catálogo demo. La traza verificada tiene utilidad 0,7160884353741497 |
| Quiero reservar manicure clásica | Objetivo pendiente hasta obtener fecha y hora. La consulta de disponibilidad precede al formulario |
| Recomiéndame algo para cabello seco con S/ 60 | Recomendación de hidratación y explicación de la regla R5 cuando el catálogo mantiene esa opción factible |
| Seleccionar Greedy y después A* | Inspeccionar la frontera y el camino. El nodo inicial para cabello y uñas tiene g=0 y h=7500 céntimos, por los mínimos de 4500 y 3000 |
| Inferencia operativa de presupuesto | Holgura 1−7500/8500=0,117647. El centroide mostrado es aproximadamente 0,2888 |
| Inferencia operativa de tiempo | Holgura 1−70/90=0,222222. Sugeno aporta aproximadamente 0,3333 al criterio de duración |
| Simulador triangular, trapezoidal o gaussiano | Comparación didáctica independiente de las pertenencias triangulares de la decisión operativa |

En la recomendación inicial la señal de disponibilidad tiene valor neutral 0,5 hasta consultar la agenda. La evaluación de restricciones y los precios del catálogo determinan la factibilidad. Los datos pueden variar si otro integrante modifica el catálogo de demostración.

## Administración y tienda

Administración dispone de agenda, productos, stock, pedidos y configuración. La trabajadora accede a sus citas y atenciones según rol. Para reproducir una compra con comprobante ficticio, aprobación, preparación, entrega y seguimiento ejecuta el comando siguiente después de definir las variables del bloque anterior.

```powershell
node --env-file=.env.qa tests/e2e/bolsa.cjs --compra-demo --administrar-demo
```

La ejecución conserva el pedido demo para exponer su historial. El código de verificación del portal de clientes se emite por administración después de comprobar la identidad presencialmente. Las pruebas usan identidades ficticias. Las [capturas finales](evidencias-ia/capturas-finales/README.md) y el [informe de cierre](qa/cierre-definitivo.md) permiten seguir la demostración y sus límites.
