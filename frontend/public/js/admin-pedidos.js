(() => {
    const $ = (id) => document.getElementById(id);
    const { escapar, soles, fecha } = Tienda;
    const gestion = "tienda/gestion/";
    const dialogo = $("detalle-pedido-admin");
    const formAccion = $("accion-pedido");
    const respuesta = $("respuesta-pedido-admin");
    let pedido, accion, objetoURL, categorias = [], categoriaId = null;
    let cargaListado = 0, modo = "real", ultimoPedido, buscarTemporizador;
    const json = (method, datos) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
    const pedir = (ruta, opciones) => Equipo.api(gestion + ruta, opciones);

    function insignia(estado) {
        const clase = { PENDIENTE_PAGO: "pendiente", PENDIENTE_VALIDACION: "pendiente", PAGADO: "confirmada", PREPARACION: "confirmada",
            LISTO_RECOJO: "activo", ENTREGADO: "atendida", CANCELADO: "cancelada" }[estado] || "";
        return `<span class="eq-estado ${clase}">${escapar(Tienda.estado(estado))}</span>`;
    }

    async function listar() {
        const turno = ++cargaListado;
        $("estado-pedidos").textContent = "Consultando pedidos…";
        try {
            const query = new URLSearchParams({ modo });
            for (const [campo, id] of [["estado","filtro-pedidos"],["q","buscar-pedidos"],["desde","pedidos-desde"],["hasta","pedidos-hasta"]]) {
                if ($(id).value) query.set(campo, $(id).value.trim());
            }
            const { datos } = await pedir("pedidos?" + query);
            if (turno !== cargaListado) return;
            $("filas-pedidos").innerHTML = datos.map((p) => `<tr>
                <th scope="row">${escapar(p.numero)}</th><td>${escapar(p.nombre_contacto)}</td>
                <td>${escapar(fecha(p.creado_utc))}</td><td>${escapar(soles(p.total))}</td><td>${insignia(p.estado)}</td>
                <td>${escapar(p.numero_boleta || "—")}${p.estado_boleta === "ANULADA" ? " · Anulada" : ""}</td>
                <td><button type="button" data-pedido="${escapar(p.numero)}" class="eq-secundario">Ver detalle</button></td>
            </tr>`).join("");
            $("estado-pedidos").textContent = datos.length === 100 ? "Se muestran los 100 más recientes. Usa los filtros para acotar la búsqueda."
                : datos.length ? "" : "No hay pedidos en esta vista.";
            $("nuevos-pedidos").hidden = true;
            actualizarIndicadores(true);
        } catch (error) {
            if (turno === cargaListado) $("estado-pedidos").textContent = error.message || "No pudimos consultar los pedidos.";
        }
    }

    async function actualizarIndicadores(reconocer = false) {
        const vista = modo;
        try {
            const { datos } = await pedir("indicadores?modo=" + vista);
            if (modo !== vista) return;
            for (const elemento of document.querySelectorAll("[data-indicador]")) {
                elemento.textContent = datos[elemento.dataset.indicador];
            }
            $("importe-pedidos").textContent = (modo === "demo" ? "Importes simulados del mes · " : "Ventas netas del mes · ") + soles(datos.ventas_mes);
            if (reconocer || ultimoPedido === undefined) ultimoPedido = datos.ultimo_pedido;
            else if (datos.ultimo_pedido !== ultimoPedido) $("nuevos-pedidos").hidden = false;
        } catch {
            if (modo === vista) $("importe-pedidos").textContent = "No pudimos consultar los indicadores.";
        }
    }

    function limpiarComprobante() {
        if (objetoURL) URL.revokeObjectURL(objetoURL);
        objetoURL = null;
        $("vista-comprobante").hidden = true;
        $("vista-comprobante").removeAttribute("src");
        $("ampliar-comprobante").hidden = true;
        $("imagen-ampliada").removeAttribute("src");
    }

    function detalleHtml(p) {
        const cliente = p.contacto;
        const lineas = p.productos.map((item) =>
            `<li><span>${item.cantidad} × ${escapar(item.nombre_producto)}</span><strong>${escapar(soles(item.importe))}</strong></li>`).join("");
        const pagos = p.pagos.map((v) => `<article class="pedido-pago">
            <div>${escapar(v.estado === "PENDIENTE" ? "Pendiente" : v.estado === "APROBADO" ? "Aprobado" : "Rechazado")} · ${escapar(fecha(v.enviado_utc))}</div>
            ${v.referencia_yape ? `<div>Operación Yape ${escapar(v.referencia_yape)}</div>` : ""}
            ${v.observacion ? `<div>${escapar(v.observacion)}</div>` : ""}
            ${v.reembolso_referencia ? `<div>Reembolso ${escapar(v.reembolso_referencia)}</div>` : ""}
            <div class="eq-accesos">
                <button type="button" class="eq-secundario" data-comprobante="${v.id_pago}">Ver comprobante</button>
                ${v.estado === "PENDIENTE" && p.estado === "PENDIENTE_VALIDACION" ? `
                    <button type="button" class="eq-boton" data-pago="${v.id_pago}" data-accion="aprobar">Aprobar</button>
                    <button type="button" class="eq-secundario" data-pago="${v.id_pago}" data-accion="rechazar">Rechazar</button>` : ""}
            </div></article>`).join("");
        return `${p.modo === "demo" ? '<p class="pedidos-notificacion">Demostración · Sin transferencia</p>' : ""}
            <div class="eq-flex"><p>${insignia(p.estado)} · ${escapar(fecha(p.creado_utc))}</p><strong>${escapar(soles(p.total))}</strong></div>
            <div class="pedido-contacto"><strong>${escapar(cliente.nombre)}</strong><p>${escapar(cliente.telefono)}${cliente.email ? " · " + escapar(cliente.email) : ""}</p></div>
            <ul class="pedido-lineas">${lineas}</ul>
            <h3>Historial de estados</h3><ol class="pedido-historial">${p.historial.map((h) =>
                `<li>${escapar(Tienda.estado(h.estado))} · ${escapar(fecha(h.creado_utc))}</li>`).join("")}</ol>
            <h3>Comprobantes</h3>${pagos || "<p>Aún no hay comprobantes.</p>"}
            ${p.boleta ? `<p>Boleta interna ${escapar(p.boleta.numero_boleta)} · ${p.boleta.estado === "ANULADA" ? "Anulada" : "Emitida"}.
                <button type="button" class="eq-secundario" data-imprimir>Imprimir boleta</button></p>` : ""}
            <div class="eq-accesos">
                ${p.estado === "PAGADO" ? '<button type="button" class="eq-boton" data-accion="PREPARACION">Iniciar preparación</button>' : ""}
                ${p.estado === "PREPARACION" ? '<button type="button" class="eq-boton" data-accion="LISTO_RECOJO">Marcar listo para recojo</button>' : ""}
                ${p.estado === "LISTO_RECOJO" ? '<button type="button" class="eq-boton" data-accion="ENTREGADO">Registrar entrega</button>' : ""}
                ${["PENDIENTE_PAGO","PAGADO","PREPARACION","LISTO_RECOJO"].includes(p.estado) ? '<button type="button" class="eq-secundario" data-accion="CANCELADO">Cancelar pedido</button>' : ""}
            </div>`;
    }

    function mostrarDetalle(datos) {
        pedido = datos;
        accion = null;
        formAccion.hidden = true;
        limpiarComprobante();
        $("dialogo-pedido-titulo").textContent = datos.numero;
        $("contenido-pedido-admin").innerHTML = detalleHtml(datos);
    }

    async function verPedido(numero) {
        pedido = null;
        formAccion.hidden = true;
        limpiarComprobante();
        $("contenido-pedido-admin").replaceChildren();
        $("dialogo-pedido-titulo").textContent = numero;
        respuesta.textContent = "Consultando pedido…";
        dialogo.showModal();
        try {
            const { datos } = await pedir("pedidos/" + numero);
            if (!dialogo.open || $("dialogo-pedido-titulo").textContent !== numero) return;
            mostrarDetalle(datos);
            respuesta.textContent = "";
        } catch (error) {
            respuesta.textContent = error.message || "No pudimos consultar el pedido.";
        }
    }

    async function verComprobante(idPago) {
        const actual = pedido;
        limpiarComprobante();
        respuesta.textContent = "Cargando comprobante…";
        try {
            const url = ORIGEN_API_PUBLICA + "/api/" + gestion + "pedidos/" + actual.numero + "/pagos/" + idPago + "/comprobante";
            const res = await Equipo.peticion(url);
            if (!res.ok) throw new Error("No pudimos abrir el comprobante.");
            const archivo = await res.blob();
            if (!dialogo.open || pedido !== actual) return;
            objetoURL = URL.createObjectURL(archivo);
            const vista = $("vista-comprobante");
            vista.src = objetoURL;
            vista.hidden = false;
            $("ampliar-comprobante").hidden = false;
            vista.scrollIntoView({ block: "nearest" });
            respuesta.textContent = "";
        } catch (error) {
            respuesta.textContent = error.message;
        }
    }

    function prepararAccion(clave, pago) {
        accion = { clave, pago };
        formAccion.reset();
        const referencia = pedido.modo !== "demo" && (clave === "aprobar" || (clave === "CANCELADO" && pedido.estado !== "PENDIENTE_PAGO"));
        const motivo = clave === "rechazar" || clave === "CANCELADO";
        $("campo-referencia").hidden = !referencia;
        formAccion.elements.referencia.required = referencia;
        $("campo-motivo").hidden = !motivo;
        formAccion.elements.motivo.required = motivo;
        $("titulo-accion").textContent = {
            aprobar: pedido.modo === "demo" ? "Aprueba este comprobante simulado." : "Confirma el importe y el abono en Yape. Registra el número de operación.",
            rechazar: "Indica por qué se rechaza el comprobante.",
            CANCELADO: referencia ? "Registra el reembolso efectuado y el motivo de cancelación." : "Indica el motivo de cancelación.",
            PREPARACION: "Confirma el inicio de preparación del pedido.",
            LISTO_RECOJO: "Confirma que el pedido está preparado para recojo.",
            ENTREGADO: "Confirma que la clienta ya recogió el pedido."
        }[clave];
        respuesta.textContent = "";
        formAccion.hidden = false;
        (referencia ? formAccion.elements.referencia : motivo ? formAccion.elements.motivo : formAccion.querySelector("button")).focus();
    }

    function imprimir() {
        const b = pedido.boleta;
        $("boleta-impresion").innerHTML = `<h1>Yulisa González — Estudio de Belleza</h1>
            ${pedido.modo === "demo" ? "<p>Demostración · Sin validez de pago</p>" : ""}
            <h2>Boleta interna ${escapar(b.numero_boleta)}</h2><p>Pedido ${escapar(pedido.numero)} · ${escapar(fecha(b.emitida_utc))}
            ${b.estado === "ANULADA" ? " · Anulada" : ""}</p><p>${escapar(pedido.contacto.nombre)}</p>
            <ul class="pedido-lineas">${pedido.productos.map((p) =>
                `<li><span>${p.cantidad} × ${escapar(p.nombre_producto)}</span><strong>${escapar(soles(p.importe))}</strong></li>`).join("")}</ul>
            <p>Total ${escapar(soles(b.total))}</p>`;
        window.print();
    }

    async function cargarCategorias() {
        try {
            ({ datos: categorias } = await pedir("categorias"));
            $("filas-categorias").innerHTML = categorias.map((c) =>
                `<tr><th scope="row">${escapar(c.nombre)}</th><td>${c.activa ? "Visible" : "Oculta"}</td>
                <td><button class="eq-secundario" type="button" data-editar-categoria="${c.id_categoria}">Editar</button></td></tr>`).join("");
            $("estado-categorias").textContent = categorias.length ? "" : "Aún no hay categorías.";
        } catch (error) {
            $("estado-categorias").textContent = error.message;
        }
    }

    async function cargarYape() {
        const cuadro = $("estado-yape-admin");
        try {
            const { datos } = await pedir("yape");
            cuadro.textContent = datos.habilitado ? "Pago habilitado para " + datos.numero + "."
                : datos.numero && datos.titular ? "Titular y número guardados. Carga el QR original para habilitar el pago."
                    : "El pago está deshabilitado.";
            const imagen = $("qr-admin");
            if (datos.habilitado) imagen.src = ORIGEN_API_PUBLICA + "/api/tienda/yape/qr?" + Date.now();
            imagen.hidden = !datos.habilitado;
            $("deshabilitar-yape").hidden = !datos.habilitado;
            $("form-yape").elements.numero.value = datos.numero || "";
            $("form-yape").elements.titular.value = datos.titular || "";
        } catch (error) {
            cuadro.textContent = error.message;
        }
    }

    document.querySelector(".pedidos-menu").addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-vista]");
        if (!boton) return;
        for (const opcion of document.querySelectorAll("[data-vista]")) {
            const activa = opcion === boton;
            opcion.setAttribute("aria-pressed", String(activa));
            $(opcion.dataset.vista).hidden = !activa;
        }
        if (boton.dataset.vista === "categorias") cargarCategorias();
        if (boton.dataset.vista === "yape") cargarYape();
    });
    $("filtro-pedidos").addEventListener("change", listar);
    $("pedidos-desde").addEventListener("change", listar);
    $("pedidos-hasta").addEventListener("change", listar);
    $("buscar-pedidos").addEventListener("input", () => {
        clearTimeout(buscarTemporizador);
        buscarTemporizador = setTimeout(listar, 200);
    });
    $("recargar-pedidos").addEventListener("click", listar);
    $("ver-nuevos-pedidos").addEventListener("click", listar);
    for (const boton of document.querySelectorAll("[data-modo]")) boton.addEventListener("click", () => {
        modo = boton.dataset.modo;
        ultimoPedido = undefined;
        $("aviso-demo-admin").hidden = modo !== "demo";
        $("nuevos-pedidos").hidden = true;
        $("filas-pedidos").replaceChildren();
        for (const dato of document.querySelectorAll("[data-indicador]")) dato.textContent = "—";
        for (const opcion of document.querySelectorAll("[data-modo]")) opcion.setAttribute("aria-pressed", String(opcion === boton));
        listar();
    });
    $("filas-pedidos").addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-pedido]");
        if (boton) verPedido(boton.dataset.pedido);
    });
    $("cerrar-pedido").addEventListener("click", () => dialogo.close());
    $("ampliar-comprobante").addEventListener("click", () => {
        if (!objetoURL) return;
        $("imagen-ampliada").src = objetoURL;
        $("comprobante-ampliado").showModal();
    });
    $("cerrar-ampliado").addEventListener("click", () => $("comprobante-ampliado").close());
    dialogo.addEventListener("close", limpiarComprobante);
    $("contenido-pedido-admin").addEventListener("click", (evento) => {
        const boton = evento.target.closest("button");
        if (!boton || !pedido) return;
        if (boton.dataset.comprobante) verComprobante(boton.dataset.comprobante);
        if (boton.dataset.accion) prepararAccion(boton.dataset.accion, boton.dataset.pago);
        if (boton.hasAttribute("data-imprimir")) imprimir();
    });
    formAccion.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (!accion || !pedido) return;
        const boton = formAccion.querySelector("[type=submit]");
        boton.disabled = true;
        try {
            const base = "pedidos/" + pedido.numero;
            const referencia = formAccion.elements.referencia.value;
            const motivo = formAccion.elements.motivo.value;
            const { datos } = accion.pago
                ? await pedir(base + "/pagos/" + accion.pago, json("PATCH", { aprobar: accion.clave === "aprobar", referencia, observacion: motivo }))
                : await pedir(base + "/estado", json("PATCH", { estado: accion.clave, motivo, reembolso: referencia }));
            if (dialogo.open && pedido?.numero === datos.numero) {
                mostrarDetalle(datos);
                respuesta.textContent = "Pedido actualizado.";
            }
            listar();
        } catch (error) {
            respuesta.textContent = error.message;
        } finally {
            boton.disabled = false;
        }
    });

    const formCategoria = $("form-categoria");
    formCategoria.addEventListener("reset", () => { categoriaId = null; });
    $("filas-categorias").addEventListener("click", (evento) => {
        const id = Number(evento.target.closest("[data-editar-categoria]")?.dataset.editarCategoria);
        const c = categorias.find((fila) => fila.id_categoria === id);
        if (!c) return;
        categoriaId = id;
        formCategoria.elements.nombre.value = c.nombre;
        formCategoria.elements.activa.checked = c.activa;
        formCategoria.elements.nombre.focus();
    });
    formCategoria.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const boton = formCategoria.querySelector("[type=submit]");
        boton.disabled = true;
        try {
            const modificacion = categoriaId === null ? "" : "/" + categoriaId;
            await pedir("categorias" + modificacion, json(categoriaId === null ? "POST" : "PUT", {
                nombre: formCategoria.elements.nombre.value, activa: formCategoria.elements.activa.checked
            }));
            formCategoria.reset();
            await cargarCategorias();
            $("estado-categorias").textContent = "Categoría guardada.";
        } catch (error) {
            $("estado-categorias").textContent = error.message;
        } finally {
            boton.disabled = false;
        }
    });
    const formYape = $("form-yape");
    $("zona-pegar-qr").addEventListener("paste", (evento) => {
        const archivo = [...(evento.clipboardData?.files || [])].find((f) => ["image/jpeg", "image/png", "image/webp"].includes(f.type));
        if (!archivo) {
            $("qr-seleccionado").textContent = "Copia el QR como imagen JPG, PNG o WEBP.";
            return;
        }
        evento.preventDefault();
        if (archivo.size > 1024 * 1024) {
            $("qr-seleccionado").textContent = "La imagen debe pesar como máximo 1 MB.";
            return;
        }
        const transferencia = new DataTransfer();
        transferencia.items.add(new File([archivo], "qr-oficial", { type: archivo.type }));
        formYape.elements.qr.files = transferencia.files;
        $("qr-seleccionado").textContent = "Imagen pegada. Guarda el destino para habilitar el pago.";
    });
    formYape.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const boton = formYape.querySelector("[type=submit]");
        boton.disabled = true;
        try {
            await pedir("yape", { method: "PUT", body: new FormData(formYape) });
            formYape.elements.qr.value = "";
            $("qr-seleccionado").textContent = "";
            await cargarYape();
        } catch (error) {
            $("estado-yape-admin").textContent = error.message;
        } finally {
            boton.disabled = false;
        }
    });
    $("deshabilitar-yape").addEventListener("click", async () => {
        if (!confirm("¿Deshabilitar el pago por Yape en la tienda?")) return;
        try {
            await pedir("yape", { method: "DELETE" });
            await cargarYape();
        } catch (error) {
            $("estado-yape-admin").textContent = error.message;
        }
    });
    if (new URLSearchParams(location.search).get("modo") === "demo") document.querySelector('[data-modo="demo"]').click();
    else listar();
    setInterval(() => {
        if (!document.hidden && !$("ordenes").hidden) actualizarIndicadores();
    }, 12000);
    if (new URLSearchParams(location.search).get("vista") === "categorias") {
        document.querySelector('[data-vista="categorias"]').click();
    }
})();
