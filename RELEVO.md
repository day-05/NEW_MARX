# Relevo de YulisaSpa y LÍA

Cierre técnico académico del 4 de diciembre de 2026. Rama feature/finalizacion-yulisaspa. Base funcional db75434. El bloque c5a556d publica la primera consolidación de matriz y evidencias. El último commit de documentación se identifica con git log -1 y se contrasta con GitHub.

## Estado entregado

Cinco microservicios de aplicación, Auth, Catalog, Agenda, Clientes y LÍA, se ejecutan junto con frontend Nginx, gateway, backend residual y SQL Server 2025. Los nueve contenedores están saludables. Agenda conserva transacciones, bloqueo de fecha y auditoría. El backend residual mantiene pagos, pedidos, consumo de stock, boletas y configuración. Los servicios comparten SQL con cuentas diferenciadas.

La demo se abre en http://127.0.0.1:3090/index.html y https://127.0.0.1:3443/index.html. El laboratorio requiere administración en /lia-lab.html. SQL publica 127.0.0.1:14330. El proyecto Compose es yulisaspa-integracion. El README describe una instalación nueva y la guía de demostración conserva el inicio de esta instalación.

Los archivos .env.demo, backend/.env.demo, .env.qa, certificados y respaldos son privados de cada instalación. Los correos y contraseñas vigentes de las dos cuentas de demostración se consultan en .env.qa; pueden diferir de los valores iniciales de la base. Mantén los volúmenes y esos archivos al reiniciar.

## Evidencia y aceptación

El informe docs/qa/cierre-definitivo.md reúne pruebas, comandos y decisión de cierre. Hay 44 capturas reales indexadas en docs/evidencias-ia/capturas-finales. La matriz detalla los 18 requisitos con resultados y limitaciones. Las evidencias agregadas están en docs/evidencias-ia/cierre-definitivo.

Se verificaron portal, titularidad presencial, reprogramación, cancelación, auditoría, reserva hasta atención y boleta, compra ficticia hasta entrega y seguimiento, fórmulas del laboratorio y coincidencia de once archivos ejecutados. El helper de capturas oculta campos de contraseña, código y clave de seguimiento.

## Límites conservados

RF-04 permanece parcial por la relación de especialidad por servicio y la reserva global. RNF-01 permanece parcial por credencial compartida y canales internos de desarrollo. RNF-02 permanece parcial por cifrado en reposo y TLS interno. RNF-07 requiere observación representativa del objetivo del 99 %. La matriz conserva 14 cumplidos en el alcance ensayado, tres parciales y uno no evaluado.

LÍA conserva V3, sus métricas y algoritmos. La regresión logística alcanza 90,2 % de exactitud y 0,878 de F1 macro en 51 ejemplos sintéticos reservados. La memoria dura 30 minutos y se reinicia con FastAPI. Las escrituras se confirman en formulario o portal autenticado. La verificación de titularidad es presencial con código entregado por el operador.

La demostración está preparada para sustentación con estas limitaciones expresas. El despliegue comercial y la aceptación de requisitos parciales requieren decisiones posteriores.
## Relevo de sincronización — 4 de diciembre de 2026

Inicio `9f37595`, igual a `origin/feature/finalizacion-yulisaspa`; respaldo local `respaldo/local-20261204-9f37595`. El test de bolsa se estabilizó y publicó en `addbf15`. No hay mejoras de LÍA por trasplantar: la rama ya contiene conversación, catálogo, métricas y modelo V3; no ejecutar `entrenar.py` para validar. Proyecto Compose **`yulisaspa-integracion`**: nueve servicios saludables, HTTP 3090, HTTPS 3443, SQL 14330, cuentas internas 3001–3004 y LÍA 8001.

Esta sesión verificó rutas, modelo, permisos, portal, auditoría, reserva, tienda y laboratorio. Matriz: 14/18 cumplidos en demo, tres parciales y uno no evaluado. Resultados privados en `.qa-local/`. Consultar [estado actual](docs/ESTADO_EJECUCION_PROMPT.md), [guía](docs/GUIA_DEMOSTRACION.md) y [pendientes](docs/PROMPT_CONTINUACION.md); las instrucciones de cuatro contenedores más abajo son históricas.
