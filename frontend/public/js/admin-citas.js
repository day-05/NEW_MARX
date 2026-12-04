(() => {
    const { api, sesion, hora, dia, fecha, hoy, escapar, estado, icono } = Equipo;
    const admin = Number(sesion()?.id_rol) === 1;
    const campo = (id) => document.getElementById(id);
    const lista = campo("lista-citas");
    const mensaje = campo("mensaje");
    const calendario = campo("fecha-agenda");
    const dialogo = campo("detalle-cita");
    const filtroTrabajadora = campo("trabajadora-agenda");
    const contenido = campo("contenido-detalle-cita");
    let citas = [];
    let personal = [];
    let vista = "dia";
    let consultaDetalle = 0;
    let mensajeCarga = "";

    document.querySelectorAll("[data-solo-admin]").forEach((elemento) => elemento.hidden = !admin);
    calendario.value = hoy();
    const cliente = (cita) => [cita.nombres, cita.apellidos].filter(Boolean).join(" ") || "Cliente registrado";
    const nombreTrabajadora = (cita) => [cita.trabajador_nombres, cita.trabajador_apellidos].filter(Boolean).join(" ") || "Sin asignar";
    function rango() {
        const diaActivo = calendario.value || hoy();
        if (vista === "todas") return ["", "9999-12-31", "Todas las citas"];
        if (vista === "mes") return [diaActivo.slice(0,7) + "-01", diaActivo.slice(0,7) + "-31", "Agenda mensual · " + diaActivo.slice(0,7)];
        if (vista === "semana") {
            const inicio = new Date(diaActivo + "T12:00:00Z");
            inicio.setUTCDate(inicio.getUTCDate() - (inicio.getUTCDay() + 6) % 7);
            const fin = new Date(inicio);
            fin.setUTCDate(fin.getUTCDate() + 6);
            return [dia(inicio.toISOString()), dia(fin.toISOString()), fecha(inicio.toISOString()) + " — " + fecha(fin.toISOString())];
        }
        return [diaActivo, diaActivo, fecha(diaActivo)];
    }
    function renderizar() {
        const [inicio, fin, titulo] = rango();
        campo("rango-agenda").textContent = titulo;
        calendario.disabled = vista === "todas";
        const termino = campo("buscar-cita").value.trim().toLocaleLowerCase("es-PE");
        const estadoActivo = campo("estado-agenda").value;
        const trabajadora = filtroTrabajadora.value;
        const resultados = citas.filter((cita) => {
            const f = dia(cita.fecha);
            const asignada = cita.id_trabajador == null ? "sin" : String(cita.id_trabajador);
            return f >= inicio && f <= fin && (!estadoActivo || cita.estado === estadoActivo) &&
                (!trabajadora || asignada === trabajadora) && cliente(cita).toLocaleLowerCase("es-PE").includes(termino);
        }).sort((a,b) => (dia(a.fecha)+hora(a.hora_inicio)).localeCompare(dia(b.fecha)+hora(b.hora_inicio)));
        lista.replaceChildren(...resultados.map((cita) => {
            const fila = document.createElement("tr");
            fila.innerHTML = `<td><span class="eq-hora">${hora(cita.hora_inicio) || "—"}</span></td>
                <td>${fecha(cita.fecha)}</td><td><strong>${escapar(cliente(cita))}</strong></td>
                <td>${escapar(nombreTrabajadora(cita))}</td><td>${estado(cita.estado)}</td><td>
                <button type="button" class="eq-secundario" aria-label="Ver detalle de la cita">${icono("ojo")}</button>
                ${cita.estado === "CONFIRMADA" ? `<a class="eq-secundario" href="atencion.html?id_cita=${encodeURIComponent(cita.id_cita)}">Atender</a>` : ""}
                </td>`;
            fila.querySelector("button").addEventListener("click", () => abrirDetalle(cita));
            return fila;
        }));
        mensaje.textContent = mensajeCarga || (resultados.length ? "" : "No hay citas para esta vista y filtros.");
    }
    async function cargar() {
        mensajeCarga = "Consultando citas…";
        renderizar();
        try {
            citas = (await api("citas")).datos;
            mensajeCarga = "";
        } catch (error) {
            citas = [];
            mensajeCarga = error.message;
        }
        renderizar();
        if (!admin) return;
        try {
            const filtro = filtroTrabajadora.value;
            personal = (await api("trabajadores")).datos.filter((t) => t.estado_trabajador && t.estado_usuario && Number(t.id_rol) === 2);
            filtroTrabajadora.replaceChildren(new Option("Todas",""), new Option("Sin asignar","sin"));
            for (const t of personal) filtroTrabajadora.add(new Option(cliente(t),String(t.id_trabajador)));
            filtroTrabajadora.value = filtro;
        } catch {
            personal = [];
        }
    }
    async function abrirDetalle(cita) {
        const peticion = ++consultaDetalle;
        contenido.textContent = "Cargando detalle…";
        dialogo.showModal();
        try {
            const { datos } = await api("citas/" + encodeURIComponent(cita.id_cita) + "/detalle");
            if (peticion !== consultaDetalle || !dialogo.open) return;
            contenido.innerHTML = `<div class="eq-datos"><p><small>Cliente</small>${escapar(cliente(cita))}</p>
                <p><small>Fecha y hora</small>${fecha(cita.fecha)} · ${hora(cita.hora_inicio) || "—"}</p>
                <p><small>Estado</small>${estado(cita.estado)}</p><p><small>Trabajadora</small>${escapar(nombreTrabajadora(cita))}</p>
                <p><small>Observaciones</small>${escapar(cita.observaciones || "Sin observaciones")}</p></div>
                <h3>Tratamientos</h3>${datos.length ? `<ul>${datos.map((d) => `<li>${escapar(d.nombre)} · ${Number(d.cantidad)}</li>`).join("")}</ul>` : "<p>No hay tratamientos registrados.</p>"}`;
            if (admin) {
                const bitacora = document.createElement("details");
                const titulo = document.createElement("summary");
                titulo.textContent = "Historial de auditoría";
                const eventos = document.createElement("ol");
                bitacora.append(titulo, eventos);
                contenido.append(bitacora);
                bitacora.addEventListener("toggle", async () => {
                    if (!bitacora.open) return;
                    eventos.textContent = "Consultando historial…";
                    try {
                        const { datos: historial } = await api(`citas/${cita.id_cita}/auditoria`);
                        eventos.replaceChildren(...historial.map(e => {
                            const fila = document.createElement("li");
                            const instante = new Date(e.fecha_utc).toLocaleString("es-PE", { timeZone: "America/Lima" });
                            fila.textContent = `${instante} · ${e.operacion} · ${e.tipo_actor} #${e.id_actor} · ${e.estado_anterior ?? "—"} → ${e.estado_posterior ?? "—"}`;
                            return fila;
                        }));
                        if (!historial.length) eventos.textContent = "Esta cita todavía no tiene eventos registrados en la bitácora.";
                    } catch (error) { eventos.textContent = error.message; }
                });
            }
            if (admin && ["PENDIENTE","CONFIRMADA"].includes(cita.estado)) {
                if (Number.isInteger(cita.id_cliente)) {
                    const emitir = document.createElement("button");
                    emitir.className = "eq-secundario";
                    emitir.type = "button";
                    emitir.textContent = "Generar código para la titular";
                    const resultado = document.createElement("p");
                    resultado.setAttribute("role", "status");
                    emitir.addEventListener("click", async () => {
                        if (!window.confirm("Confirma que verificaste presencialmente la identidad y el contacto con la titular. Entrega el código solo a esa persona.")) return;
                        emitir.disabled = true;
                        try {
                            const { codigo } = await api("portal-cliente/codigos", { method: "POST", headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ id_cliente: cita.id_cliente, verificacion_presencial: true }) });
                            resultado.textContent = `Código de un solo uso (vigente 10 minutos) · ${codigo}`;
                        } catch (error) { resultado.textContent = error.message; }
                        finally { emitir.disabled = false; }
                    });
                    contenido.append(emitir, resultado);
                }
                const form = document.createElement("form");
                form.className = "eq-filtros";
                const label = document.createElement("label");
                label.className = "eq-campo-filtro";
                label.textContent = "Asignación";
                const selector = document.createElement("select");
                selector.add(new Option("Sin asignar", ""));
                for (const t of personal) selector.add(new Option(cliente(t), String(t.id_trabajador)));
                if (cita.id_trabajador) {
                    if (!personal.some((t) => t.id_trabajador === cita.id_trabajador)) {
                        selector.add(new Option(nombreTrabajadora(cita),String(cita.id_trabajador)));
                    }
                    selector.value = String(cita.id_trabajador);
                }
                const guardar = document.createElement("button");
                guardar.className = "eq-boton";
                guardar.textContent = "Guardar asignación";
                const aviso = document.createElement("p");
                aviso.setAttribute("role","status");
                label.append(selector);
                form.append(label, guardar, aviso);
                contenido.append(form);
                form.addEventListener("submit", async (evento) => {
                    evento.preventDefault();
                    guardar.disabled = true;
                    try {
                        await api("citas/" + encodeURIComponent(cita.id_cita) + "/asignacion", {
                            method:"PATCH", headers:{"Content-Type":"application/json"},
                            body:JSON.stringify({id_trabajador: selector.value ? Number(selector.value) : null})
                        });
                        dialogo.close();
                        await cargar();
                    } catch (error) {
                        aviso.textContent = error.message;
                    } finally {
                        guardar.disabled = false;
                    }
                });
                const agenda = document.createElement("form");
                agenda.className = "eq-filtros";
                agenda.innerHTML = `<label class="eq-campo-filtro">Nueva fecha <input type="date" name="fecha" required></label>
                    <label class="eq-campo-filtro">Nueva hora <input type="time" name="hora" required></label>
                    <button class="eq-boton" type="submit" value="reprogramar">Reprogramar</button>
                    <button class="eq-secundario" type="submit" value="cancelar" formnovalidate>Cancelar cita</button>
                    <p role="status"></p>`;
                contenido.append(agenda);
                agenda.addEventListener("submit", async (evento) => {
                    evento.preventDefault();
                    const accion = evento.submitter?.value || "reprogramar";
                    if (accion === "cancelar" && !window.confirm("¿Cancelar esta cita? Los adelantos requieren revisión del equipo.")) return;
                    const botones = agenda.querySelectorAll("button");
                    botones.forEach(b => { b.disabled = true; });
                    try {
                        await api(`citas/${cita.id_cita}/agenda`, { method: "PATCH", headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ accion, fecha: agenda.elements.fecha.value, hora_inicio: agenda.elements.hora.value }) });
                        dialogo.close();
                        await cargar();
                    } catch (error) {
                        agenda.querySelector('[role="status"]').textContent = error.message;
                    } finally {
                        botones.forEach(b => { b.disabled = false; });
                    }
                });
            }
        } catch (error) {
            if (peticion === consultaDetalle) contenido.textContent = error.message;
        }
    }
    campo("vistas-agenda").addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-vista]");
        if (!boton) return;
        vista = boton.dataset.vista;
        for (const otro of campo("vistas-agenda").children) otro.setAttribute("aria-pressed", String(otro === boton));
        renderizar();
    });
    for (const id of ["fecha-agenda","estado-agenda","trabajadora-agenda","buscar-cita"]) campo(id).addEventListener("input",renderizar);
    campo("btn-actualizar").addEventListener("click",cargar);
    cargar();
})();
