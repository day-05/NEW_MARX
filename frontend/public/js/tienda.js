(() => {
    const $ = (id) => document.getElementById(id);
    const { escapar, soles } = Tienda;
    const dialogoBolsa = $("dialogo-bolsa");
    const dialogoProducto = $("dialogo-producto");
    let productos = new Map();
    let bolsa = Tienda.leerBolsa();
    let categoria = "";
    let aviso;
    let verificando = false;

    function sinFoto() {
        return `<span class="sin-foto"><svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.3">
            <rect x="7" y="9" width="34" height="30" rx="2"/><circle cx="28" cy="19" r="3.5"/>
            <path d="m8 32 10-10 9 9 4-4 9 8"/></svg><span>Fotografía no disponible</span></span>`;
    }

    function imagen(p, cargar = "lazy") {
        const foto = fotoCatalogo(p, "productos");
        return foto
            ? `<img class="foto-producto" src="${escapar(foto.src)}" alt="${escapar((foto.ilustrativa ? 'Ilustración de ' : '') + p.nombre)}" loading="${cargar}" width="400" height="360">`
            : sinFoto();
    }

    function acciones(p) {
        if (!p.disponible) return "";
        return `<div class="acciones-tienda">
            <button type="button" class="boton-tienda" data-agregar="${p.id_producto}">Agregar a la bolsa</button>
            <a class="boton-tienda secundario" href="checkout.html?producto=${p.id_producto}">Comprar ahora</a>
        </div>`;
    }

    function informacion(p) {
        return `<p class="producto-disponible" data-disponible="${p.disponible}">${p.disponible ? "Disponible" : "No disponible"}</p>
            <p class="descripcion-producto">${escapar(p.descripcion || "Consulta los detalles en el estudio.")}</p>
            <p class="precio-producto">${escapar(soles(p.precio))}</p>`;
    }

    function mostrarCatalogo() {
        const consulta = normalizarCatalogo($("buscar-producto").value.trim());
        const visibles = [...productos.values()].filter((p) =>
            (!categoria || categoria === p.categoria_slug) &&
            normalizarCatalogo([p.nombre, p.descripcion, p.categoria].filter(Boolean).join(" ")).includes(consulta));
        $("productos-tienda").innerHTML = visibles.map((p) => `<article class="tarjeta-producto">
            <button class="marco-producto" type="button" data-detalle="${p.id_producto}" aria-label="Ver detalle de ${escapar(p.nombre)}">${imagen(p)}</button>
            <div class="cuerpo-producto">
                ${fotoCatalogo(p, "productos")?.ilustrativa ? '<p class="rotulo-tienda">Imagen ilustrativa</p>' : ''}
                ${p.categoria ? `<p class="rotulo-tienda">${escapar(p.categoria)}</p>` : ""}
                <h3><button type="button" data-detalle="${p.id_producto}">${escapar(p.nombre)}</button></h3>
                ${informacion(p)}
                ${acciones(p)}
            </div>
        </article>`).join("");
        $("resultado-tienda").textContent = visibles.length === 1 ? "1 producto" : `${visibles.length} productos`;
        $("estado-tienda").textContent = visibles.length ? "" : "No encontramos productos con esa selección.";
    }

    function mostrarCategorias() {
        const categorias = new Map([...productos.values()].filter((p) => p.categoria_slug)
            .map((p) => [p.categoria_slug, p.categoria]));
        $("categorias-productos").hidden = !categorias.size;
        $("categorias-productos").innerHTML = [["", "Todos"], ...categorias].map(([slug, nombre]) =>
            `<button type="button" data-categoria="${escapar(slug)}" aria-pressed="${slug === categoria}">${escapar(nombre)}</button>`).join("");
    }

    function notificar(mensaje) {
        clearTimeout(aviso);
        const estado = $("aviso-bolsa");
        estado.hidden = false;
        estado.textContent = mensaje;
        aviso = setTimeout(() => { estado.hidden = true; }, 4500);
    }

    function mostrarBolsa() {
        $("contador-bolsa").textContent = bolsa.reduce((suma, p) => suma + p.cantidad, 0);
        $("ir-checkout").hidden = !bolsa.length;
        $("vaciar-bolsa").hidden = !bolsa.length;
        let subtotal = 0;
        $("lineas-bolsa").innerHTML = bolsa.length ? bolsa.map(({ id_producto: id, cantidad }) => {
            const p = productos.get(id);
            const nombre = p?.nombre || "Producto sin verificar";
            const importe = p?.disponible ? Math.round(p.precio * 100) * cantidad : null;
            if (importe !== null) subtotal += importe;
            return `<article class="linea-bolsa">
                <div class="miniatura-bolsa">${imagen(p || {})}</div>
                <div>
                    <h3>${escapar(nombre)}</h3>
                    <p>${importe === null ? "Consulta su disponibilidad en el resumen." : escapar(soles(importe / 100))}</p>
                    <div class="control-bolsa">
                        <button type="button" data-cantidad="${id}" data-cambio="-1" aria-label="Reducir cantidad de ${escapar(nombre)}" ${cantidad <= 1 ? "disabled" : ""}>−</button>
                        <span aria-label="Cantidad">${cantidad}</span>
                        <button type="button" data-cantidad="${id}" data-cambio="1" aria-label="Aumentar cantidad de ${escapar(nombre)}" ${cantidad >= 99 || !p?.disponible ? "disabled" : ""}>+</button>
                        <button type="button" class="quitar-bolsa" data-quitar="${id}" aria-label="Quitar ${escapar(nombre)}">Quitar</button>
                    </div>
                </div>
            </article>`;
        }).join("") : "<p>Tu bolsa está vacía.</p>";
        $("subtotal-bolsa").textContent = soles(subtotal / 100);
    }

    async function actualizarBolsa(id, cambio) {
        if (verificando) return;
        const dueno = Tienda.ambito();
        bolsa = Tienda.leerBolsa(dueno);
        const anterior = bolsa.find((p) => p.id_producto === id)?.cantidad || 0;
        const cantidad = cambio === 0 ? 0 : anterior + cambio;
        if (cantidad > 99) return notificar("Puedes seleccionar hasta 99 unidades por producto.");
        if (cambio > 0) {
            if (!anterior && bolsa.length >= 30) return notificar("Puedes seleccionar hasta 30 productos por compra.");
            verificando = true;
            notificar("Comprobando stock…");
            try {
                const cotizacion = await Tienda.api("cotizacion", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ productos: [{ id_producto: id, cantidad }] })
                });
                if (!cotizacion.disponible) return notificar("No hay stock para esa cantidad.");
                $("aviso-bolsa").hidden = true;
            } catch {
                return notificar("No pudimos comprobar el stock. Inténtalo de nuevo.");
            } finally {
                verificando = false;
            }
        }
        if (dueno !== Tienda.ambito()) return;
        bolsa = Tienda.leerBolsa(dueno);
        const posicion = bolsa.findIndex((p) => p.id_producto === id);
        if ((bolsa[posicion]?.cantidad || 0) !== anterior || (!anterior && bolsa.length >= 30)) {
            mostrarBolsa();
            return notificar("La bolsa cambió en otra pestaña. Inténtalo de nuevo.");
        }
        if (cantidad <= 0) bolsa = bolsa.filter((p) => p.id_producto !== id);
        else if (posicion !== -1) bolsa[posicion] = { id_producto: id, cantidad };
        else bolsa.push({ id_producto: id, cantidad });
        guardarCambios(dueno);
    }

    function guardarCambios(dueno = Tienda.ambito()) {
        if (!Tienda.guardarBolsa(bolsa, dueno)) {
            bolsa = Tienda.leerBolsa(dueno);
            notificar("El navegador no permitió guardar la bolsa.");
        }
        mostrarBolsa();
    }

    async function cargar() {
        $("reintentar-tienda").hidden = true;
        $("estado-tienda").textContent = "Cargando la selección del estudio…";
        try {
            const respuesta = await Tienda.api("productos");
            productos = new Map(respuesta.datos.map((p) => [p.id_producto, p]));
            mostrarCategorias();
            mostrarCatalogo();
            mostrarBolsa();
        } catch {
            $("estado-tienda").textContent = "La tienda no está disponible en este momento.";
            $("reintentar-tienda").hidden = false;
        }
    }

    document.addEventListener("click", async (evento) => {
        const boton = evento.target.closest("button");
        if (!boton) return;
        const datos = boton.dataset;
        if (boton.hasAttribute("data-cerrar")) boton.closest("dialog").close();
        if (datos.categoria !== undefined) {
            categoria = datos.categoria;
            for (const opcion of $("categorias-productos").querySelectorAll("button")) {
                opcion.setAttribute("aria-pressed", String(opcion === boton));
            }
            mostrarCatalogo();
        }
        if (datos.detalle) {
            const p = productos.get(Number(datos.detalle));
            if (!p) return;
            $("detalle-producto").innerHTML = `<div class="marco-producto">${imagen(p, "eager")}</div>
                <div class="cuerpo-producto">
                    ${p.categoria ? `<p class="rotulo-tienda">${escapar(p.categoria)}</p>` : ""}
                    ${fotoCatalogo(p, "productos")?.ilustrativa ? '<p class="rotulo-tienda">Imagen ilustrativa</p>' : ''}
                    <h2 id="detalle-titulo">${escapar(p.nombre)}</h2>
                    ${informacion(p)}
                    <p class="descripcion-producto">${p.presentacion ? `<strong>Presentación</strong> ${escapar(p.presentacion)}` : "Formato y contenido por confirmar con el estudio."}</p>
                    ${acciones(p)}
                </div>`;
            dialogoProducto.showModal();
        }
        if (datos.agregar) {
            if (dialogoProducto.open) dialogoProducto.close();
            if (!dialogoBolsa.open) dialogoBolsa.showModal();
            await actualizarBolsa(Number(datos.agregar), 1);
        }
        if (datos.cantidad || datos.quitar) {
            const id = Number(datos.cantidad || datos.quitar);
            await actualizarBolsa(id, Number(datos.cambio || 0));
            const siguiente = `[data-cantidad="${id}"][data-cambio="${datos.cambio}"]:not(:disabled)`;
            if (dialogoBolsa.open) (dialogoBolsa.querySelector(siguiente) || dialogoBolsa.querySelector("[data-cerrar]")).focus();
        }
    });

    $("abrir-bolsa").addEventListener("click", () => dialogoBolsa.showModal());
    $("vaciar-bolsa").addEventListener("click", () => {
        if (!verificando) {
            bolsa = [];
            guardarCambios();
            dialogoBolsa.querySelector("[data-cerrar]").focus();
        }
    });
    $("buscar-producto").addEventListener("input", () => { if ($("reintentar-tienda").hidden && productos.size) mostrarCatalogo(); });
    $("reintentar-tienda").addEventListener("click", cargar);
    document.addEventListener("error", (evento) => {
        const img = evento.target;
        if (!img.classList?.contains("foto-producto")) return;
        img.insertAdjacentHTML("afterend", sinFoto());
        img.remove();
    }, true);
    window.addEventListener("storage", (evento) => {
        if (!evento.key || [Tienda.claveBolsa(), "usuario", "token"].includes(evento.key)) {
            bolsa = Tienda.leerBolsa();
            mostrarBolsa();
        }
    });
    window.addEventListener("pageshow", () => {
        bolsa = Tienda.leerBolsa();
        mostrarBolsa();
    });
    mostrarBolsa();
    fetch(ORIGEN_API_PUBLICA + "/api/configuracion")
        .then((respuesta) => respuesta.ok ? respuesta.json() : null)
        .then((config) => { if (config?.descripcion_hero === "Entorno de desarrollo") $("aviso-catalogo-demo").hidden = false; })
        .catch(() => {});
    if (new URLSearchParams(location.search).has("bolsa")) dialogoBolsa.showModal();
    cargar();
})();
