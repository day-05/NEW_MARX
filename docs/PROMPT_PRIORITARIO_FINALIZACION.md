# FINALIZACIÓN PRIORITARIA DE YULISA SPA Y LÍA

Actúa como ingeniero de software sénior y especialista en sistemas inteligentes.

Necesitamos finalizar nuestro proyecto académico de Sistemas Inteligentes. Disponemos de una cuota limitada de Codex, por lo que debes optimizar el consumo de tokens, evitar exploraciones innecesarias y trabajar directamente sobre los componentes pendientes.

## 1. Recuperación del proyecto

Repositorio: https://github.com/day-05/NEW_MARX

Rama: feature/finalizacion-yulisaspa

Sincroniza la última versión disponible en GitHub, protegiendo previamente cualquier cambio local.

Revisa AGENTS.md, PROGRESO.md, RELEVO.md y los documentos de continuidad existentes.

Identifica los avances realizados por los otros integrantes.

No vuelvas a implementar funcionalidades existentes.

No recorras exhaustivamente todo el repositorio: inspecciona primero la documentación y después únicamente los archivos relacionados con cada tarea.

Mantén el entorno local existente y utiliza Docker según la configuración actual.

## 2. Restricciones

- No reconstruir el proyecto.
- No rediseñar el portal público.
- No modificar innecesariamente la tienda ni los módulos administrativos.
- No cambiar la identidad visual.
- Conservar el avatar original de LÍA.
- No realizar refactorizaciones masivas.
- No incorporar dependencias innecesarias.
- No modificar bases de datos originales.
- No inventar resultados.
- No realizar pagos reales.
- No desplegar en producción.
- No generar manuales universitarios ni conclusiones extensas.
- No repetir pruebas costosas sin justificación.

Es una solución académica ejecutada localmente.

## 3. Prioridad 1: corregir LÍA

Revisa el pipeline existente de PLN, clasificación, extracción de entidades, contexto, objetivos y utilidad.

Corrige especialmente los siguientes problemas observados:

- «Tengo 100 so» se interpreta como modificación o cancelación de citas.
- «Tengo 100 soles» pierde el contexto de productos seleccionados.
- «¿Cuánto gastaría en total?» muestra un catálogo general.
- «¿Tienes otra opción?» vuelve a preguntar la categoría.
- «¿Cuál es el más caro?» pierde la categoría activa.
- «Quiero hacerme las cejas» debe cambiar correctamente el objetivo.
- «Pediquiur» debe reconocer pedicure.
- «Mañana a las tres de la tarde» debe interpretar correctamente fecha y hora.
- «Quiero un shampoo y mascarilla» debe conservar ambos productos durante toda la conversación.
- Las solicitudes fuera del dominio deben manejarse correctamente.

No implementes respuestas fijas para estos ejemplos.

Corrige el mecanismo general de contexto.

Conserva por sesión:

- Objetivo.
- Intención.
- Categoría.
- Productos y servicios.
- Cantidades.
- Presupuesto.
- Preferencias.
- Fecha y hora.
- Última recomendación.
- Total.
- Saldo.
- Alternativas evaluadas.
- Datos pendientes.

Verifica combinaciones reales de servicios y productos, restricciones presupuestales, existencias y disponibilidad.

No reentrenes los clasificadores si el problema puede resolverse mediante una corrección contextual.

Si es necesario reentrenar, conserva una evaluación independiente sin contaminación de datos.

## 4. Prioridad 2: laboratorio de inteligencia artificial

Mejora lia-lab.html utilizando el motor existente.

El laboratorio debe ser visual, interactivo y permitir explicar los procedimientos matemáticos durante la sustentación.

No queremos únicamente resultados finales, tablas estáticas ni JSON.

### 4.1. PLN y aprendizaje supervisado

Mostrar:

- Texto original y normalizado.
- Tokens.
- Entidades.
- Contexto.
- TF-IDF.
- Características relevantes.
- Predicción.
- Intención final.
- Objetivo.

Conservar la comparación de regresión logística, Naive Bayes, SVM lineal y Random Forest.

Mostrar métricas reales, matrices de confusión como mapas de calor y gráficos comparativos.

Permitir inspeccionar los cálculos de clasificación y métricas con valores reales.

No confundir puntuaciones con probabilidades.

### 4.2. Agente basado en objetivos

Mostrar:

- Objetivo identificado.
- Estado inicial.
- Estado deseado.
- Precondiciones.
- Acciones.
- Restricciones.
- Datos faltantes.
- Resultado.

### 4.3. Agente basado en utilidad

Mostrar paso a paso:

- Alternativas reales.
- Restricciones.
- Alternativas descartadas.
- Criterios.
- Valores originales.
- Normalización.
- Pesos.
- Multiplicación de cada valor por su peso.
- Suma ponderada.
- Utilidad final.
- Ranking.
- Alternativa ganadora.

Utilizar la función matemática realmente implementada.

El presupuesto y la disponibilidad deben ser restricciones obligatorias cuando correspondan.

### 4.4. Sistema experto

Mostrar:

- Base de hechos.
- Reglas.
- Condiciones.
- Reglas activadas.
- Reglas descartadas.
- Inferencia.
- Acción resultante.

### 4.5. Greedy y A*

Verificar la implementación existente.

Mostrar:

- Estado inicial.
- Estado objetivo.
- Función heurística.
- Estados generados.
- Restricciones.
- Iteraciones.
- Selección de nodos.
- Camino final.
- Costo.
- Utilidad.
- Tiempo.
- Estados explorados.

Para A*, mostrar g(n), h(n) y f(n), listas abierta y cerrada.

Incluir árboles o grafos dinámicos derivados de la ejecución real y controles para avanzar paso a paso.

Comparar ambos algoritmos utilizando el mismo problema.

No afirmar optimalidad sin justificar las propiedades de la heurística.

### 4.6. Funciones de pertenencia

Incluir gráficas interactivas de:

- Triangular.
- Trapezoidal.
- Gaussiana.

Mostrar:

- Fórmulas.
- Parámetros.
- Universo de discurso.
- Entrada.
- Sustitución numérica.
- Grado de pertenencia.
- Intersecciones.

Distinguir las funciones utilizadas realmente por LÍA de aquellas incorporadas como simulación didáctica.

### 4.7. Mamdani

Mostrar el procedimiento completo:

1. Entradas.
2. Fuzzificación.
3. Grados de pertenencia.
4. Activación de reglas.
5. Operadores.
6. Implicación.
7. Recorte o modificación de funciones de salida.
8. Agregación.
9. Defuzzificación.
10. Cálculo del centroide.
11. Resultado e interpretación.

Representar gráficamente cada etapa y mostrar las sustituciones numéricas reales.

### 4.8. Sugeno

Mostrar:

1. Entradas.
2. Fuzzificación.
3. Reglas activadas.
4. Fuerzas de activación.
5. Consecuentes.
6. Productos ponderados.
7. Numerador.
8. Denominador.
9. Resultado final.
10. Interpretación.

Identificar si se utiliza Sugeno de orden cero o primer orden.

### 4.9. Comparación y demostración integral

Permitir comparar Mamdani y Sugeno con entradas equivalentes.

Permitir modificar valores y recalcular.

Implementar un recorrido visual desde la consulta original hasta la respuesta de LÍA.

No fuerces todas las técnicas en cada consulta.

Diferencia claramente las técnicas utilizadas por el agente operativo y las simulaciones didácticas.

Todos los cálculos deben ser reales y reproducibles.

Reutiliza componentes, gráficas y endpoints existentes para reducir trabajo.

## 5. Prioridad 3: requerimientos originales

Verifica los siguientes requerimientos y corrige los incumplimientos críticos.

Funcionales:

- MS-RF-01: catálogo completo de servicios.
- MS-RF-02: filtros por categoría y precio.
- MS-RF-03: combinaciones de servicios dentro del presupuesto.
- MS-RF-04: disponibilidad por colaborador y servicio.
- MS-RF-05: registro de citas sin colisiones.
- MS-RF-06: reprogramación con revalidación de disponibilidad.
- MS-RF-07: cancelación de citas.
- MS-RF-08: identificación de clientes recurrentes por teléfono o correo.
- MS-RF-09: registro de nuevos clientes.
- MS-RF-10: procesamiento de texto y respuestas coherentes.
- MS-RF-11: contexto durante la sesión activa.

No funcionales:

- MS-RNF-01: JWT de vida corta para comunicación autorizada.
- MS-RNF-02: TLS y cifrado en reposo de datos personales.
- MS-RNF-03: prevención transaccional de reservas duplicadas.
- MS-RNF-04: 95 % de consultas del widget respondidas en máximo tres segundos.
- MS-RNF-05: sanitización y validación de entradas.
- MS-RNF-06: auditoría de creación, modificación y cancelación de citas.
- MS-RNF-07: disponibilidad objetivo del 99 % durante el horario de atención.

Verifica especialmente reprogramación, cancelación, clientes y contexto.

No permitas consultar, modificar o cancelar citas ajenas únicamente conociendo un DNI, teléfono o correo.

Comprueba las responsabilidades originales de Servicios, Agenda/Citas y Clientes.

No emprendas una migración masiva de arquitectura. Si algún componente no cumple el diseño de microservicios comprometido, identifica el cambio mínimo necesario y documenta lo pendiente.

Para rendimiento, mide latencia de extremo a extremo y porcentaje de consultas dentro de tres segundos.

No declares cumplimiento de TLS, cifrado o disponibilidad del 99 % sin evidencia.

Crea una matriz de trazabilidad en docs/MATRIZ_TRAZABILIDAD_REQUERIMIENTOS.md con los 18 requerimientos, implementación, pruebas, evidencias y estado real.

## 6. Prioridad 4: pruebas y evidencias

Reutiliza los scripts de pruebas existentes.

Ejecuta pruebas enfocadas en los componentes modificados y regresiones críticas.

Verifica:

- Conversaciones de múltiples turnos.
- Presupuestos.
- Combinaciones.
- Cambios de contexto.
- Objetivos.
- Utilidad.
- Reglas.
- Greedy.
- A*.
- Mamdani.
- Sugeno.
- Reservas.
- Seguridad.
- Integración.
- Laboratorio.

Comprueba en navegador que las interfaces modificadas funcionan.

Guarda evidencias reales en docs/evidencias-ia/.

No generes grandes cantidades de capturas repetitivas.

Registra los resultados de manera concisa y reproducible.

## 7. Información técnica para el informe

Actualiza docs/INFORMACION_FINAL_INFORME.md.

Incluye únicamente información técnica verificable:

- Arquitectura real.
- Microservicios y endpoints.
- Tecnologías y versiones.
- Dataset.
- Modelos.
- Métricas.
- Fórmulas implementadas.
- Pesos de utilidad.
- Restricciones.
- Reglas.
- Funciones heurísticas.
- Funciones de pertenencia y parámetros.
- Procedimientos Mamdani y Sugeno.
- Resultados de pruebas.
- Cumplimiento de requerimientos.
- Limitaciones.
- Comandos de ejecución.
- Rutas del laboratorio y sus secciones.

No redactes capítulos académicos extensos. Otro asistente se encargará del informe, las diapositivas y el libreto.

## 8. Publicación continua en GitHub

Tienes autorización explícita para realizar commits y push en feature/finalizacion-yulisaspa.

Después de cada bloque funcional verificado:

- Guarda los cambios.
- Ejecuta pruebas relevantes.
- Actualiza PROGRESO.md y RELEVO.md.
- Crea un commit descriptivo.
- Realiza push.
- Verifica que se haya publicado correctamente.

No esperes hasta terminar todo.

No publiques secretos, archivos .env, datos personales, node_modules, entornos virtuales ni respaldos sensibles.

No modifiques main ni desarrollo.

No utilices force push.

## 9. Continuidad ante agotamiento de cuota

Crea o actualiza:

- docs/PROMPT_PRIORITARIO_FINALIZACION.md
- docs/ESTADO_EJECUCION_PROMPT.md
- docs/PROMPT_CONTINUACION.md

Registra el avance utilizando la numeración de este prompt prioritario.

Si existe un prompt maestro anterior, consérvalo y distingue ambas numeraciones.

Después de cada actividad importante registra:

- Sección y subsección.
- Estado.
- Archivos modificados.
- Pruebas.
- Pendientes.
- Último commit.
- Próxima acción exacta.

No esperes a detectar que se agota la cuota, porque la sesión podría interrumpirse inesperadamente.

Mantén actualizado el prompt de continuación para que otro integrante pueda retomar el trabajo sin repetir tareas.

## 10. Optimización obligatoria de recursos

Trabaja directamente sobre el código.

Evita:

- Planes excesivamente largos.
- Explicaciones repetitivas.
- Lecturas reiteradas de archivos.
- Reescrituras completas innecesarias.
- Cambios cosméticos sin valor académico.
- Documentación redundante.
- Pruebas duplicadas.
- Nuevas funcionalidades fuera del alcance.

Utiliza búsquedas específicas en el código y modifica únicamente lo necesario.

Prioriza en este orden:

1. Corrección conversacional de LÍA.
2. Objetivos y utilidad.
3. Laboratorio matemático.
4. Requerimientos originales.
5. Pruebas y evidencias.
6. Documentación técnica.

Si una deficiencia de seguridad o estabilidad impide continuar, resuélvela antes de avanzar.

No declares terminado algo que no se haya verificado.

Comienza ahora sincronizando el repositorio y revisando el último avance. Implementa las mejoras por bloques, prueba y publica continuamente. No te limites a elaborar un plan.