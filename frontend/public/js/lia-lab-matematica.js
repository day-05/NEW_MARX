const LabMatematica = (() => {
    const dom = (tag, texto) => Object.assign(document.createElement(tag), { textContent: texto ?? "" });
    const svg = (tag, atributos) => {
        const nodo = document.createElementNS("http://www.w3.org/2000/svg", tag);
        for (const [clave, valor] of Object.entries(atributos)) nodo.setAttribute(clave, valor);
        return nodo;
    };
    const f = (n) => Number.isFinite(n) ? n.toFixed(4) : "—";
    const etiquetas = ["Justa", "Moderada", "Amplia"];
    const centros = [0, .5, 1];
    const consecuentes = [.2, .5, .8];
    const universo = Array.from({ length: 101 }, (_, i) => i / 100);
    const tri = (x, c, ancho) => Math.max(0, 1 - Math.abs(x - c) / ancho);
    const familias = {
        triangular: (x, c) => tri(x, c, .5),
        trapezoidal: (x, c) => Math.max(0, Math.min(1, (.45 - Math.abs(x - c)) / .3)),
        gaussiana: (x, c) => Math.exp(-.5 * ((x - c) / .18) ** 2),
    };
    const formulas = {
        triangular: "máx(0, 1 − |x−c|/0,5)",
        trapezoidal: "máx(0, mín(1, (0,45 − |x−c|)/0,30))",
        gaussiana: "exp(−½((x−c)/0,18)²)",
    };
    const sustituir = {
        triangular: (x, c) => `máx(0, 1 − |${f(x)} − ${f(c)}| / 0,5)`,
        trapezoidal: (x, c) => `máx(0, mín(1, (0,45 − |${f(x)} − ${f(c)}|) / 0,30))`,
        gaussiana: (x, c) => `exp(−½((${f(x)} − ${f(c)}) / 0,18)²)`,
    };

    function curvas(series, titulo, marca) {
        const chart = svg("svg", { viewBox: "0 0 330 124", role: "img", "aria-label": titulo });
        chart.append(svg("path", { d: "M23 8V103H315", fill: "none", stroke: "currentColor" }));
        for (const [i, serie] of series.entries()) {
            chart.append(svg("polyline", { points: serie.map((y, k) => `${23 + k / 100 * 290},${103 - y * 90}`).join(" "),
                fill: "none", stroke: ["#84582f", "#456449", "#805478", "#25201c"][i], "stroke-width": i === 3 ? 2.7 : 1.6 }));
        }
        if (Number.isFinite(marca)) chart.append(svg("line", { x1: 23 + marca * 290, x2: 23 + marca * 290,
            y1: 10, y2: 103, stroke: "currentColor", "stroke-dasharray": "3 2" }));
        for (const [x, y, texto] of [[10, 15, "1"], [18, 117, "0"], [309, 117, "1"]]) {
            const etiqueta = svg("text", { x, y, "font-size": 9 });
            etiqueta.textContent = texto;
            chart.append(etiqueta);
        }
        return chart;
    }

    function intersecciones(series, pertenencia) {
        const cruces = [];
        for (let a = 0; a < series.length; a++) {
            for (let b = a + 1; b < series.length; b++) {
                for (let i = 0; i < universo.length; i++) {
                    const diferencia = series[a][i] - series[b][i];
                    const anterior = i ? series[a][i - 1] - series[b][i - 1] : 0;
                    const x = Math.abs(diferencia) < 1e-10 ? universo[i] : anterior * diferencia < 0 ?
                        universo[i - 1] + .01 * anterior / (anterior - diferencia) : null;
                    if (x === null || pertenencia(x, centros[a]) < 1e-8) continue;
                    cruces.push(`${etiquetas[a]} / ${etiquetas[b]} en x=${f(x)}, μ≈${f(pertenencia(x, centros[a]))}`);
                }
            }
        }
        return cruces;
    }

    function etapaDifusa(titulo, series, marca) {
        const figura = dom("figure");
        figura.append(dom("figcaption", titulo), curvas(series, titulo, marca));
        return figura;
    }

    function inferencia(entrada, familia, destino, tabla, operativo = null) {
        const pertenencia = familias[familia];
        const entradas = centros.map(c => universo.map(x => pertenencia(x, c)));
        const fuerzas = centros.map(c => pertenencia(entrada, c));
        const salidas = consecuentes.map(c => universo.map(x => tri(x, c, .2)));
        const recortes = salidas.map((serie, i) => serie.map(y => Math.min(fuerzas[i], y)));
        const agregado = universo.map((_, i) => Math.max(...recortes.map(s => s[i])));
        const numM = agregado.reduce((s, y, i) => s + y * universo[i], 0);
        const denM = agregado.reduce((s, y) => s + y, 0);
        const numS = fuerzas.reduce((s, y, i) => s + y * consecuentes[i], 0);
        const denS = fuerzas.reduce((s, y) => s + y, 0);
        const cuadro = dom("div");
        cuadro.className = "lab-desplazable";
        tabla(cuadro, ["Regla", "Sustitución numérica", "μ(x) y fuerza", "Consecuente z", "μ × z"], centros.map((c, i) =>
            [etiquetas[i], sustituir[familia](entrada, c), f(fuerzas[i]), f(consecuentes[i]), f(fuerzas[i] * consecuentes[i])]), "Fuzzificación y activación");
        cuadro.dataset.valoresDifusos = JSON.stringify({ mamdani: numM / denM, sugeno: numS / denS });
        const fases = dom("div");
        fases.className = "lab-fases-difusas";
        fases.append(etapaDifusa("1. Fuzzificación en la entrada x", entradas, entrada),
            etapaDifusa("2. Salidas triangulares antes del recorte", salidas),
            etapaDifusa("3. Implicación por mínimo", recortes),
            etapaDifusa("4. Máximo agregado y centroide", [agregado], numM / denM));
        const selector = dom("input");
        Object.assign(selector, { type: "range", min: "0", max: "1", step: ".01", value: ".50" });
        selector.setAttribute("aria-label", "Punto de salida Mamdani");
        const punto = dom("output");
        const mostrarPunto = () => {
            const i = Math.round(Number(selector.value) * 100);
            punto.textContent = `y=${f(universo[i])} · máx(${recortes.map(s => f(s[i])).join(", ")})=${f(agregado[i])} · y×μ=${f(universo[i] * agregado[i])}`;
        };
        selector.addEventListener("input", mostrarPunto);
        mostrarPunto();
        destino.replaceChildren(dom("p", `Universo [0, 1]. μ(x) = ${formulas[familia]}. Centros 0, 0,5 y 1.`),
            cuadro, fases,
            dom("p", "Mamdani recorta cada salida triangular con min(μ, salida) y agrega por máximo. Las salidas tienen centros 0,2, 0,5 y 0,8 y semiancho 0,2."),
            dom("p", "Inspecciona un sumando del centroide"), selector, punto,
            dom("p", `Centroide con 101 puntos. Σ y·μ(y) / Σ μ(y) = ${f(numM)} / ${f(denM)} = ${f(numM / denM)}.`),
            dom("p", `Sugeno de orden cero. Σ fuerza·z / Σ fuerza = ${f(numS)} / ${f(denS)} = ${f(numS / denS)}.`),
            dom("p", "Un resultado mayor representa más holgura. El presupuesto y el tiempo aún se aplican como límites obligatorios."));
        if (operativo) destino.append(dom("p", `Valores devueltos por el motor. Mamdani ${f(operativo.mamdani)} · Sugeno ${f(operativo.sugeno)}.`));
        else destino.append(dom("p", `Cruces positivos en los puntos muestreados · ${intersecciones(entradas, pertenencia).join("; ")}.`));
    }

    function simulador(destino, tabla) {
        const controles = dom("div");
        controles.className = "lab-controles";
        const familia = dom("select");
        familia.setAttribute("aria-label", "Familia de pertenencia");
        for (const opcion of Object.keys(familias)) familia.add(new Option(opcion, opcion));
        const entrada = dom("input");
        Object.assign(entrada, { type: "range", min: "0", max: "1", step: ".01", value: ".35" });
        entrada.setAttribute("aria-label", "Holgura simulada");
        const valor = dom("output");
        const calculo = dom("div");
        const pintar = () => {
            valor.textContent = entrada.value;
            inferencia(Number(entrada.value), familia.value, calculo, tabla);
        };
        controles.append(familia, entrada, valor);
        destino.replaceChildren(dom("h3", "Simulación didáctica"), dom("p", "LÍA usa pertenencias triangulares. Prueba las tres familias con la misma entrada para comparar los métodos."), controles, calculo);
        familia.addEventListener("change", pintar);
        entrada.addEventListener("input", pintar);
        pintar();
    }

    function arbol(paso) {
        const hijos = paso.generados.slice(0, 10);
        const dibujo = svg("svg", { viewBox: "0 0 620 120", role: "img", "aria-label": "Nodo expandido y sus diez primeros sucesores" });
        const rotulo = (x, y, texto) => {
            const n = svg("text", { x, y, "text-anchor": "middle", "font-size": 10, fill: "currentColor" });
            n.textContent = texto;
            dibujo.append(n);
        };
        rotulo(310, 17, paso.nodo.ids.join(" → ") || "Inicio");
        hijos.forEach((h, i) => {
            const x = 35 + (550 * (i + .5)) / hijos.length;
            dibujo.append(svg("path", { d: `M310 27 L${x} 85`, fill: "none", stroke: h.aceptado ? "#496849" : "#a04a4a",
                "stroke-dasharray": h.aceptado ? "none" : "3 2" }));
            rotulo(x, 104, String(h.ids.at(-1)));
        });
        return dibujo;
    }

    return { dom, f, inferencia, simulador, arbol };
})();
