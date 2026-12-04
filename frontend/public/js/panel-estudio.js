(() => {
    const panel = document.querySelector("[data-panel]");
    if (!panel) return;

    let usuario;
    try {
        usuario = JSON.parse(localStorage.getItem("usuario") || "null");
    } catch {
        return;
    }
    const token = localStorage.getItem("token");
    const rol = Number(panel.dataset.panel);
    if (!token || Number(usuario?.id_rol) !== rol) return;

    const elemento = (id) => document.getElementById(id);
    const fechaLima = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" });
    const horaLima = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const fechaBonita = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "UTC" });
    const mesBonito = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" });
    const dinero = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
    const hoy = fechaLima.format(new Date());
    const hoyHora = horaLima.format(new Date());
    const estado = { CONFIRMADA: "Confirmada", PENDIENTE: "Pendiente", ATENDIDA: "Atendida", CANCELADA: "Cancelada", RECHAZADA: "Rechazada" };

    function nodo(etiqueta, texto, clase) {
        const nuevo = document.createElement(etiqueta);
        if (texto) nuevo.textContent = texto;
        if (clase) nuevo.className = clase;
        return nuevo;
    }

    async function consultar(ruta) {
        const respuesta = await Equipo.peticion("/api/" + ruta, { headers: { Authorization: "Bearer " + token } });
        if (!respuesta.ok) throw new Error("No se pudo consultar " + ruta);
        const resultado = await respuesta.json();
        if (!Array.isArray(resultado.datos)) throw new Error("No se recibieron datos de " + ruta);
        return resultado.datos;
    }

    const diaDe = (valor) => String(valor ?? "").slice(0, 10);
    const horaDe = (cita) => String(cita.hora_inicio ?? "").match(/\d{2}:\d{2}/)?.[0] || "—";
    const clienteDe = (cita) => [cita.nombres, cita.apellidos].filter(Boolean).join(" ") || "Cliente registrado";
    const fechaDe = (valor) => {
        const dia = diaDe(valor);
        return /^\d{4}-\d{2}-\d{2}$/.test(dia) ? fechaBonita.format(new Date(dia + "T12:00:00Z")) : "—";
    };
    const ordenar = (a, b) => (diaDe(a.fecha) + " " + horaDe(a)).localeCompare(diaDe(b.fecha) + " " + horaDe(b));
    const pintarEstado = (valor) => nodo("span", estado[valor] || valor || "Sin estado", "panel-estado " + (estado[valor] ? valor.toLowerCase() : ""));

    function cargarAdmin(citas) {
        const hoyCitas = citas.filter((cita) => diaDe(cita.fecha) === hoy);
        elemento("kpi-hoy").textContent = hoyCitas.length;
        const atendidos = hoyCitas.filter((cita) => cita.estado === "ATENDIDA" && cita.id_cliente != null);
        elemento("kpi-atendidos").textContent = new Set(atendidos.map((cita) => cita.id_cliente)).size;

        const agenda = elemento("agenda-panel");
        const buscar = elemento("buscar-agenda");
        const futuras = citas.filter((cita) => {
            const dia = diaDe(cita.fecha);
            return (dia > hoy || (dia === hoy && horaDe(cita) >= hoyHora)) && !["ATENDIDA", "CANCELADA", "RECHAZADA"].includes(cita.estado);
        }).sort(ordenar);
        const mostrar = () => {
            const termino = buscar.value.trim().toLocaleLowerCase("es-PE");
            const coincidencias = futuras.filter((cita) =>
                [clienteDe(cita), fechaDe(cita.fecha), horaDe(cita), estado[cita.estado] || cita.estado].join(" ").toLocaleLowerCase("es-PE").includes(termino)
            );
            agenda.replaceChildren(...coincidencias.slice(0, 6).map((cita) => {
                const fila = nodo("tr");
                const status = nodo("td");
                status.append(pintarEstado(cita.estado));
                fila.append(nodo("td", fechaDe(cita.fecha)), nodo("td", horaDe(cita)), nodo("td", clienteDe(cita)), status);
                return fila;
            }));
            elemento("agenda-mensaje").textContent = coincidencias.length ? "" : "No hay próximas citas para mostrar.";
        };
        buscar.addEventListener("input", mostrar);
        mostrar();
        mostrarEstados(hoyCitas);
    }

    function mostrarEstados(citas) {
        const contenedor = elemento("panel-estados");
        if (!citas.length) {
            contenedor.replaceChildren(nodo("p", "No hay citas para hoy."));
            return;
        }
        const colores = ["#b7cb9c", "#edbd69", "#d3a797", "#a78b75", "#b69792", "#f4e5ce"];
        const grupos = new Map();
        for (const cita of citas) grupos.set(cita.estado, (grupos.get(cita.estado) || 0) + 1);
        const grafico = nodo("div", String(citas.length), "panel-donut");
        grafico.setAttribute("aria-hidden", "true");
        const lista = nodo("ul", "", "panel-leyenda");
        const segmentos = [];
        let avance = 0;
        [...grupos.entries()].forEach(([valor, cantidad], indice) => {
            const color = colores[indice % colores.length];
            const fin = avance + cantidad / citas.length * 100;
            segmentos.push(color + " " + avance + "% " + fin + "%");
            avance = fin;
            const item = nodo("li", (estado[valor] || valor || "Sin estado") + " · " + cantidad);
            item.style.setProperty("--estado-color", color);
            lista.append(item);
        });
        grafico.style.background = "conic-gradient(" + segmentos.join(",") + ")";
        contenedor.replaceChildren(grafico, lista);
    }

    function mostrarBoletas(boletas) {
        const periodos = [0, 0, 0, 0, 0];
        for (const boleta of boletas) {
            const fecha = diaDe(boleta.fecha_emision);
            const importe = Number(boleta.total);
            const dia = Number(fecha.slice(8, 10));
            if (fecha.slice(0, 7) !== hoy.slice(0, 7) || /anulad|cancelad/i.test(boleta.estado) ||
                !Number.isFinite(importe) || !Number.isInteger(dia) || dia < 1 || dia > 31) continue;
            periodos[Math.floor((dia - 1) / 7)] += importe;
        }
        const total = periodos.reduce((suma, importe) => suma + importe, 0);
        elemento("kpi-emision").textContent = dinero.format(total);
        const titulo = nodo("strong", dinero.format(total), "panel-total-mes");
        if (!total) {
            elemento("panel-boletas").replaceChildren(titulo, nodo("p", "Sin importes emitidos en el mes."));
            return;
        }
        const lista = nodo("ul", "", "panel-series");
        const maximo = Math.max(1, ...periodos);
        periodos.forEach((importe, indice) => {
            const fila = nodo("li");
            const barra = nodo("span", "", "panel-barra");
            barra.style.setProperty("--progreso", Math.max(0, importe / maximo * 100) + "%");
            barra.setAttribute("aria-hidden", "true");
            fila.append(nodo("span", "Semana " + (indice + 1)), barra, nodo("strong", dinero.format(importe)));
            lista.append(fila);
        });
        elemento("panel-boletas").replaceChildren(titulo, graficoEmision(periodos, maximo), lista);
    }

    function graficoEmision(periodos, maximo) {
        const espacio = "http://www.w3.org/2000/svg";
        const grafico = document.createElementNS(espacio, "svg");
        grafico.setAttribute("viewBox", "0 0 240 72");
        grafico.setAttribute("class", "panel-grafico");
        grafico.setAttribute("aria-hidden", "true");
        const puntos = periodos.map((importe, indice) => [8 + indice * 56, 64 - Math.max(0, importe) / maximo * 55]);
        const coordenadas = puntos.map((punto) => punto.join(",")).join(" ");
        const relleno = document.createElementNS(espacio, "polygon");
        relleno.setAttribute("points", "8,64 " + coordenadas + " 232,64");
        const linea = document.createElementNS(espacio, "polyline");
        linea.setAttribute("points", coordenadas);
        grafico.append(relleno, linea);
        for (const [x, y] of puntos) {
            const punto = document.createElementNS(espacio, "circle");
            punto.setAttribute("cx", x);
            punto.setAttribute("cy", y);
            punto.setAttribute("r", "2.8");
            grafico.append(punto);
        }
        return grafico;
    }

    let seleccionado = hoy;
    let mes = new Date(hoy.slice(0, 7) + "-01T12:00:00Z");

    function configurarAgenda(asignadas) {
        const proxima = asignadas.find((cita) => {
            const dia = diaDe(cita.fecha);
            return cita.estado === "CONFIRMADA" && (dia > hoy || (dia === hoy && horaDe(cita) >= hoyHora));
        });
        pintarProxima(proxima);
        const cambiarMes = (paso) => {
            mes.setUTCMonth(mes.getUTCMonth() + paso);
            pintarCalendario(asignadas);
        };
        elemento("mes-anterior").addEventListener("click", () => cambiarMes(-1));
        elemento("mes-siguiente").addEventListener("click", () => cambiarMes(1));
        pintarCalendario(asignadas);
        pintarDia(asignadas);
    }

    function pintarProxima(cita) {
        const destino = elemento("panel-proxima");
        if (!cita) {
            destino.replaceChildren(nodo("p", "No tienes atenciones confirmadas próximas."));
            return;
        }
        const enlace = nodo("a", "Iniciar atención", "panel-pill panel-cta");
        enlace.href = "atencion.html?id_cita=" + encodeURIComponent(cita.id_cita);
        destino.replaceChildren(
            nodo("h3", clienteDe(cita)),
            pintarEstado(cita.estado),
            nodo("p", fechaDe(cita.fecha) + " · " + horaDe(cita)),
            ...(cita.observaciones ? [nodo("p", cita.observaciones)] : []),
            enlace
        );
    }

    function pintarDia(asignadas) {
        const citas = asignadas.filter((cita) => diaDe(cita.fecha) === seleccionado);
        elemento("titulo-agenda").textContent = seleccionado === hoy ? "Citas de hoy" : "Citas · " + fechaDe(seleccionado);
        elemento("kpi-hoy").textContent = citas.length;
        for (const [id, valor] of [["confirmadas", "CONFIRMADA"], ["pendientes", "PENDIENTE"], ["atendidas", "ATENDIDA"]]) {
            elemento("kpi-" + id).textContent = citas.filter((cita) => cita.estado === valor).length;
        }
        elemento("agenda-panel").replaceChildren(...citas.map((cita) => {
            const fila = nodo("li");
            fila.append(nodo("span", horaDe(cita), "panel-hora"), nodo("strong", clienteDe(cita)), pintarEstado(cita.estado));
            return fila;
        }));
        elemento("agenda-mensaje").textContent = citas.length ? "" : "No hay citas asignadas para este día.";
    }

    function pintarCalendario(asignadas) {
        elemento("panel-mes").textContent = mesBonito.format(mes);
        const dias = elemento("agenda-dias");
        const celdas = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((dia) => nodo("span", dia, "dia-semana"));
        const espacio = (mes.getUTCDay() + 6) % 7;
        for (let i = 0; i < espacio; i++) celdas.push(nodo("span"));
        const numeroDias = new Date(Date.UTC(mes.getUTCFullYear(), mes.getUTCMonth() + 1, 0)).getUTCDate();
        for (let i = 1; i <= numeroDias; i++) {
            const fecha = mes.toISOString().slice(0, 8) + String(i).padStart(2, "0");
            const boton = nodo("button", String(i));
            boton.type = "button";
            boton.classList.toggle("con-cita", asignadas.some((cita) => diaDe(cita.fecha) === fecha));
            boton.setAttribute("aria-label", fechaDe(fecha));
            boton.setAttribute("aria-pressed", String(fecha === seleccionado));
            boton.addEventListener("click", () => {
                seleccionado = fecha;
                for (const celda of dias.querySelectorAll("button")) celda.setAttribute("aria-pressed", String(celda === boton));
                pintarDia(asignadas);
            });
            celdas.push(boton);
        }
        dias.replaceChildren(...celdas);
    }

    if (rol === 2 && !usuario.id_trabajador) {
        configurarAgenda([]);
        elemento("agenda-mensaje").textContent = "La sesión no tiene una trabajadora asignada.";
        return;
    }

    consultar("citas").then((citas) => {
        if (rol === 1) cargarAdmin(citas);
        else configurarAgenda(citas.filter((cita) => String(cita.id_trabajador) === String(usuario.id_trabajador)).sort(ordenar));
    }).catch(() => {
        elemento("agenda-mensaje").textContent = "No se pudo cargar la agenda.";
        (elemento("panel-estados") || elemento("panel-proxima")).textContent = "La información no está disponible.";
        if (rol === 2) {
            elemento("mes-anterior").disabled = true;
            elemento("mes-siguiente").disabled = true;
        }
    });

    if (rol === 1) {
        if (elemento("tienda-estado-panel")) Equipo.api("tienda/gestion/indicadores").then(({ datos }) => {
            elemento("tienda-ventas-mes").textContent = Equipo.sol(datos.ventas_mes);
            elemento("tienda-boletas-mes").textContent = datos.boletas_mes;
            elemento("tienda-por-validar").textContent = datos.por_validar;
            elemento("tienda-listos").textContent = datos.listos;
            elemento("tienda-estado-panel").textContent = "";
        }).catch(() => {
            elemento("tienda-estado-panel").textContent = "No se pudieron consultar las ventas de la tienda.";
        });
        consultar("servicios").then((datos) => { elemento("kpi-servicios").textContent = datos.length; }).catch(() => {});
        consultar("boletas").then(mostrarBoletas).catch(() => {
            elemento("panel-boletas").textContent = "No se pudieron consultar las boletas del mes.";
        });
    }
})();

