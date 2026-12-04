const API_PUBLICA = ORIGEN_API_PUBLICA + "/api";
const catalogoSeleccionado = new Map();
let revisionReserva = 0;

document.addEventListener("DOMContentLoaded", () => {
    configurarMenu();
    configurarGaleria();
    configurarNavegacionGaleria();
    mostrarEstadoSesion();
    cargarConfiguracionPortada();
    cargarServicios();
    cargarProductosPublicos();

    document.getElementById("reintentar-productos").addEventListener("click", cargarProductosPublicos);
    const formulario = document.getElementById("form-disponibilidad");
    formulario.addEventListener("submit", verificarReserva);
    formulario.addEventListener("input", invalidarDisponibilidad);
});

function configurarMenu() {
    const boton = document.querySelector(".menu-toggle");
    const nav = document.getElementById("navegacion");
    boton.closest(".barra").classList.add("menu-activo");
    const abrir = (visible) => {
        boton.setAttribute("aria-expanded", String(visible));
        nav.classList.toggle("abierta", visible);
    };
    boton.addEventListener("click", () => abrir(boton.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", (evento) => {
        if (evento.target.closest("a")) abrir(false);
    });
    boton.closest(".barra").addEventListener("keydown", (evento) => {
        if (evento.key === "Escape" && boton.getAttribute("aria-expanded") === "true") {
            abrir(false);
            boton.focus();
        }
    });
    const actualizar = () => {
        for (const enlace of nav.querySelectorAll("a")) {
            if (enlace.hash === (location.hash || "#inicio")) enlace.setAttribute("aria-current", "location");
            else enlace.removeAttribute("aria-current");
        }
    };
    window.addEventListener("hashchange", actualizar);
    actualizar();
}

function configurarGaleria() {
    const visor = document.getElementById("visor-foto");
    if (typeof visor.showModal !== "function") return;
    const imagen = visor.querySelector("img");
    const etiqueta = document.getElementById("visor-etiqueta");
    for (const enlace of document.querySelectorAll("[data-ampliar]")) {
        enlace.addEventListener("click", (evento) => {
            if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
            evento.preventDefault();
            imagen.src = enlace.href;
            const texto = enlace.querySelector("img").alt;
            etiqueta.textContent = texto;
            visor.showModal();
        });
    }
    visor.addEventListener("close", () => imagen.removeAttribute("src"));
}

function configurarNavegacionGaleria() {
    const galeria = document.getElementById("galeria-casos");
    const controles = document.getElementById("galeria-navegacion");
    const [anterior, siguiente] = controles.querySelectorAll("button");
    const actualizar = () => {
        const final = galeria.scrollWidth - galeria.clientWidth;
        controles.hidden = final < 2;
        anterior.disabled = galeria.scrollLeft < 2;
        siguiente.disabled = galeria.scrollLeft >= final - 2;
    };
    for (const boton of [anterior, siguiente]) {
        boton.addEventListener("click", () => {
            const distancia = galeria.children[1].offsetLeft - galeria.children[0].offsetLeft;
            const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            galeria.scrollBy({ left: distancia * Number(boton.dataset.galeria), behavior: reducir ? "instant" : "smooth" });
        });
    }
    galeria.addEventListener("scroll", actualizar, { passive: true });
    if (typeof ResizeObserver === "function") new ResizeObserver(actualizar).observe(galeria);
    else window.addEventListener("resize", actualizar);
    actualizar();
}

async function leerCatalogo(recurso) {
    const respuesta = await fetch(API_PUBLICA + "/" + recurso);
    if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
    const resultado = await respuesta.json();
    const datos = Array.isArray(resultado) ? resultado : resultado?.datos;
    if (!Array.isArray(datos)) throw new Error("Formato inesperado en " + recurso);
    return datos;
}

function textoElemento(etiqueta, texto, clase) {
    const nodo = document.createElement(etiqueta);
    nodo.textContent = texto;
    if (clase) nodo.className = clase;
    return nodo;
}

async function cargarConfiguracionPortada() {
    try {
        const respuesta = await fetch(API_PUBLICA + "/configuracion");
        if (!respuesta.ok) return;
        const config = await respuesta.json();
        if (!config) return;
        document.getElementById("aviso-servicios-demo").hidden = config.descripcion_hero !== "Entorno de desarrollo";
        const campos = {
            subtitulo_hero: "subtitulo-hero",
            titulo_hero: "titulo-filosofia",
            descripcion_hero: "descripcion-hero",
            horario: "horario-atencion"
        };
        for (const [campo, id] of Object.entries(campos)) {
            const valor = config[campo];
            if (typeof valor === "string" && valor.trim()) {
                const nodo = document.getElementById(id);
                nodo.textContent = valor.trim();
                nodo.hidden = false;
            }
        }
    } catch {
        // El contenido editorial se mantiene disponible si falla la consulta.
    }
}

function categoriaServicio(servicio) {
    const indicada = typeof servicio.categoria === "string" ? servicio.categoria.trim() : "";
    const alias = normalizarCatalogo(indicada);
    if (alias === "faciales") return "Tratamientos faciales";
    if (alias === "unas") return "Manicure y uñas";
    if (indicada) return indicada;
    const nombre = normalizarCatalogo(servicio.nombre);
    const descripcion = normalizarCatalogo(servicio.descripcion);
    if (/pestana|lifting de pestanas/.test(nombre)) return "Pestañas";
    if (/ceja|microblading|laminado|henna|perfilado/.test(nombre)) return "Cejas";
    if (/pedic|podolog|\bpies?\b/.test(nombre)) return "Pedicure y cuidado de pies";
    if (/manic|\bunas?\b|acrilic|esmalt/.test(nombre)) return "Manicure y uñas";
    if (/facial|rostro|piel/.test(nombre + " " + descripcion)) return "Tratamientos faciales";
    if (/cabello|capilar|alisado|tinte|peinad|corte|lacead|ondulad|color|keratina|cepillad|balayage/.test(nombre)) return "Cabello";
    return "Otros tratamientos";
}

function mostrarEstado(nodo, mensaje, tipo = "") {
    nodo.textContent = mensaje;
    nodo.dataset.tipo = tipo;
}

function precioPublico(valor) {
    const importe = valorCatalogo(valor);
    return importe === null ? "Consultar precio" : "S/ " + importe.toFixed(2);
}

function crearImagen(foto, alFallar) {
    const imagen = document.createElement("img");
    imagen.alt = "";
    imagen.loading = "lazy";
    imagen.addEventListener("error", alFallar, { once: true });
    imagen.src = foto.src;
    return imagen;
}

function portadaServicio(servicio) {
    const visual = document.createElement("div");
    visual.className = "servicio-visual";
    const marcador = iconoCategoria(presentacionCategorias[categoriaServicio(servicio)]?.icono || "destello");
    marcador.classList.add("servicio-marca");
    visual.append(marcador);

    const agregarFoto = (foto) => {
        const nota = foto.referencia ? textoElemento("span", "De nuestra galería", "servicio-referencia")
            : foto.ilustrativa ? textoElemento("span", "Imagen ilustrativa", "servicio-referencia") : null;
        const imagen = crearImagen(foto, () => {
            imagen.remove();
            nota?.remove();
            if (!foto.referencia) {
                const referencia = fotoReferencia(servicio);
                if (referencia) agregarFoto({ src: referencia, referencia: true });
            }
        });
        imagen.className = "servicio-foto";
        visual.append(imagen);
        if (nota) visual.append(nota);
    };
    const foto = fotoCatalogo(servicio, "servicios");
    if (foto) agregarFoto(foto);
    return visual;
}

const presentacionCategorias = {
    Cabello: { icono: "cabello", texto: "Especialidad capilar" },
    "Tratamientos faciales": { icono: "facial", texto: "Cuidado del rostro" },
    Cejas: { icono: "mirada", texto: "Diseño y definición", galeria: "assets/tratamientos/cejas-despues-2.webp" },
    Pestañas: { icono: "mirada", texto: "Tratamientos para la mirada" },
    "Manicure y uñas": { icono: "destello", texto: "Cuidado de manos", galeria: "assets/salon/estacion-unas.webp" },
    "Pedicure y cuidado de pies": { icono: "destello", texto: "Cuidado y esmaltado" },
    Bienestar: { icono: "destello", texto: "Rituales corporales", galeria: "assets/salon/interior.webp" },
    Maquillaje: { icono: "facial", texto: "Acabados para ocasiones especiales" }
};

function iconoCategoria(nombre) {
    const espacio = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(espacio, "svg");
    const uso = document.createElementNS(espacio, "use");
    svg.setAttribute("class", "icono-portada categoria-icono");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    uso.setAttribute("href", "#icono-" + nombre);
    svg.append(uso);
    return svg;
}

async function cargarServicios() {
    const estado = document.getElementById("estado-servicios");
    const filtros = document.getElementById("filtros-servicios");
    const lista = document.getElementById("lista-servicios");
    try {
        const servicios = (await leerCatalogo("servicios")).filter((servicio) =>
            typeof servicio.nombre === "string" && Number(servicio.id_servicio ?? servicio.id) > 0
        );
        if (!servicios.length) {
            mostrarEstado(estado, "No hay tratamientos disponibles por el momento.");
            return;
        }
        const categorias = new Map();
        for (const servicio of servicios) {
            const categoria = categoriaServicio(servicio);
            if (!categorias.has(categoria)) categorias.set(categoria, []);
            categorias.get(categoria).push(servicio);
        }

        const maximo = document.getElementById("maximo-servicios");
        let activa = "";
        const mostrar = (categoria) => {
            activa = categoria;
            for (const filtro of filtros.children) {
                filtro.setAttribute("aria-pressed", String(filtro.dataset.categoria === categoria));
            }
            const limite = maximo.validity.valid ? valorCatalogo(maximo.value) : null;
            const visibles = (categorias.get(categoria) ?? servicios).filter(servicio => limite === null ||
                valorCatalogo(servicio.precio) !== null && Number(servicio.precio) <= limite);
            lista.replaceChildren(...visibles.map(crearTarjetaServicio));
            mostrarEstado(estado, visibles.length ? "" : "No hay tratamientos con precio fijo dentro de este filtro.");
        };
        const opciones = [...[...categorias.keys()].map((categoria) => [categoria, categoria]), ["", "Todos"]];
        for (const [categoria, etiqueta] of opciones) {
            const boton = document.createElement("button");
            boton.className = categoria ? "categoria-visual" : "filtro-todos";
            boton.type = "button";
            boton.dataset.categoria = categoria;
            if (categoria) {
                const presentacion = Object.hasOwn(presentacionCategorias, categoria)
                    ? presentacionCategorias[categoria]
                    : { icono: "destello", texto: "Explora las opciones" };
                const asignada = categorias.get(categoria).map((servicio) => fotoCatalogo(servicio, "servicios")).find(Boolean);
                const url = asignada?.src || presentacion.galeria;
                if (url) {
                    const imagen = crearImagen({ src: url }, () => imagen.remove());
                    boton.append(imagen);
                }
                const detalle = document.createElement("span");
                detalle.className = "categoria-detalle";
                detalle.append(iconoCategoria(presentacion.icono), textoElemento("strong", etiqueta), textoElemento("small", presentacion.texto));
                boton.append(detalle);
                boton.setAttribute("aria-label", etiqueta);
            } else {
                boton.textContent = "Ver todos";
            }
            boton.addEventListener("click", () => mostrar(categoria));
            filtros.append(boton);
        }
        filtros.hidden = categorias.size < 2;
        maximo.addEventListener("input", () => mostrar(activa));
        mostrar("");
        mostrarEstado(estado, "");
    } catch {
        mostrarEstado(estado, "No pudimos cargar los tratamientos. Vuelve a intentarlo en unos minutos.", "error");
    }
}

function crearTarjetaServicio(servicio) {
    const id = Number(servicio.id_servicio ?? servicio.id);
    const tarjeta = document.createElement("article");
    tarjeta.className = "servicio";
    const detalle = document.createElement("div");
    detalle.className = "servicio-detalle";
    detalle.append(textoElemento("p", categoriaServicio(servicio), "rotulo"));
    detalle.append(textoElemento("h3", servicio.nombre, "servicio-nombre"));
    if (servicio.descripcion) detalle.append(textoElemento("p", servicio.descripcion, "servicio-descripcion"));
    const meta = document.createElement("div");
    meta.className = "servicio-meta";
    meta.append(textoElemento("strong", precioServicio(servicio)));
    if (valorCatalogo(servicio.duracion_minutos) !== null) meta.append(textoElemento("span", servicio.duracion_minutos + " min"));
    if (valorCatalogo(servicio.precio) === null) {
        const consulta = textoElemento("a", "Consultar evaluación", "servicio-accion");
        consulta.href = "#contacto";
        detalle.append(meta, consulta);
        tarjeta.append(portadaServicio(servicio), detalle);
        return tarjeta;
    }
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "servicio-accion";
    boton.setAttribute("aria-label", "Seleccionar " + servicio.nombre);
    const actualizar = () => {
        const activo = catalogoSeleccionado.has(id);
        boton.setAttribute("aria-pressed", String(activo));
        tarjeta.classList.toggle("seleccionado", activo);
        boton.textContent = activo ? "✓ Seleccionado" : "+ Seleccionar";
    };
    detalle.append(meta, boton);
    tarjeta.append(portadaServicio(servicio), detalle);
    boton.addEventListener("click", () => {
        if (catalogoSeleccionado.has(id)) catalogoSeleccionado.delete(id);
        else catalogoSeleccionado.set(id, servicio);
        actualizar();
        mostrarSeleccion();
        invalidarDisponibilidad();
    });
    actualizar();
    return tarjeta;
}

function mostrarSeleccion() {
    const servicios = [...catalogoSeleccionado.values()];
    const detalle = document.getElementById("seleccion-detalle");
    const total = document.getElementById("seleccion-total");
    const estado = document.getElementById("seleccion-servicios");
    estado.textContent = servicios.length ? servicios.length + (servicios.length === 1 ? " tratamiento seleccionado" : " tratamientos seleccionados")
        : "Aún no has seleccionado tratamientos.";
    let costo = 0;
    let minutos = 0;
    let preciosCompletos = true;
    let duracionesCompletas = true;
    detalle.replaceChildren(...servicios.map((servicio) => {
        const precio = valorCatalogo(servicio.precio);
        const duracion = valorCatalogo(servicio.duracion_minutos);
        preciosCompletos &&= precio !== null;
        duracionesCompletas &&= duracion !== null;
        costo += Math.round((precio ?? 0) * 100);
        minutos += duracion ?? 0;
        const fila = document.createElement("li");
        const visual = portadaServicio(servicio);
        fila.append(visual, textoElemento("span", servicio.nombre), textoElemento("strong", precioPublico(servicio.precio)));
        return fila;
    }));
    total.hidden = servicios.length === 0;
    total.textContent = (preciosCompletos ? "Total " + precioPublico(costo / 100) : "Consulta el total") +
        (duracionesCompletas ? " · " + minutos + " min" : "");
}

async function cargarProductosPublicos() {
    const estado = document.getElementById("estado-productos");
    const lista = document.getElementById("lista-productos");
    const reintentar = document.getElementById("reintentar-productos");
    reintentar.hidden = true;
    mostrarEstado(estado, "Cargando productos…");
    try {
        const productos = await leerCatalogo("productos");
        const articulos = productos.map((producto) => {
            const articulo = document.createElement("article");
            articulo.className = "producto";
            const foto = fotoCatalogo(producto, "productos");
            if (foto) {
                const imagen = crearImagen(foto, () => imagen.remove());
                articulo.append(imagen);
            }
            const detalle = document.createElement("div");
            detalle.className = "producto-detalle";
            detalle.append(textoElemento("h3", producto.nombre));
            if (producto.descripcion) detalle.append(textoElemento("p", producto.descripcion));
            detalle.append(textoElemento("strong", precioPublico(producto.precio)));
            if (producto.stock != null) detalle.append(textoElemento("p", "Disponibles: " + producto.stock));
            articulo.append(detalle);
            return articulo;
        });
        lista.replaceChildren(...articulos);
        mostrarEstado(estado, productos.length ? "" : "No hay productos disponibles por el momento.");
    } catch {
        mostrarEstado(estado, "El catálogo de productos no está disponible en este momento.", "error");
        reintentar.hidden = false;
    }
}

function invalidarDisponibilidad() {
    revisionReserva++;
    const enlace = document.getElementById("btn-confirmar-reserva");
    enlace.hidden = true;
    enlace.href = "reservar.html";
    mostrarEstado(document.getElementById("resultado-disponibilidad"), "");
}

async function verificarReserva(evento) {
    evento.preventDefault();
    invalidarDisponibilidad();
    const revision = revisionReserva;
    const fecha = document.getElementById("fecha").value;
    const hora = document.getElementById("hora_inicio").value;
    const resultado = document.getElementById("resultado-disponibilidad");
    const enlace = document.getElementById("btn-confirmar-reserva");
    const boton = document.getElementById("btn-verificar-reserva");
    const ids = [...catalogoSeleccionado.keys()];
    if (!ids.length) {
        mostrarEstado(resultado, "Selecciona al menos un tratamiento del catálogo.", "error");
        return;
    }
    if (!fecha || !hora) {
        mostrarEstado(resultado, "Indica la fecha y la hora que prefieres.", "error");
        return;
    }
    mostrarEstado(resultado, "Consultando disponibilidad…");
    boton.disabled = true;
    try {
        const respuesta = await fetch(API_PUBLICA + "/citas/verificar-reserva", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fecha, hora_inicio: hora, servicios: ids.map((id) => ({ id_servicio: id, cantidad: 1 })) })
        });
        const datos = await respuesta.json();
        if (revision !== revisionReserva) return;
        if (!respuesta.ok || datos.ok === false) {
            mostrarEstado(resultado, datos.mensaje || "No pudimos verificar el horario.", "error");
        } else if (datos.disponible) {
            mostrarEstado(resultado, "Horario disponible de " + datos.hora_inicio + " a " + datos.hora_fin + " · " + datos.duracion_total_minutos + " min. Continúa para enviar tu solicitud.", "resultado");
            enlace.href = "reservar.html?" + new URLSearchParams({ fecha, hora, servicios: ids.join(",") });
            enlace.hidden = false;
        } else {
            mostrarEstado(resultado, "Ese horario está ocupado. Prueba otra hora o fecha.", "resultado");
        }
    } catch {
        if (revision === revisionReserva) mostrarEstado(resultado, "No pudimos conectar con la agenda. Inténtalo de nuevo.", "error");
    } finally {
        boton.disabled = false;
    }
}

function mostrarEstadoSesion() {

    const zonaUsuario =
        document.getElementById("zona-usuario");

    if (!zonaUsuario) {
        return;
    }


    const token =
        localStorage.getItem("token");

    const usuarioGuardado =
        localStorage.getItem("usuario");


    // ======================================
    // NO HAY SESIÓN
    // ======================================

    if (!token || !usuarioGuardado) {

        zonaUsuario.innerHTML = `

            <a
                href="login.html"
                class="btn-login"
            >
                Acceso del equipo
            </a>

        `;

        return;
    }


    // ======================================
    // HAY SESIÓN
    // ======================================

    let usuario;

    try {

        usuario =
            JSON.parse(usuarioGuardado);

    } catch (error) {

        console.error(
            "Error leyendo usuario:",
            error
        );

        localStorage.removeItem("token");
        localStorage.removeItem("usuario");

        zonaUsuario.innerHTML = `

            <a
                href="login.html"
                class="btn-login"
            >
                Acceso del equipo
            </a>

        `;

        return;
    }


    // ======================================
    // ADMINISTRADOR
    // ======================================

    if (usuario.id_rol === 1) {

        zonaUsuario.innerHTML = `

            <a
                href="admin.html"
                class="btn-login"
            >
                Administración
            </a>

            <button
                type="button"
                class="btn-salir"
                id="btn-salir"
            >
                Salir
            </button>

        `;

    }


    // ======================================
    // TRABAJADOR
    // ======================================

    else if (usuario.id_rol === 2) {

        zonaUsuario.innerHTML = `

            <a
                href="trabajador.html"
                class="btn-login"
            >
                Área de trabajo
            </a>

            <button
                type="button"
                class="btn-salir"
                id="btn-salir"
            >
                Salir
            </button>

        `;

    }


    // ======================================
    // CERRAR SESIÓN
    // ======================================

    const btnSalir =
        document.getElementById("btn-salir");


    if (btnSalir) {

        btnSalir.addEventListener(
            "click",
            () => {

                localStorage.removeItem("token");

                localStorage.removeItem("usuario");

                window.location.reload();

            }
        );

    }

}
