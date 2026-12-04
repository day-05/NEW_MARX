(() => {
    const elemento = (id) => document.getElementById("lab-" + id);
    const formulario = elemento("formulario");
    const salida = elemento("respuesta");
    let sesion = crypto.randomUUID();

    const escribir = (id, datos) => {
        elemento(id).textContent = datos == null ? "Sin resultado en este turno." : JSON.stringify(datos, null, 2);
    };

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const mensaje = elemento("mensaje").value.trim();
        if (!mensaje) return;
        for (const control of formulario.elements) control.disabled = true;
        salida.textContent = "Consultando LÍA…";
        try {
            const datos = await Equipo.api("lia/lab/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mensaje, sesion })
            });
            const t = datos.traza;
            salida.textContent = datos.respuesta;
            escribir("nlp", { mensaje: t.mensaje, normalizado: t.normalizado, intencion: t.intencion,
                confianza: t.confianza, entidades: t.entidades, memoria: t.memoria });
            escribir("plan", { objetivo: t.objetivo, pasos: t.plan, herramientas: t.herramientas, tiempo_ms: t.tiempo_ms });
            escribir("utilidad", t.pesos && { pesos: t.pesos, seleccion: t.seleccion, alternativas: t.alternativas });
            escribir("busqueda", t.busquedas?.length ? t.busquedas : null);
            escribir("difusa", t.seleccion?.difusa);
            const turno = document.createElement("li");
            turno.textContent = `${t.mensaje} · ${t.objetivo} · ${t.tiempo_ms} ms`;
            elemento("historial").append(turno);
            if (elemento("historial").children.length > 30) elemento("historial").firstElementChild.remove();
            elemento("traza").hidden = false;
            elemento("mensaje").value = "";
        } catch (error) {
            salida.textContent = error.message;
            elemento("traza").hidden = true;
        } finally {
            for (const control of formulario.elements) control.disabled = false;
            elemento("mensaje").focus();
        }
    });

    elemento("reiniciar").addEventListener("click", () => {
        sesion = crypto.randomUUID();
        elemento("historial").replaceChildren();
        elemento("traza").hidden = true;
        salida.textContent = "Nueva conversación iniciada.";
        elemento("mensaje").focus();
    });

    function tabla(contenedor, cabeceras, filas, titulo) {
        const tabla = document.createElement("table");
        tabla.createCaption().textContent = titulo;
        const cabecera = tabla.createTHead().insertRow();
        for (const etiqueta of cabeceras) {
            const celda = document.createElement("th");
            celda.scope = "col";
            celda.textContent = etiqueta;
            cabecera.append(celda);
        }
        const cuerpo = tabla.createTBody();
        for (const [etiqueta, ...valores] of filas) {
            const fila = cuerpo.insertRow();
            const encabezado = document.createElement("th");
            encabezado.scope = "row";
            encabezado.textContent = etiqueta;
            fila.append(encabezado);
            for (const valor of valores) fila.insertCell().textContent = valor;
        }
        contenedor.replaceChildren(tabla);
    }

    function graficar(puntos) {
        const nodo = (nombre) => document.createElementNS("http://www.w3.org/2000/svg", nombre);
        const grafico = nodo("svg");
        grafico.setAttribute("viewBox", "0 0 300 116");
        grafico.setAttribute("role", "img");
        grafico.setAttribute("aria-label", "Pertenencia triangular de la holgura justa, moderada y amplia.");
        ["#875935", "#425e46", "#865075"].forEach((color, serie) => {
            const curva = nodo("polyline");
            curva.setAttribute("points", puntos.map((p) => [10 + p.x * 280, 105 - p.grados[serie] * 92].join(",")).join(" "));
            curva.setAttribute("stroke", color);
            curva.setAttribute("stroke-width", "2");
            curva.setAttribute("fill", "none");
            grafico.append(curva);
        });
        const leyenda = document.createElement("p");
        leyenda.textContent = "Marrón · Justa  |  Verde · Moderada  |  Morado · Amplia";
        elemento("curvas").replaceChildren(grafico, leyenda);
    }

    Equipo.api("lia/lab/evaluacion").then(({ evaluacion, reglas, membresias }) => {
        elemento("evaluacion-estado").textContent =
            `${evaluacion.entrenamiento} ejemplos de entrenamiento. Prueba histórica: ${evaluacion.prueba}. Independiente: ${evaluacion.prueba_independiente || "—"}.`;
        const decimales = (valor) => Number(valor).toFixed(3);
        const selector = elemento("modelo");
        const conjunto = elemento("conjunto");
        conjunto.disabled = !evaluacion.prueba_independiente;
        for (const nombre of Object.keys(evaluacion.modelos)) selector.add(new Option(nombre, nombre));
        const mostrarModelo = () => {
            const seleccionado = evaluacion.modelos[selector.value];
            const modelo = conjunto.value === "independiente" ? seleccionado.independiente : seleccionado;
            tabla(elemento("metricas"), ["Modelo", "Accuracy", "F1 macro", "Entrenamiento (ms)", "Inferencia (ms/mensaje)"],
                Object.entries(evaluacion.modelos).map(([nombre, m]) => {
                    const e = conjunto.value === "independiente" ? m.independiente : m;
                    return [nombre, ...[e.accuracy, e.f1_macro, m.entrenamiento_ms, e.inferencia_ms_por_mensaje].map(decimales)];
                }), "Resultados del conjunto " + conjunto.value);
            tabla(elemento("matriz"), ["Real / predicha", ...evaluacion.etiquetas],
                modelo.matriz.map((fila, i) => [evaluacion.etiquetas[i], ...fila]), "Matriz de confusión de " + selector.value);
            escribir("predicciones", { f1_macro_cv: seleccionado.f1_macro_cv, por_clase: modelo.por_clase,
                predicciones: modelo.predicciones });
        };
        selector.addEventListener("change", mostrarModelo);
        conjunto.addEventListener("change", mostrarModelo);
        mostrarModelo();
        elemento("detalle-modelo").hidden = false;
        escribir("reglas", reglas);
        graficar(membresias);
    }).catch((error) => { elemento("evaluacion-estado").textContent = error.message; });
})();
