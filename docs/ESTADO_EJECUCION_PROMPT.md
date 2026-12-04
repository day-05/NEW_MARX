# Estado del encargo prioritario

Numeración de [PROMPT_PRIORITARIO_FINALIZACION.md](PROMPT_PRIORITARIO_FINALIZACION.md). Los informes anteriores conservan su propia numeración.

| Secciones | Estado | Archivos y verificación | Próxima acción |
| --- | --- | --- | --- |
| 1 y 2 | Verificadas | La rama estaba limpia y `fetch` confirmó `1197ee2`. Se usa el Compose aislado. | Mantener la copia de integración. |
| 3 | Verificada | `lia-service/agente.py`, `nlp.py` y `tests/conversations/objetivos-utilidad.cjs`. 20 pruebas Python, 17 turnos con SQL demo y traza en Chrome. | Mantener la cobertura al cambiar el laboratorio. |
| 4.1–4.9 | Verificadas con alcance | `laboratorio.py`, `decision.py` y `lia-lab.*`. Seis pruebas del motor y 17 turnos. Chrome validó TF-IDF, búsqueda por pasos, centroide, Sugeno, controles y matriz. | Mantener separadas la traza real y la simulación. |
| 5–7 | Pendientes | Los ensayos previos están en `docs/qa/`. | Clasificar los 18 requisitos y medir latencia. |
| 8 y 9 | Activas | Conversación publicada en `f9218db`. | Verificar y publicar cada bloque; actualizar el relevo. |
