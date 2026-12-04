(() => {
    const elemento = (id) => document.getElementById("lab-" + id);
    const formulario = elemento("formulario");
    const salida = elemento("respuesta");
    const { dom, f, arbol, inferencia, simulador } = LabMatematica;
    let sesion = crypto.randomUUID();
    let reglasVigentes = {};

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
            mostrarRecorrido(t);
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

    function tabla(contenedor, cabeceras, filas, titulo, calor = false) {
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
        const maximo = calor ? Math.max(1, ...filas.map(fila => Math.max(...fila.slice(1)))) : 1;
        for (const [etiqueta, ...valores] of filas) {
            const fila = cuerpo.insertRow();
            const encabezado = document.createElement("th");
            encabezado.scope = "row";
            encabezado.textContent = etiqueta;
            fila.append(encabezado);
            for (const valor of valores) {
                const celda = fila.insertCell();
                celda.textContent = valor;
                if (calor) celda.style.backgroundColor = `rgba(168, 110, 51, ${.7 * valor / maximo})`;
            }
        }
        contenedor.replaceChildren(tabla);
    }

    function mostrarRecorrido(t) {
        const etapas = [];
        function etapa(titulo) {
            const panel = dom("section");
            panel.className = "lab-etapa";
            panel.append(dom("h3", titulo));
            etapas.push(panel);
            return panel;
        }
        function presentar(panel, datos) {
            const lista = dom("dl");
            for (const [k, valor] of Object.entries(datos)) {
                lista.append(dom("dt", k), dom("dd", typeof valor === "string" ? valor : JSON.stringify(valor ?? "—")));
            }
            panel.append(lista);
        }
        function grilla(panel, cabeceras, filas, titulo) {
            const marco = dom("div");
            marco.className = "lab-desplazable";
            tabla(marco, cabeceras, filas, titulo);
            panel.append(marco);
        }
        const pln = etapa("PLN y clasificación");
        const c = t.clasificacion;
        presentar(pln, { Original: t.mensaje, Normalizado: t.normalizado, Tokens: c?.tokens, Entidades: t.entidades,
            "Resolución del catálogo activo": t.resolucion_catalogo,
            Predicción: t.intencion, "Intención final por contexto": t.intencion_final, Contexto: t.memoria });
        if (c) {
            const principales = c.caracteristicas;
            pln.append(dom("p", "TF-IDF = frecuencia del término × IDF aprendido / norma L2. Cada rama de palabras o caracteres tiene su propia norma."));
            if (c.documentos_idf) pln.append(dom("p", `IDF suavizado = ln((1+N)/(1+DF)) + 1. N=${c.documentos_idf}. DF se obtiene del IDF persistido.`));
            grilla(pln, ["Característica", "IDF suavizado", "TF × IDF / L2", "TF-IDF", "Coeficiente", "Aporte"], principales.map(a =>
                [a.termino, a.df == null ? f(a.idf) : `ln(${1 + c.documentos_idf}/${1 + a.df}) + 1 = ${f(a.idf)}`,
                    `${a.tf} × ${f(a.idf)} / ${f(a.norma)}`, f(a.tfidf), f(a.coeficiente), f(a.aporte)]),
                `Mayores aportes de ${c.activas} características activas`);
            pln.append(dom("p", `Puntuación de la clase predicha = intercepto + Σ TF-IDF·coeficiente = ${f(c.intercepto)} + ${f(c.suma_aportes)} = ${f(c.intercepto + c.suma_aportes)}.`));
            const mayor = Math.max(...c.clases.map(a => a.puntuacion));
            const numerador = Math.exp(c.clases.find(a => a.intencion === t.intencion).puntuacion - mayor);
            const denominador = c.clases.reduce((s, a) => s + Math.exp(a.puntuacion - mayor), 0);
            pln.append(dom("p", `Softmax de la clase predicha · exp(z − máximo) / Σ exp(zᵢ − máximo) = ${f(numerador)} / ${f(denominador)} = ${f(numerador / denominador)}.`));
            grilla(pln, ["Intención", "Puntuación", "Probabilidad"], c.clases.map(a => [a.intencion, f(a.puntuacion), f(a.probabilidad)]), "Salida del clasificador operativo");
        }
        const objetivo = etapa("Objetivo y plan");
        const meta = t.estado_objetivo;
        presentar(objetivo, { Objetivo: t.objetivo, "Estado inicial": t.estado_inicial, "Estado actualizado": t.memoria, "Estado deseado": meta?.deseado,
            "Acción final": t.accion_final,
            "Plan previsto": t.plan, "Herramientas ejecutadas": t.herramientas.map(h => `${h.herramienta} · ${h.estado}`),
            Restricciones: { presupuesto: t.memoria.presupuesto, minutos: t.memoria.minutos }, Faltantes: t.memoria.faltante,
            Resultado: meta?.logrado == null ? salida.textContent : `${meta.logrado ? "Objetivo alcanzado" : "Objetivo pendiente"} · ${salida.textContent}` });
        if (meta?.precondiciones.length) grilla(objetivo, ["Precondición", "Estado observado", "Valor"],
            meta.precondiciones.map(c => [c.condicion, c.estado, c.valor == null ? "—" : JSON.stringify(c.valor)]), "Precondiciones del objetivo");
        if (t.alternativas?.length) {
            const panel = etapa("Sistema experto y utilidad");
            const orden = [...t.alternativas].sort((a, b) => (b.utilidad ?? -1) - (a.utilidad ?? -1) || (a.costo_centimos ?? Infinity) - (b.costo_centimos ?? Infinity));
            const lista = dom("select");
            lista.setAttribute("aria-label", "Alternativa para inspeccionar");
            orden.forEach((a, i) => lista.add(new Option(`${a.factible ? `${i + 1}.` : "Descartada ·"} ${a.nombres.join(" + ")} ${a.factible ? `· ${f(a.utilidad)}` : ""}`, i)));
            panel.append(dom("p", `Ganadora · ${t.seleccion?.nombres.join(" + ") || "Ninguna alternativa factible"}`), lista);
            const detalle = dom("div");
            panel.append(detalle);
            const pintar = () => {
                const a = orden[Number(lista.value)];
                detalle.replaceChildren();
                presentar(detalle, { Hechos: { importe_en_centimos: a.costo_centimos, minutos: a.minutos, unidades: a.unidades,
                    stock_por_item: a.entradas_criterios?.disponibilidad.stock_por_item, preferencias: t.memoria.preferencias },
                    "Reglas activas": a.reglas.map(k => `${k} · ${reglasVigentes[k]?.condicion || ""} → ${reglasVigentes[k]?.consecuencia || ""}`),
                    "Reglas sin activación": Object.keys(reglasVigentes).filter(k => !a.reglas.includes(k)),
                    Acción: a.factible ? "Ordenar por utilidad" : "Excluir del ranking" });
                const e = a.entradas_criterios;
                const normalizar = e ? {
                    compatibilidad: `Ajuste por necesidad · ${e.compatibilidad.objetivo_estetico || e.compatibilidad.cabello || "Sin necesidad específica"}. R5 ${e.compatibilidad.coincide_hidratacion ? "activa" : "inactiva"}.`,
                    presupuesto: e.presupuesto.holgura == null ? "0,5 por falta de presupuesto o importe" : `Mamdani con holgura máx(0, 1 − costo/límite) = ${f(e.presupuesto.holgura)}. Costo ${e.presupuesto.costo_centimos}, límite ${e.presupuesto.limite_centimos} en céntimos.`,
                    preferencias: e.preferencias.solicitadas ? `${e.preferencias.coincidencias} coincidencias / ${e.preferencias.solicitadas} solicitadas` : "1 sin preferencias explícitas",
                    disponibilidad: e.disponibilidad.verificada == null ? "0,5 sin señal binaria en este criterio. R2 evalúa el stock de cada artículo." : `Resultado observado · ${e.disponibilidad.verificada ? "verdadero → 1" : "falso → 0"}`,
                    duracion: e.duracion.holgura != null ? `Sugeno con holgura máx(0, 1 − ${e.duracion.minutos}/${e.duracion.limite}) = ${f(e.duracion.holgura)}` :
                        e.duracion.rapidez ? `1 / (1 + ${e.duracion.minutos}/60)` : "0,5 sin límite de tiempo ni preferencia de rapidez",
                } : {};
                if (e?.presupuesto.limite_centimos === 0 && e.presupuesto.holgura !== null) normalizar.presupuesto = "Mamdani con holgura 0 para límite cero.";
                if (e?.duracion.limite === 0) normalizar.duracion = "Sugeno con holgura 0 para límite cero.";
                const filas = Object.entries(t.pesos).map(([nombre, peso]) => [nombre, normalizar[nombre] || "—",
                    f(a.criterios[nombre]), f(peso), f(a.criterios[nombre] * peso)]);
                grilla(detalle, ["Criterio", "Entrada y normalización", "Normalizado [0,1]", "Peso", "Producto"], filas, "Suma ponderada de los criterios");
                if (a.factible) detalle.append(dom("p", `${filas.map(r => r.at(-1)).join(" + ")} ≈ ${f(a.utilidad)}`));
            };
            lista.addEventListener("change", pintar);
            pintar();
        }
        if (t.busquedas?.some(b => b.pasos?.length)) {
            const panel = etapa("Greedy y A* · búsqueda real");
            const algoritmo = dom("select");
            algoritmo.setAttribute("aria-label", "Algoritmo de búsqueda");
            t.busquedas.forEach((b, i) => algoritmo.add(new Option(b.algoritmo, i)));
            const pasos = dom("input");
            Object.assign(pasos, { type: "range", min: "1", step: "1", value: "1" });
            pasos.setAttribute("aria-label", "Iteración de búsqueda");
            const nodo = dom("select");
            nodo.setAttribute("aria-label", "Nodo expandido para inspeccionar");
            const detalle = dom("div");
            panel.append(algoritmo, nodo, pasos, detalle);
            const pintar = () => {
                const b = t.busquedas[Number(algoritmo.value)];
                pasos.max = String(b.pasos?.length || 1);
                nodo.value = pasos.value;
                detalle.replaceChildren();
                presentar(detalle, { Categorías: b.objetivos, "Heurística h(n)": "Suma de mínimos por categoría pendiente.", Mínimos: b.minimos,
                    "Regla de selección": b.algoritmo === "A*" ? "Menor f(n) = g(n) + h(n)." : "Menor h(n).",
                    Resultado: b.solucion, Explorados: b.explorados, "Tiempo (ms)": f(b.ms) });
                const p = b.pasos?.[Number(pasos.value) - 1];
                if (!p) return;
                detalle.append(dom("p", `Iteración ${pasos.value}/${pasos.max} · expandido ${p.nodo.ids.join(" → ") || "inicio"} · g=${p.nodo.g} · h=${p.nodo.h} · f=${p.nodo.f}`), arbol(p));
                grilla(detalle, ["Sucesor", "g", "h", "f", "Prioridad", "Restricción"], p.generados.map(n => [n.nombre, n.g, n.h, n.f, n.prioridad, n.aceptado ? "Admitido" : n.reglas.join(", ")]), "Estados generados");
                for (const [titulo, nodos] of [[`Abierta (${p.total_abierta}; hasta 12 visibles)`, p.abierta], ["Cerrada", p.cerrada]]) {
                    grilla(detalle, ["Camino", "g", "h", "f", "Prioridad"], nodos.map(n => [n.ids.join(" → ") || "Inicio", n.g, n.h, n.f, n.prioridad]), titulo);
                }
            };
            const seleccionar = () => {
                const b = t.busquedas[Number(algoritmo.value)];
                nodo.replaceChildren(...(b.pasos || []).map((p, i) => new Option(`${i + 1}. ${p.nodo.ids.join(" → ") || "Inicio"}`, i + 1)));
                pasos.value = "1";
                pintar();
            };
            algoritmo.addEventListener("change", seleccionar);
            nodo.addEventListener("change", () => { pasos.value = nodo.value; pintar(); });
            pasos.addEventListener("input", pintar);
            seleccionar();
        }
        for (const [criterio, dato] of Object.entries(t.seleccion?.difusa || {})) {
            if (!dato) continue;
            const panel = etapa(`Inferencia operativa · ${criterio}`);
            const detalle = dom("div");
            panel.append(detalle);
            inferencia(dato.entrada, "triangular", detalle, tabla, dato);
        }
        elemento("recorrido").replaceChildren(...etapas);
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
        reglasVigentes = reglas;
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
                modelo.matriz.map((fila, i) => [evaluacion.etiquetas[i], ...fila]), "Matriz de confusión de " + selector.value, true);
            tabla(elemento("por-clase"), ["Intención", "Precisión", "Exhaustividad", "F1", "Ejemplos"],
                evaluacion.etiquetas.map(clase => {
                    const m = modelo.por_clase[clase];
                    return [clase, decimales(m.precision), decimales(m.recall), decimales(m["f1-score"]), m.support];
                }), "Métricas calculadas por intención");
            elemento("barras").replaceChildren(...Object.entries(evaluacion.modelos).map(([nombre, m]) => {
                const e = conjunto.value === "independiente" ? m.independiente : m;
                const fila = dom("p");
                fila.className = "lab-barra";
                const barra = dom("progress");
                barra.max = 1;
                barra.value = e.f1_macro;
                barra.setAttribute("aria-label", `F1 macro ${nombre}`);
                fila.append(dom("span", nombre), barra, dom("strong", decimales(e.f1_macro)));
                return fila;
            }));
            escribir("predicciones", { f1_macro_cv: seleccionado.f1_macro_cv, por_clase: modelo.por_clase,
                predicciones: modelo.predicciones });
        };
        selector.addEventListener("change", mostrarModelo);
        conjunto.addEventListener("change", mostrarModelo);
        mostrarModelo();
        elemento("detalle-modelo").hidden = false;
        escribir("reglas", reglas);
        graficar(membresias);
        simulador(elemento("simulador"), tabla);
    }).catch((error) => { elemento("evaluacion-estado").textContent = error.message; });
})();
