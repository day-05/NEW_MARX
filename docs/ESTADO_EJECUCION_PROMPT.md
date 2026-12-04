# Estado del encargo prioritario

Numeración de [PROMPT_PRIORITARIO_FINALIZACION.md](PROMPT_PRIORITARIO_FINALIZACION.md). Los informes anteriores conservan su propia numeración.

| Secciones | Estado | Archivos y verificación | Próxima acción |
| --- | --- | --- | --- |
| 1 y 2 | Verificadas | La rama estaba limpia y `fetch` confirmó `1197ee2`. Se usa el Compose aislado. | Mantener la copia de integración. |
| 3 | Verificada | `lia-service/agente.py`, `nlp.py` y `tests/conversations/objetivos-utilidad.cjs`. 20 pruebas Python, 17 turnos con SQL demo y traza en Chrome. | Mantener la cobertura al cambiar el laboratorio. |
| 4.1–4.9 | Pendientes | El laboratorio previo ya muestra trazas JSON y evaluación. | Convertir trazas reales en cálculos y controles interactivos. |
| 5–7 | Pendientes | Los ensayos previos están en `docs/qa/`. | Clasificar los 18 requisitos y medir latencia. |
| 8 y 9 | Activas | Base remota `1197ee2`. | Verificar y publicar cada bloque; actualizar el relevo. |
