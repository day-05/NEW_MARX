(() => {
    const duenoSeguimiento = Tienda.ambito();
    window.addEventListener("storage", (evento) => {
        if (["usuario", "token"].includes(evento.key) && duenoSeguimiento !== Tienda.ambito()) location.reload();
    });
    const $ = (id) => document.getElementById(id);
    const { escapar, soles, fecha } = Tienda;
    const formulario = $("consultar-pedido");
    const estado = $("estado-consulta");
    const pago = crearPagoTienda($("comprobante-pedido"), (pedido) => {
        estado.textContent = "Comprobante recibido. Consulta esta página para ver la decisión.";
        pintar(pedido);
    });
    let sesion = Tienda.leerSesion();

    function pintar(pedido) {
        const b = pedido.boleta;
        $("detalle-seguimiento").innerHTML = `
            ${pedido.modo === "demo" ? '<p class="aviso-demo">Pedido de demostración · Sin transferencia</p>' : ""}
            <p class="rotulo-tienda">${escapar(pedido.numero)}</p>
            <p class="etiqueta-pedido">${escapar(Tienda.estado(pedido.estado))}</p>
            ${pedido.rechazo ? `<p class="alerta-compra">Pago rechazado. ${escapar(pedido.rechazo)}</p>` : ""}
            ${pedido.estado === "LISTO_RECOJO" ? "<p>Presenta tu número de pedido al recogerlo en el estudio.</p>" : ""}
            <h3 class="titulo-historial">Historial del pedido</h3>
            ${Tienda.historial(pedido.historial)}
            <h3 class="titulo-historial">Productos</h3>
            ${Tienda.lineas(pedido.productos)}
            <p class="fila-total"><span>Total ${pedido.modo === "demo" ? "simulado" : ""}</span><strong>${escapar(soles(pedido.total))}</strong></p>
            ${b ? `<div class="nota-tienda nota-boleta"><h3>Boleta interna ${escapar(b.numero_boleta)}</h3>
                <p>Yulisa González — Estudio de Belleza</p><p>${escapar(fecha(b.emitida_utc))} · ${b.estado === "ANULADA" ? "Anulada" : "Emitida"}</p></div>` : ""}
        `;
        $("imprimir-boleta-tienda").hidden = !b;
        pago.abrir(pedido, sesion);
    }

    async function consultar() {
        const boton = formulario.querySelector("[type=submit]");
        boton.disabled = true;
        estado.textContent = "Consultando el pedido…";
        pago.limpiar();
        $("guardar-clave").hidden = true;
        $("imprimir-boleta-tienda").hidden = true;
        const actual = { numero: formulario.elements.numero.value.trim().toUpperCase(), clave: formulario.elements.clave.value.trim().toLowerCase() };
        try {
            const { datos } = await Tienda.api("pedidos/" + encodeURIComponent(actual.numero), { headers: { "X-Tienda-Clave": actual.clave } });
            sesion = actual;
            Tienda.guardarSesion(sesion, undefined, duenoSeguimiento);
            $("clave-pedido").textContent = actual.clave;
            $("guardar-clave").hidden = false;
            estado.textContent = "";
            pintar(datos);
        } catch (error) {
            $("detalle-seguimiento").textContent = "Revisa el número y la clave del pedido.";
            estado.textContent = error.message || "No pudimos consultar el pedido.";
        } finally {
            boton.disabled = false;
        }
    }
    formulario.addEventListener("submit", (e) => { e.preventDefault(); consultar(); });
    $("copiar-clave").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(sesion.clave);
            estado.textContent = "Clave copiada.";
        } catch {
            estado.textContent = "Puedes seleccionar y copiar la clave que se muestra.";
        }
    });
    $("imprimir-boleta-tienda").addEventListener("click", () => window.print());
    if (sesion?.numero && sesion.clave) {
        formulario.elements.numero.value = sesion.numero;
        formulario.elements.clave.value = sesion.clave;
        consultar();
    }
})();
