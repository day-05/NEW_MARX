function crearPagoTienda(formulario, enviado) {
    formulario.innerHTML = `
        <div class="pago-cabecera"><div><p class="rotulo-tienda">Pago del pedido</p><h2>Yape</h2></div>
            <div class="pago-temporizador"><span>Reserva de stock</span><strong data-pago="tiempo">—</strong></div></div>
        <p class="aviso-demo" data-pago="aviso" hidden>Demostración · Este QR no permite transferencias.</p>
        <p class="alerta-compra" data-pago="error-rechazo" role="status" hidden></p>
        <div class="pago-destino" data-pago="destino" hidden>
            <img data-pago="qr" alt="" width="172" height="172">
            <dl><dt>Titular</dt><dd data-pago="titular"></dd><dt>Número</dt><dd data-pago="numero"></dd>
                <dt>Monto exacto</dt><dd class="pago-monto" data-pago="monto"></dd></dl>
        </div>
        <div class="subir-comprobante">
            <label data-pago="archivo" class="archivo-compra">Adjuntar comprobante
                <input name="comprobante" type="file" accept="image/jpeg,image/png,image/webp">
                <small>JPG, PNG o WEBP · máximo 5 MB</small></label>
            <button class="boton-tienda secundario" type="button" data-pago="simular" hidden>Generar comprobante simulado</button>
            <img class="preview-compra" data-pago="vista" alt="Vista previa del comprobante" hidden>
            <button class="boton-tienda" type="submit" disabled>Enviar a revisión</button>
            <p data-pago="estado" role="status"></p>
        </div>`;
    const $ = (clave) => formulario.querySelector("[data-pago=" + clave + "]");
    const boton = formulario.querySelector("[type=submit]");
    const archivo = formulario.elements.comprobante;
    let pedido, sesion, intervalo, preview, intento, vigente = false, esperando = false;
    function limpiar() {
        formulario.hidden = true;
        clearInterval(intervalo);
        if (preview) URL.revokeObjectURL(preview);
        preview = null;
        $("vista").removeAttribute("src");
        $("vista").hidden = true;
        formulario.reset();
    }
    function habilitar() {
        boton.disabled = esperando || !vigente || !pedido || (pedido.modo === "demo" ? !$("simular").hidden : !archivo.files[0]);
    }
    function mostrarArchivo() {
        if (preview) URL.revokeObjectURL(preview);
        preview = null;
        const file = archivo.files[0];
        if (file && (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5242880)) {
            archivo.value = "";
            $("estado").textContent = "Selecciona una imagen JPG, PNG o WEBP de hasta 5 MB.";
        } else {
            $("estado").textContent = "";
            if (file) preview = URL.createObjectURL(file);
        }
        if (preview) $("vista").src = preview;
        else $("vista").removeAttribute("src");
        $("vista").hidden = !preview;
        habilitar();
    }
    archivo.addEventListener("change", mostrarArchivo);
    $("simular").addEventListener("click", () => {
        $("vista").src = "assets/tienda/comprobante-demo.svg";
        $("vista").hidden = false;
        $("simular").hidden = true;
        habilitar();
    });
    formulario.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (boton.disabled) return;
        const demo = pedido.modo === "demo", contenido = demo ? "demo" : archivo.files[0];
        if (!globalThis.crypto?.randomUUID) {
            $("estado").textContent = "Abre la tienda por HTTPS o en localhost para enviar el comprobante.";
            return;
        }
        if (intento?.contenido !== contenido) intento = { contenido, id: crypto.randomUUID() };
        esperando = true;
        habilitar();
        $("estado").textContent = "Enviando comprobante…";
        try {
            const { datos } = await Tienda.api("pedidos/" + sesion.numero + (demo ? "/comprobante-demo" : "/comprobante"), {
                method: "POST", headers: { "X-Tienda-Clave": sesion.clave, "Idempotency-Key": intento.id },
                ...(demo ? {} : { body: new FormData(formulario) })
            });
            intento = null;
            limpiar();
            enviado(datos);
        } catch (error) {
            $("estado").textContent = error.message || "No pudimos enviar el comprobante.";
        } finally {
            esperando = false;
            habilitar();
        }
    });
    async function abrir(datos, credenciales) {
        limpiar();
        pedido = datos;
        sesion = credenciales;
        intento = null;
        if (pedido.estado !== "PENDIENTE_PAGO") return;
        vigente = false;
        const demo = pedido.modo === "demo";
        formulario.hidden = false;
        $("estado").textContent = "";
        $("destino").hidden = true;
        $("archivo").hidden = demo;
        archivo.required = !demo;
        $("simular").hidden = true;
        $("aviso").hidden = !demo;
        $("monto").textContent = Tienda.soles(pedido.total);
        $("error-rechazo").hidden = !pedido.rechazo;
        $("error-rechazo").textContent = pedido.rechazo ? "Necesitamos otro comprobante. Motivo: " + pedido.rechazo : "";
        habilitar();
        try {
            const yape = demo ? { habilitado: true, titular: "Demostración universitaria", numero: null } : (await Tienda.api("yape")).datos;
            if (pedido !== datos || formulario.hidden) return;
            if (!yape.habilitado) {
                $("estado").textContent = "El estudio aún no tiene configurado Yape.";
                return;
            }
            $("qr").src = demo ? "assets/tienda/qr-demo.svg" : ORIGEN_API_PUBLICA + "/api/tienda/yape/qr";
            $("qr").alt = demo ? "QR de demostración sin opción de pago" : "QR oficial de Yape";
            $("titular").textContent = yape.titular;
            $("numero").textContent = yape.numero || "Sin número de pago";
            $("destino").hidden = false;
            $("simular").hidden = !demo;
            const actualizar = () => {
                const segundos = Math.max(0, Math.ceil((Date.parse(datos.vence_pago_utc) - Date.now()) / 1000));
                $("tiempo").textContent = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
                vigente = segundos > 0;
                if (!vigente) $("estado").textContent = "La reserva venció. Consulta el estado del pedido antes de continuar.";
                habilitar();
            };
            actualizar();
            intervalo = setInterval(actualizar, 1000);
        } catch {
            $("estado").textContent = "No pudimos consultar el destino del pago.";
        }
    }
    return { abrir, limpiar };
}
