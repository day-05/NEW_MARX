(() => {
    const svg = {
        panel: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-6h6v6"/>',
        agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',
        servicio: '<path d="M12 2l1.5 6.5L20 10l-6.5 1.5L12 18l-1.5-6.5L4 10l6.5-1.5zM19 15v6m-3-3h6"/>',
        producto: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zm0 0 9 4 9-4m-9 4v10m-4-16 9 4"/>',
        equipo: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m3-15a3 3 0 0 1 0 6m3 9v-2a5 5 0 0 0-3-5"/>',
        pagos: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/>',
        lab: '<path d="M9 3h6m-5 0v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10"/>',
        config: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.7 2.8-2.6 1.5-2.8-.8-2 3.5 2 2-0 3-2 2 2 3.5 2.8-.8 2.6 1.5.7 2.8h4l.7-2.8 2.6-1.5 2.8.8 2-3.5-2-2v-3l2-2-2-3.5-2.8.8-2.6-1.5L14 3z" transform="translate(0 -1) scale(1 .94)"/>',
        salir: '<path d="M9 4H4v16h5m3-8h9m-4-4 4 4-4 4"/>',
        buscar: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
        mas: '<path d="M12 5v14M5 12h14"/>',
        editar: '<path d="m4 16-1 5 5-1L20 8l-4-4zM14 6l4 4"/>',
        eliminar: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
        ojo: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2"/>',
        cerrar: '<path d="m6 6 12 12M18 6 6 18"/>',
        reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        comprobar: '<path d="m4 12 5 5L20 6"/>',
        anterior: '<path d="m15 6-6 6 6 6"/>',
        siguiente: '<path d="m9 6 6 6-6 6"/>'
    };
    const icono = (clave) => '<svg class="eq-icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (svg[clave] || svg.servicio) + '</svg>';
    const escapar = (valor) => String(valor ?? "").replace(/[&<>"']/g, (letra) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[letra]);
    const limpiar = (texto) => String(texto ?? "").replace(/[\p{Extended_Pictographic}\ufe0f\u200d]/gu, "").trim();
    const sesion = () => {
        try { return JSON.parse(localStorage.getItem("usuario") || "null"); }
        catch { return null; }
    };
    const hora = (valor) => /(?:^|T|\s)([01]\d|2[0-3]):([0-5]\d)/.exec(String(valor ?? ""))?.slice(1).join(":") || "";
    const dia = (valor) => String(valor ?? "").slice(0, 10);
    const calendarioLocal = new Intl.DateTimeFormat("es-PE", {
        timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit"
    });
    function hoy() {
        const partes = Object.fromEntries(calendarioLocal.formatToParts().map(({ type, value }) => [type, value]));
        return `${partes.year}-${partes.month}-${partes.day}`;
    }
    const fecha = (valor) => {
        const iso = dia(valor);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";
        return new Intl.DateTimeFormat("es-PE", { dateStyle:"medium", timeZone:"UTC" }).format(new Date(iso + "T12:00:00Z"));
    };
    const sol = (valor) => new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(valor);
    async function peticion(url, opciones = {}) {
        const headers = new Headers(opciones.headers);
        const token = localStorage.getItem("token");
        if (token) headers.set("Authorization", "Bearer " + token);
        return fetch(url, { ...opciones, headers });
    }
    async function api(ruta, opciones) {
        const respuesta = await peticion("/api/" + ruta, opciones);
        const datos = await respuesta.json();
        if (!respuesta.ok || datos.ok === false) {
            const error = new Error(datos.mensaje || "No pudimos completar la operación.");
            error.estado = respuesta.status;
            throw error;
        }
        return datos;
    }
    const botonesAdmin = [
        ["admin.html","panel","Panel principal"],["admin-citas.html","agenda","Citas y agenda"],
        ["admin-servicios.html","servicio","Servicios"],["admin-productos.html","producto","Productos"],
        ["admin-trabajadores.html","equipo","Trabajadoras"],["admin-pedidos.html","producto","Pedidos de tienda"],
        ["boletas.html","pagos","Pagos y boletas"],
        ["lia-lab.html","lab","LÍA · Inteligencia"],["admin-config.html","config","Configuración"]
    ];
    const botonesTrabajo = [["trabajador.html","panel","Mi panel"],["admin-citas.html","agenda","Mis citas"],["boletas.html","pagos","Mis boletas"]];
    const volver = (rol) => rol === 1 ? "admin.html" : "trabajador.html";
    const estadoNombre = { CONFIRMADA:"Confirmada", PENDIENTE:"Pendiente", ATENDIDA:"Atendida", CANCELADA:"Cancelada", RECHAZADA:"Rechazada" };
    function estado(valor) {
        const clave = String(valor || "").toUpperCase();
        return '<span class="eq-estado ' + escapar(clave.toLowerCase()) + '">' + escapar(estadoNombre[clave] || valor || "Sin estado") + '</span>';
    }

    function editor(id, titulo) {
        const formulario = document.getElementById(id);
        const panel = formulario.closest(".panel");
        const dialogo = document.createElement("dialog");
        dialogo.className = "eq-editor";
        dialogo.setAttribute("aria-label", titulo);
        panel.before(dialogo);
        dialogo.append(panel);
        const cerrar = document.createElement("button");
        cerrar.type = "button";
        cerrar.className = "eq-editor-cerrar";
        cerrar.setAttribute("aria-label", "Cerrar formulario");
        cerrar.innerHTML = icono("cerrar");
        cerrar.addEventListener("click", () => dialogo.close());
        panel.prepend(cerrar);
        return dialogo;
    }

    function activarFiltro({ lista, etiqueta, proveedor, configuraciones = [] }) {
        const contenedor = document.querySelector(lista);
        if (!contenedor) return;
        const barra = document.createElement("div");
        barra.className = "eq-filtros";
        const consulta = document.createElement("input");
        consulta.type = "search";
        consulta.placeholder = etiqueta;
        consulta.setAttribute("aria-label", etiqueta);
        const campo = document.createElement("label");
        campo.className = "eq-busqueda";
        campo.innerHTML = icono("buscar");
        campo.append(consulta);
        barra.append(campo);
        const selectores = configuraciones.map(({ nombre, opciones, atributo }) => {
            const etiquetaFiltro = document.createElement("label");
            etiquetaFiltro.className = "eq-campo-filtro";
            etiquetaFiltro.append(nombre);
            const elemento = document.createElement("select");
            elemento.add(new Option("Todos", ""));
            for (const [texto, valor] of opciones) elemento.add(new Option(texto, valor));
            etiquetaFiltro.append(elemento);
            barra.append(etiquetaFiltro);
            return { elemento, atributo };
        });
        const vacio = document.createElement("p");
        vacio.className = "eq-vacio";
        vacio.textContent = "No hay resultados para estos filtros.";
        vacio.hidden = true;
        const destino = proveedor ? document.querySelector(proveedor) : contenedor;
        destino.before(barra);
        destino.after(vacio);
        const normalizar = (texto) => texto.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
        const aplicar = () => {
            const texto = normalizar(consulta.value.trim());
            const filas = [...contenedor.children].filter((fila) => fila.dataset.filtrable === "true");
            for (const fila of filas) {
                fila.hidden = !normalizar(fila.dataset.busqueda || fila.textContent).includes(texto) ||
                    selectores.some(({ elemento, atributo }) => elemento.value && fila.dataset[atributo] !== elemento.value);
            }
            vacio.hidden = !filas.length || filas.some((fila) => !fila.hidden);
        };
        barra.addEventListener("input", aplicar);
        new MutationObserver(aplicar).observe(contenedor, { childList:true });
        aplicar();
        return barra;
    }

    window.Equipo = { icono, escapar, limpiar, peticion, api, hora, dia, hoy, fecha, sol, sesion, estado, volver, editor, activarFiltro };
    const pagina = document.body.dataset.equipo;
    if (!pagina) return;
    const perfil = sesion();
    const rol = Number(perfil?.id_rol);
    if (!localStorage.getItem("token") || ![1,2].includes(rol)) {
        location.replace("login.html");
        return;
    }
    if (pagina === "admin" && rol !== 1) {
        location.replace(volver(rol));
        return;
    }
    if (pagina === "trabajo" && rol !== 2) {
        location.replace(volver(rol));
        return;
    }

    const lateral = document.createElement("aside");
    lateral.className = "eq-lateral";
    lateral.id = "eq-navegacion";
    const archivo = location.pathname.split("/").pop();
    const seleccionado = archivo === "pagos.html" ? "boletas.html" : archivo === "atencion.html" ? "admin-citas.html" : archivo;
    lateral.innerHTML = `
        <a class="eq-marca" href="${volver(rol)}">
            <img class="eq-isotipo" src="assets/branding/isotipo-dorado.png" alt="">
            <img class="eq-firma" src="assets/branding/firma-dorada.png" alt="Yulisa González">
            <span>Estudio de Belleza</span>
        </a>
        <p class="eq-lateral-etiqueta">${rol === 1 ? "Gestión del estudio" : "Área de trabajo"}</p>
        <nav aria-label="Módulos del estudio">${(rol === 1 ? botonesAdmin : botonesTrabajo).map(([url, clave, nombre]) =>
            `<a href="${url}"${url === seleccionado ? ' aria-current="page"' : ""}>${icono(clave)}${nombre}</a>`
        ).join("")}</nav>
        <button type="button" class="eq-salir">${icono("salir")}Cerrar sesión</button>`;
    const principal = document.querySelector("main");
    principal.classList.add("eq-contenido");
    if (!principal.id) principal.id = "zona-trabajo";
    document.body.prepend(lateral);
    const cabecera = document.createElement("header");
    cabecera.className = "eq-cabecera";
    cabecera.innerHTML = `
        <button class="eq-menu" type="button" aria-controls="eq-navegacion" aria-expanded="false">${icono("panel")} Menú</button>
        <div><h1>${escapar(document.body.dataset.titulo)}</h1><p>${escapar(document.body.dataset.bajada)}</p></div>
        <div class="eq-perfil"><span class="eq-perfil-icono">${icono("equipo")}</span><span><strong id="eq-persona"></strong><small>${rol === 1 ? "Administración" : "Trabajadora"}</small></span></div>`;
    principal.prepend(cabecera);
    principal.querySelectorAll("[data-icono]").forEach((tarjeta) => tarjeta.insertAdjacentHTML("afterbegin", icono(tarjeta.dataset.icono)));
    const salto = document.createElement("a");
    salto.className = "eq-salto";
    salto.href = "#" + principal.id;
    salto.textContent = "Ir al contenido";
    document.body.prepend(salto);
    const pintarNombre = (persona) => {
        document.getElementById("eq-persona").textContent = [persona.nombres, persona.apellidos].filter(Boolean).join(" ") || persona.email || "Cuenta del estudio";
    };
    pintarNombre(perfil);
    const botonMenu = cabecera.querySelector(".eq-menu");
    const mostrar = (visible) => {
        lateral.classList.toggle("eq-abierto", visible);
        botonMenu.setAttribute("aria-expanded", String(visible));
    };
    botonMenu.addEventListener("click", () => mostrar(botonMenu.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape" && lateral.classList.contains("eq-abierto")) {
            mostrar(false);
            botonMenu.focus();
        }
    });
    lateral.querySelector(".eq-salir").addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("usuario");
        location.replace("login.html");
    });

    document.body.classList.add("eq-validando");
    api("usuarios/perfil").then(({ usuario }) => {
        if (Number(usuario.id_rol) !== rol) {
            location.replace("login.html");
            return;
        }
        pintarNombre(usuario);
        document.body.classList.remove("eq-validando");
    }).catch((error) => {
        if ([401, 403].includes(error.estado)) {
            localStorage.removeItem("token");
            localStorage.removeItem("usuario");
            location.replace("login.html");
            return;
        }
        const estadoSesion = document.createElement("p");
        estadoSesion.className = "eq-sesion-error eq-superficie";
        estadoSesion.setAttribute("role", "alert");
        estadoSesion.innerHTML = 'No pudimos verificar tu sesión. <a href="">Volver a intentar</a>';
        document.body.append(estadoSesion);
    });

    function limpiarInterfaz() {
        principal.querySelectorAll("h2,h3,h4,legend,button,label,.estado,.logo,.mensaje,.estado-servicio,.info-item strong").forEach((nodo) => {
            if (!nodo.childElementCount && nodo.textContent.match(/[\p{Extended_Pictographic}\ufe0f]/u)) nodo.textContent = limpiar(nodo.textContent);
        });
    }
    const observador = new MutationObserver(limpiarInterfaz);
    observador.observe(principal, { childList: true, subtree: true });
    limpiarInterfaz();
})();

