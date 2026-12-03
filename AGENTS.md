# PROYECTO YULISASPA — LÍA

## 1. Objetivo general

Desarrollar un sistema web de gestión de un estudio de estética y belleza con una experiencia visual premium y un agente inteligente híbrido basado en objetivos y utilidad, como proyecto universitario de Sistemas Inteligentes.

## 2. Entorno técnico

- Directorio: `D:\Proyectos\YulisaSpa`.
- Rama de trabajo: `desarrollo`.
- Commit inicial protegido: `65aefc3`.
- Frontend: HTML, CSS y JavaScript.
- Backend existente: Node.js y Express.
- Base de datos: SQL Server, `YulisaSpaDB`.
- Núcleo inteligente propuesto: Python y FastAPI.
- Conservar la arquitectura existente cuando sea funcional.
- Priorizar soluciones simples, verificables y mantenibles.

## 3. Identidad visual

- Experiencia boutique, exclusiva, íntima, elegante y femenina.
- Evitar diseños genéricos de plantillas comerciales.
- Utilizar jerarquía tipográfica editorial y variedad tipográfica coherente.
- Incorporar el logotipo y la identidad visual original cuando se proporcionen los recursos.
- Utilizar fotografías reales del establecimiento y sus tratamientos.
- No sustituir fotografías reales por imágenes genéricas sin autorización.
- Incorporar el avatar personalizado de LÍA.
- Diseño adaptable a dispositivos móviles.
- Animaciones discretas y elegantes.
- Evitar exceso de tarjetas, bordes, degradados y sombras.
- Comunicar una experiencia personalizada y premium, no un salón económico.
- Incorporar las cortesías del establecimiento: wifi, café, té, agua y snacks.

## 4. Funcionalidades que deben conservarse

- Catálogo dinámico de servicios.
- Catálogo de productos.
- Reservas y consulta de disponibilidad.
- Registro y búsqueda de clientes.
- Gestión de citas.
- Pagos y adelantos.
- Gestión de trabajadores.
- Inventario.
- Atención.
- Boletas.
- Autenticación y roles.
- Configuración del establecimiento.

## 5. Agente inteligente LÍA

LÍA debe ser un agente híbrido basado en objetivos y utilidad, no solamente un chatbot de reglas.

Debe incorporar progresivamente:

- Procesamiento del lenguaje natural en español.
- Normalización y extracción de entidades.
- Dataset de intenciones.
- Representación TF-IDF.
- Regresión logística como clasificador principal inicial.
- Comparación experimental con Naive Bayes, SVM y Random Forest.
- Redes neuronales y Transformers únicamente si el tiempo y los recursos lo permiten.
- Métricas reales de evaluación.
- Memoria y estado conversacional.
- Identificación y planificación de objetivos.
- Base de conocimiento y sistema experto.
- Búsqueda heurística Greedy y A* sobre un problema de estados correctamente definido.
- Inferencia difusa Mamdani y Sugeno.
- Motor de utilidad.
- Herramientas para consultar servicios, horarios y disponibilidad real.
- Integración con el flujo existente de reservas.

No basta con mencionar algoritmos en la documentación: cada algoritmo declarado como implementado debe contar con código funcional y pruebas.

## 6. Función de utilidad

El agente debe generar alternativas factibles, aplicar restricciones y seleccionar la alternativa que maximice la utilidad.

Restricción presupuestal obligatoria cuando el cliente indique un presupuesto:

`Costo acumulado de los servicios <= presupuesto disponible`.

La utilidad podrá considerar adecuación a la necesidad, preferencias, presupuesto, duración y disponibilidad.

Los criterios deben normalizarse, los pesos deben documentarse y las decisiones deben poder explicarse.

No inventar disponibilidad, precios, resultados de modelos ni confirmaciones de citas.

Distinguir entre horario disponible, solicitud registrada y cita confirmada después de validar el pago.

## 7. Integración técnica

Mantener Express como puerta de entrada del frontend.

Implementar progresivamente `POST /api/lia/chat` y un servicio inteligente independiente en FastAPI.

El agente consultará las operaciones reales del negocio mediante herramientas controladas.

No duplicar innecesariamente la lógica empresarial ni permitir acceso arbitrario a SQL desde el agente.

Conservar el formulario de reserva existente como mecanismo inicial de registro y pago.

## 8. LÍA AI Lab

Crear posteriormente un laboratorio académico que permita visualizar:

- Intenciones y entidades detectadas.
- Objetivo seleccionado.
- Estado conversacional.
- Modelos de clasificación y métricas reales.
- Reglas activadas.
- Estados explorados por algoritmos de búsqueda.
- Inferencia difusa.
- Alternativas evaluadas.
- Restricciones y cálculo de utilidad.
- Alternativa seleccionada.
- Herramientas ejecutadas y resultados.

Diferenciar claramente datos de demostración, resultados reales y componentes pendientes.

## 9. Seguridad y restricciones

- No modificar el proyecto original SalonBelleza.
- No modificar la base de datos SalonBellezaDB.
- No exponer archivos `.env`, credenciales ni vouchers.
- No publicar el repositorio.
- No eliminar funcionalidades existentes sin autorización.
- No ejecutar operaciones destructivas.
- No instalar dependencias globales innecesarias.
- Corregir progresivamente los riesgos de autenticación, autorización, privacidad e integridad identificados en la auditoría.
- No exponer la aplicación públicamente mientras existan riesgos críticos.
- Validar los precios y la disponibilidad en el servidor.
- Solicitar autorización antes de migraciones de base de datos.

## 10. Metodología de desarrollo

- Plazo total disponible: 15 horas.
- Trabajar por módulos funcionales.
- Evitar refactorizaciones masivas innecesarias.
- Mantener compatibilidad con las funcionalidades existentes.
- Ejecutar pruebas después de cada modificación relevante.
- Actualizar `PROGRESO.md` con avances, archivos modificados, pruebas, riesgos y pendientes.
- No afirmar que una funcionalidad funciona si no fue verificada.
- No realizar commits automáticamente sin autorización.
