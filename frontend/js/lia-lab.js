(() => {
    const vistas = {
        conversaciones: ["Conversaciones", "El chat público funciona con reglas en el navegador. Todavía no registra un historial centralizado."],
        intenciones: ["Intenciones y entidades", "El chat aplica reglas de texto y reconoce términos del catálogo. La evaluación de intenciones y su distribución están pendientes."],
        reglas: ["Reglas activadas", "Las reglas funcionan en el chat de LÍA. Esta vista quedará disponible cuando se instrumente el registro de activaciones."],
        decisiones: ["Decisiones y alternativas", "La búsqueda, la inferencia difusa y el motor de utilidad están pendientes de integración. Todavía no hay decisiones auditables."],
        metricas: ["Métricas de evaluación", "No hay un conjunto de evaluación ejecutado. Los indicadores se mostrarán tras una evaluación reproducible."],
        modelos: ["Modelos de clasificación", "La integración del clasificador y del servicio inteligente está pendiente. El chat actual usa reglas."]
    };
    document.getElementById("lab-vistas").addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-lab]");
        if (!boton) return;
        for (const otro of evento.currentTarget.children) otro.setAttribute("aria-pressed", String(otro === boton));
        const [titulo, texto] = vistas[boton.dataset.lab];
        document.getElementById("lab-titulo").textContent = titulo;
        document.getElementById("lab-estado").textContent = texto;
    });
})();

