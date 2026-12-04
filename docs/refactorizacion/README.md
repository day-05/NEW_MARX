# Refactorización de LÍA · 3 de diciembre de 2026

Este informe cubre la iteración centrada en la conversación real de LÍA. No
describe una reescritura total del repositorio: la arquitectura Express +
FastAPI + SQL Server ya estaba documentada y se conservó.

## Alcance verificado

| Área | Estado |
|---|---|
| Reproducción de la conversación con el modelo real | Hecho (harness offline) |
| Saludo combinado con una consulta | Corregido |
| Ambigüedad «uñas» sin manos/pies | Corregido: pide aclaración y muestra ambas categorías |
| Preguntas repetidas en la reserva | Corregido: reconoce lo ya elegido («Sigo con…») |
| Hora fuera de horario (11 pm) | Ya funcionaba; cubierto con prueba |
| Fechas y horas coloquiales (3 de la tarde, 3 pm) | Ya funcionaba; cubierto con prueba |
| Catálogo «botox mujer 66666666» | Ya cubierto por `database/depurar-catalogo-demo.sql` |
| Archivo duplicado `tienda.integracion(1).cjs` | Eliminado (idéntico al original) |

## Cómo se reprodujo

Se ejecutó el modelo `modelo.joblib` real con un catálogo demo simulado, sin
Docker, sobre los 15 turnos del informe. La transcripción queda en
[`conversacion-offline-2026-12-03.json`](conversacion-offline-2026-12-03.json).
Los archivos `conversacion-antes.json` y `conversacion-despues.json` son
evidencia histórica de navegador y son anteriores a esta iteración.

## Antes y después (turnos clave)

**«Hola, buenos días, ¿para las uñas?»**

- Antes: `Manicure y uñas · • Manicure clásica …` (ignoraba el saludo y elegía
  manos sin preguntar).
- Después: `¡Buenos días! Tenemos servicios de manicure y pedicure. ¿Buscas un
  tratamiento para las manos o para los pies?` y lista ambas categorías.

**«Para las uñas.»**

- Antes: repetía solo manicure.
- Después: `Estas son las opciones de manicure y pedicure.` y lista ambas.

**«Para las uñas del pie.»** (tras pedir fecha)

- Antes: repetía la misma pregunta de fecha.
- Después: `Sigo con Pedicure spa. ¿Para qué día la quieres?`

**«Sí, quiero para pediquiur.»**

- Antes y después: reconoce `pedicure` por normalización y muestra el servicio.

**«¿Tiene libre a las 11 pm?»**

- Antes y después: `Esa hora queda fuera del horario publicado (09:00 - 20:00).`

## Archivos modificados

- `lia-service/dialogo.py`: nueva detección `ambigua_manos_pies`.
- `lia-service/agente.py`: saludo según la hora en el primer turno, aclaración
  manos/pies y respuesta que reconoce lo ya elegido.
- `lia-service/test_dialogo.py`: prueba de ambigüedad.
- `lia-service/test_conversacion.py`: regresión de la conversación completa.
- `docs/refactorizacion/conversacion-offline-2026-12-03.json`: transcripción.

## Archivos eliminados

- `backend/tests/tienda.integracion(1).cjs`: copia byte a byte de
  `tienda.integracion.cjs` (mismo SHA-256). No era una migración ni evidencia.

## Pruebas ejecutadas

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s lia-service -v
.\.venv\Scripts\python.exe -m compileall -q lia-service
```

Resultado: **15 pruebas OK** (motor, diálogo y conversación) y compilación
correcta.

## Pendientes honestos

- La suite de navegador `qa/dialogo-categorias.cjs` (100 consultas, 20
  conversaciones) no se ejecutó en esta sesión porque requiere Chrome y los
  servicios Express/FastAPI activos.
- No se reentrenó el clasificador ni se superó el 90 % de accuracy. Las
  métricas anteriores (88,2 % / 0,858) siguen siendo las últimas verificadas.
- No se dividieron dominios en microservicios adicionales: el tamaño del
  proyecto no lo justifica. Express sigue siendo la puerta de entrada y
  FastAPI el servicio de inteligencia.
