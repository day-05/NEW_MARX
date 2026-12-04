(() => {
    const { api, activarFiltro, editor, icono, escapar, estado } = Equipo;
    const formulario = document.getElementById("formulario-servicio");
    const lista = document.getElementById("lista-servicios");
    const mensaje = document.getElementById("mensaje");
    const dialogo = editor(formulario.id, "Servicio");
    const titulo = dialogo.querySelector("h2");
    let editando = null;
    lista.classList.add("eq-portadas");
    const barra = activarFiltro({
        lista: "#lista-servicios", etiqueta: "Buscar servicio",
        configuraciones: [
            { nombre:"Estado", atributo:"estado", opciones:[["Activo","activo"],["Inactivo","inactivo"]] }
        ]
    });
    const nuevo = document.createElement("button");
    nuevo.type = "button";
    nuevo.className = "eq-boton";
    nuevo.innerHTML = icono("mas") + " Nuevo servicio";
    barra.append(nuevo);
    const aviso = document.createElement("p");
    aviso.setAttribute("role","status");
    barra.after(aviso);
    const campo = (id) => document.getElementById(id);
    const categoriaDe = ({ nombre, categoria }) => {
        if (categoria) return categoria;
        const n = nombre.toLowerCase();
        if (/alisado|cabello|capilar|color|tinte|peinado|corte/.test(n)) return "Cabello";
        if (/ceja|pestaña/.test(n)) return "Cejas";
        if (/facial|botox|rostro/.test(n)) return "Faciales";
        if (/mano|uña|manicure|pedicure/.test(n)) return "Manos y uñas";
        return "Otros";
    };
    function mostrarPrecio() {
        const modo = campo("modalidad_precio").value;
        for (const [id, visible] of [["precio", modo === "FIJO"], ["precio_desde", modo === "DESDE"], ["precio_hasta", modo === "DESDE"]]) {
            const input = campo(id);
            input.closest(".campo").hidden = !visible;
            input.disabled = !visible;
            input.required = visible && id !== "precio_hasta";
        }
    }
    campo("modalidad_precio").addEventListener("change", mostrarPrecio);
    function abrir(servicio = null) {
        formulario.reset();
        editando = servicio?.id_servicio ?? null;
        titulo.textContent = servicio ? "Editar servicio" : "Nuevo servicio";
        mensaje.textContent = "";
        if (servicio) {
            for (const id of ["nombre","descripcion","precio","imagen_url","categoria","precio_desde","precio_hasta"]) campo(id).value = servicio[id] ?? "";
            campo("modalidad_precio").value = servicio.modalidad_precio || "FIJO";
            campo("duracion").value = servicio.duracion_minutos;
        }
        mostrarPrecio();
        dialogo.showModal();
    }
    function tarjeta(servicio) {
        const nodo = document.createElement("article");
        nodo.className = "servicio-admin";
        const categoria = categoriaDe(servicio);
        const activo = Boolean(servicio.estado);
        nodo.dataset.filtrable = "true";
        nodo.dataset.categoria = categoria;
        nodo.dataset.estado = activo ? "activo" : "inactivo";
        nodo.dataset.busqueda = [servicio.nombre, servicio.descripcion, categoria].filter(Boolean).join(" ");
        let portada = '<div class="eq-sin-foto"><img src="assets/branding/isotipo-dorado.png" alt=""></div>';
        const foto = fotoCatalogo(servicio,"servicios");
        if (foto && !foto.referencia) portada = `<img class="imagen-servicio" src="${escapar(foto.src)}" alt="">`;
        nodo.innerHTML = `${portada}<h3>${escapar(servicio.nombre)}</h3><p>${escapar(servicio.descripcion || categoria)}</p>
            <p><strong>${escapar(precioServicio(servicio))}</strong> · ${Number(servicio.duracion_minutos)} min</p>
            <p>${estado(activo ? "ACTIVO" : "INACTIVO")}</p>
            <div class="eq-accesos"><button type="button" class="eq-secundario" data-editar>${icono("editar")} Editar</button>
            ${activo ? `<button type="button" class="eq-secundario" data-desactivar>${icono("eliminar")} Desactivar</button>` : ""}</div>`;
        if (!activo) nodo.querySelector("[data-editar]").disabled = true;
        else nodo.querySelector("[data-editar]").addEventListener("click", () => abrir(servicio));
        nodo.querySelector("[data-desactivar]")?.addEventListener("click", async () => {
            if (!confirm("¿Desactivar " + servicio.nombre + "? Dejará de aparecer en el catálogo.")) return;
            try {
                await api("servicios/" + encodeURIComponent(servicio.id_servicio), { method:"DELETE" });
                await cargar();
            } catch (error) { aviso.textContent = error.message; }
        });
        return nodo;
    }
    async function cargar() {
        lista.textContent = "Cargando servicios…";
        try {
            const { datos } = await api("servicios/gestion");
            lista.replaceChildren(...datos.map(tarjeta));
            if (!datos.length) lista.textContent = "No hay servicios registrados.";
        } catch (error) { lista.textContent = error.message; }
    }
    nuevo.addEventListener("click", () => abrir());
    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (!formulario.reportValidity()) return;
        const cuerpo = {
            nombre: campo("nombre").value.trim(), descripcion: campo("descripcion").value.trim() || null,
            precio: campo("precio").value, duracion_minutos: Number(campo("duracion").value),
            categoria: campo("categoria").value.trim(), modalidad_precio: campo("modalidad_precio").value,
            precio_desde: campo("precio_desde").value, precio_hasta: campo("precio_hasta").value,
            imagen_url: campo("imagen_url").value.trim() || null
        };
        if (!cuerpo.nombre || cuerpo.precio < 0 || cuerpo.duracion_minutos <= 0) {
            mensaje.textContent = "Completa el nombre, precio y duración del servicio.";
            return;
        }
        const guardar = formulario.querySelector('button[type="submit"]');
        guardar.disabled = true;
        try {
            const resultado = await api(editando ? "servicios/" + encodeURIComponent(editando) : "servicios", {
                method: editando ? "PUT" : "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(cuerpo)
            });
            dialogo.close();
            aviso.textContent = resultado.mensaje;
            await cargar();
        } catch (error) { mensaje.textContent = error.message; }
        finally { guardar.disabled = false; }
    });
    cargar();
})();
