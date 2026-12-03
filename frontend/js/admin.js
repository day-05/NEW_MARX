(() => {
    const {api, icono, escapar, sol, peticion} = Equipo;
    const lista = document.getElementById("lista-pagos");
    const mensaje = document.getElementById("mensaje-pagos");
    const dialogo = document.getElementById("dialogo-pago");
    const detalle = document.getElementById("detalle-pago");
    const titulo = document.getElementById("titulo-pago");
    let urlVisual;
    let revision = 0;
    dialogo.addEventListener("close", () => { revision++; if (urlVisual) URL.revokeObjectURL(urlVisual); urlVisual = undefined; });
    async function cargar() {
        mensaje.textContent = "Consultando adelantos…";
        try {
            const {datos} = await api("pagos/pendientes");
            document.getElementById("avance-pagos").textContent = sol(datos.reduce((s,p) => s + Number(p.monto),0));
            document.getElementById("cantidad-pagos").textContent = datos.length;
            lista.replaceChildren(...datos.map(tarjeta));
            mensaje.textContent = datos.length ? "" : "No hay adelantos por validar.";
        } catch (error) { lista.replaceChildren(); mensaje.textContent=error.message; }
    }
    function tarjeta(pago) {
        const nodo = document.createElement("article");
        nodo.className = "eq-superficie eq-flex";
        nodo.innerHTML = `<div><h3>${escapar([pago.nombres,pago.apellidos].filter(Boolean).join(" ") || "Cliente registrado")}</h3>
            <p>Cita ${Number(pago.id_cita)} · ${escapar(pago.metodo_pago)} · <strong>${sol(pago.monto)}</strong></p></div>
            <div class="eq-accesos"><button type="button" class="eq-secundario" data-voucher>${icono("ojo")} Comprobante</button>
                <button type="button" class="eq-boton" data-aprobar>${icono("comprobar")} Aprobar</button>
                <button type="button" class="eq-secundario" data-rechazar>Rechazar</button></div>`;
        const ver = nodo.querySelector("[data-voucher]");
        ver.disabled = !pago.voucher_url;
        ver.addEventListener("click", () => verComprobante(pago.voucher_url));
        nodo.querySelector("[data-aprobar]").addEventListener("click", () => resolver(pago, "aprobar"));
        nodo.querySelector("[data-rechazar]").addEventListener("click", () => resolver(pago, "rechazar"));
        return nodo;
    }
    async function verComprobante(ruta) {
        if (!/^\/uploads\/vouchers\/[a-z0-9_.-]+$/i.test(ruta)) return;
        const actual = ++revision;
        titulo.textContent = "Comprobante del adelanto";
        detalle.textContent = "Cargando comprobante…";
        dialogo.showModal();
        try {
            const respuesta = await peticion("http://localhost:3000" + ruta);
            if (!respuesta.ok) throw new Error("No pudimos abrir el comprobante.");
            const imagen = await respuesta.blob();
            if (actual !== revision || !dialogo.open) return;
            if (!["image/png","image/jpeg","image/webp"].includes(imagen.type)) {
                throw new Error("El comprobante no tiene un formato de imagen compatible.");
            }
            urlVisual = URL.createObjectURL(imagen);
            const foto = document.createElement("img");
            foto.className = "eq-comprobante";
            foto.alt = "Comprobante de adelanto";
            foto.src = urlVisual;
            detalle.replaceChildren(foto);
        } catch (error) { if (actual === revision) detalle.textContent = error.message; }
    }
    function resolver(pago, accion) {
        titulo.textContent = accion === "aprobar" ? "Aprobar adelanto" : "Rechazar adelanto";
        detalle.innerHTML = `<form class="eq-pila"><p>Adelanto de <strong>${sol(pago.monto)}</strong> para la cita ${Number(pago.id_cita)}.</p>
            ${accion === "rechazar" ? '<label class="campo">Motivo <textarea name="motivo" rows="3" required></textarea></label>' : ""}
            <button type="submit" class="eq-boton">Confirmar</button><p role="status"></p></form>`;
        const form = detalle.querySelector("form");
        const confirmar = form.querySelector("button");
        form.addEventListener("submit",async (evento) => {
            evento.preventDefault();
            const observacion = form.elements.motivo?.value.trim();
            const aviso = form.querySelector('[role="status"]');
            if (accion === "rechazar" && !observacion) { aviso.textContent = "Indica un motivo."; return; }
            confirmar.disabled = true;
            try {
                await api("pagos/" + encodeURIComponent(pago.id_pago) + "/" + accion, {
                    method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify({observacion})
                });
                dialogo.close();
                await cargar();
            } catch (error) { aviso.textContent = error.message; }
            finally { confirmar.disabled = false; }
        });
        dialogo.showModal();
    }
    document.getElementById("btn-actualizar").addEventListener("click",cargar);
    cargar();
})();
