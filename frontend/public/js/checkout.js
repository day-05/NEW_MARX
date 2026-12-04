(() => {
    const $ = (id) => document.getElementById(id);
    const parametros = new URLSearchParams(location.search);
    const id = parametros.get("producto");
    const demo = parametros.get("modo") === "demo";
    const modo = demo ? "demo" : "real";
    const formulario = $("datos-compra");
    const claveIntento = "yulisa.tienda.intento.v1";
    const duenoCompra = Tienda.ambito();
    const pago = crearPagoTienda($("pago-checkout"), confirmar);
    let seleccion = [], cotizacion, habilitado = false, ocupado = false, intentoMemoria, sesion;
    let revisionCotizacion = 0;

    function activar(etapa) {
        for (const panel of document.querySelectorAll("[data-etapa]")) panel.hidden = Number(panel.dataset.etapa) !== etapa;
        for (const indicador of document.querySelectorAll("[data-paso]")) {
            const n = Number(indicador.dataset.paso);
            if (n === etapa) indicador.setAttribute("aria-current", "step");
            else indicador.removeAttribute("aria-current");
            indicador.classList.toggle("completo", n < etapa);
        }
        const destino = document.querySelector(`[data-etapa="${etapa}"] h2`);
        if (destino) {
            destino.tabIndex = -1;
            destino.focus({ preventScroll: true });
        }
    }

    function controles() {
        $("ir-datos").disabled = !habilitado || !cotizacion?.disponible;
        $("enviar-pedido").disabled = ocupado || $("ir-datos").disabled;
    }

    function pintarResumen(lineas, total) {
        $("productos-checkout").innerHTML = Tienda.lineas(lineas);
        $("total-checkout").querySelector("strong").textContent = Tienda.soles(total);
        $("total-checkout").hidden = false;
    }

    async function cotizar() {
        const revision = ++revisionCotizacion;
        seleccion = id === null ? Tienda.leerBolsa(duenoCompra) : /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647
            ? [{ id_producto: Number(id), cantidad: 1 }] : [];
        cotizacion = null;
        controles();
        $("total-checkout").hidden = true;
        $("revisar-checkout").hidden = true;
        $("productos-checkout").replaceChildren();
        if (!seleccion.length) {
            $("estado-checkout").textContent = id === null ? "Tu bolsa está vacía." : "Revisa el producto seleccionado.";
            return;
        }
        $("estado-checkout").textContent = "Consultando precios y disponibilidad…";
        try {
            const resultado = await Tienda.api("cotizacion", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ productos: seleccion, modo })
            });
            if (revision !== revisionCotizacion || duenoCompra !== Tienda.ambito()) return;
            cotizacion = resultado;
            pintarResumen(cotizacion.datos, cotizacion.total);
            $("estado-checkout").textContent = cotizacion.disponible
                ? "La reserva de stock empieza al crear el pedido."
                : "Ajusta los productos o las cantidades sin disponibilidad.";
            controles();
        } catch {
            if (revision !== revisionCotizacion) return;
            $("estado-checkout").textContent = "No pudimos verificar la bolsa.";
            $("revisar-checkout").hidden = false;
        }
    }

    async function verificarYape() {
        try {
            const { datos } = await Tienda.api("yape");
            habilitado = demo ? datos.demo_disponible : datos.habilitado;
            $("estado-yape").textContent = demo
                ? (habilitado ? "Practica el flujo completo con un comprobante simulado." : "La demostración está disponible desde localhost.")
                : (habilitado ? "Puedes pagar por Yape después de registrar el pedido." : "Las compras reales se habilitarán cuando el estudio configure su Yape oficial.");
            if (!demo && datos.demo_disponible) {
                const url = new URL(location.href);
                url.searchParams.set("modo", "demo");
                $("activar-demo").href = url.pathname.split("/").pop() + url.search;
                $("activar-demo").hidden = false;
            }
        } catch {
            $("estado-yape").textContent = "No pudimos consultar la modalidad de pago. Actualiza la página para reintentar.";
        }
        controles();
    }

    function retirarComprados(comprados) {
        if (id !== null || demo) return;
        const anteriores = new Map(comprados.map((p) => [p.id_producto, p.cantidad]));
        const bolsa = Tienda.leerBolsa(duenoCompra).map((p) => ({
            ...p, cantidad: p.cantidad - (anteriores.get(p.id_producto) || 0)
        })).filter((p) => p.cantidad > 0);
        Tienda.guardarBolsa(bolsa, duenoCompra);
    }

    function confirmar(pedido) {
        pago.limpiar();
        activar(4);
        $("confirmacion-numero").textContent = pedido.numero;
        $("confirmacion-estado").textContent = Tienda.estado(pedido.estado);
        $("confirmacion-mensaje").hidden = pedido.estado !== "PENDIENTE_VALIDACION";
        $("confirmacion-clave").textContent = sesion.clave;
    }

    function mostrarPedido(pedido) {
        pintarResumen(pedido.productos, pedido.total);
        $("estado-checkout").textContent = pedido.numero + " · " + Tienda.estado(pedido.estado);
        $("modo-demo").hidden = pedido.modo !== "demo";
        if (pedido.estado === "PENDIENTE_PAGO") {
            activar(3);
            pago.abrir(pedido, sesion);
        } else confirmar(pedido);
    }

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if ($("enviar-pedido").disabled) return;
        if (duenoCompra !== Tienda.ambito()) {
            location.reload();
            return;
        }
        if (!globalThis.crypto?.randomUUID) {
            $("estado-pedido").textContent = "Abre la tienda por HTTPS o en localhost para comprar.";
            return;
        }
        ocupado = true;
        controles();
        $("estado-pedido").textContent = "Registrando el pedido y reservando stock…";
        try {
            const datos = new FormData(formulario);
            const contacto = Object.fromEntries(["dni", "telefono", "nombres", "apellidos", "email"].map((k) => [k, datos.get(k).trim()]));
            const body = { productos: seleccion, total: cotizacion.total, modo, ...(demo ? {} : { contacto }),
                consentimiento: datos.get("consentimiento") === "on" };
            const texto = JSON.stringify(body);
            const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
            const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
            const firma = hex(new Uint8Array(digest));
            const previo = intentoMemoria || Tienda.leerSesion(claveIntento, duenoCompra);
            const intento = previo?.firma === firma ? previo : {
                firma, idempotencia: crypto.randomUUID(), clave: hex(crypto.getRandomValues(new Uint8Array(32)))
            };
            intentoMemoria = intento;
            Tienda.guardarSesion(intento, claveIntento, duenoCompra);
            const { datos: pedido } = await Tienda.api("pedidos", {
                method: "POST", body: texto,
                headers: { "Content-Type": "application/json", "Idempotency-Key": intento.idempotencia, "X-Tienda-Clave": intento.clave }
            });
            sesion = { numero: pedido.numero, clave: intento.clave };
            Tienda.guardarSesion(sesion, undefined, duenoCompra);
            retirarComprados(body.productos);
            intentoMemoria = null;
            Tienda.guardarSesion(null, claveIntento, duenoCompra);
            if (duenoCompra !== Tienda.ambito()) {
                location.reload();
                return;
            }
            mostrarPedido(pedido);
        } catch (error) {
            $("estado-pedido").textContent = error.message || "No pudimos registrar el pedido.";
            if (error.estado === 409) await cotizar();
        } finally {
            ocupado = false;
            controles();
        }
    });
    $("ir-datos").addEventListener("click", () => activar(2));
    $("volver-bolsa").addEventListener("click", () => activar(1));
    $("revisar-checkout").addEventListener("click", cotizar);
    $("modo-demo").hidden = !demo;
    if (demo) {
        $("aviso-datos-demo").hidden = false;
        for (const [campo, valor] of Object.entries({ dni: "00000000", telefono: "000000000", nombres: "Clienta", apellidos: "Demostración" })) {
            formulario.elements[campo].value = valor;
            formulario.elements[campo].readOnly = true;
        }
        formulario.elements.email.readOnly = true;
    }
    async function iniciar() {
        if (parametros.has("continuar")) {
            sesion = Tienda.leerSesion();
            if (sesion?.numero && sesion.clave) {
                try {
                    const { datos } = await Tienda.api("pedidos/" + sesion.numero, { headers: { "X-Tienda-Clave": sesion.clave } });
                    mostrarPedido(datos);
                    return;
                } catch { /* Se puede iniciar otra selección desde la bolsa. */ }
            }
        }
        await Promise.all([cotizar(), verificarYape()]);
    }
    window.addEventListener("storage", (evento) => {
        if (["usuario", "token"].includes(evento.key) && duenoCompra !== Tienda.ambito()) location.reload();
        else if (id === null && evento.key === Tienda.claveBolsa(duenoCompra) &&
            document.querySelector('[data-etapa="1"]:not([hidden])')) cotizar();
    });
    iniciar();
})();
