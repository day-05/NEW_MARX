document.addEventListener("DOMContentLoaded", () => {

    cargarConfiguracionPortada();

    cargarServicios();

    cargarProductosPublicos();

    mostrarEstadoSesion();


    const boton =
        document.getElementById(
            "btn-verificar-reserva"
        );

    if (boton) {

        boton.addEventListener(
            "click",
            verificarReserva
        );

    }

});

let serviciosSeleccionados = [];

// ==========================================
// 0. CARGAR CONFIGURACIÓN DINÁMICA DE LA PORTADA
// ==========================================
async function cargarConfiguracionPortada() {
    try {
        const respuesta = await fetch("http://localhost:3000/api/configuracion");
        if (!respuesta.ok) return;

        const config = await respuesta.json();

        // 1. Nombre del Salón
        if (config.nombre_salon) {
            const logo = document.getElementById("nombre-salon");
            const footerLogo = document.getElementById("footer-nombre-salon");
            if (logo) logo.innerHTML = `✨ ${config.nombre_salon}`;
            if (footerLogo) footerLogo.innerHTML = `✨ ${config.nombre_salon}`;
            document.title = config.nombre_salon;
        }

        // 2. Textos de Portada (Hero)
        if (config.subtitulo_hero) {
            const subtitulo = document.getElementById("subtitulo-hero");
            if (subtitulo) subtitulo.textContent = config.subtitulo_hero;
        }

        if (config.titulo_hero) {
            const titulo = document.getElementById("titulo-hero");
            if (titulo) titulo.textContent = config.titulo_hero;
        }

        if (config.descripcion_hero) {
            const descripcion = document.getElementById("descripcion-hero");
            if (descripcion) descripcion.textContent = config.descripcion_hero;
        }

        // 3. Contacto y Horarios en Footer
        if (config.telefono) {
            const tel = document.getElementById("contacto-telefono");
            if (tel) tel.textContent = `📞 ${config.telefono}`;
        }

        if (config.email) {
            const mail = document.getElementById("contacto-email");
            if (mail) mail.textContent = `✉️ ${config.email}`;
        }

        if (config.horario) {
            const horario = document.getElementById("horario-atencion");
            if (horario) horario.textContent = `🕒 ${config.horario}`;
        }

    } catch (error) {
        console.error("Error al cargar la configuración de la portada:", error);
    }
}

// ==========================================
// 1. CARGAR SERVICIOS (CON MANEJO DE IMÁGENES)
// ==========================================
async function cargarServicios() {
    try {
        const respuesta = await fetch("http://localhost:3000/api/servicios");
        if (!respuesta.ok) throw new Error("Error al obtener servicios");
        
        const resultado = await respuesta.json();
        const servicios = Array.isArray(resultado) ? resultado : (resultado.datos || []);
        
        const contenedorArriba = document.getElementById("lista-servicios");
        if (!contenedorArriba) return;
        
        contenedorArriba.innerHTML = "";

        servicios.forEach(servicio => {
            const idServicio = servicio.id_servicio || servicio.id;
            const tarjeta = document.createElement("div");
            tarjeta.classList.add("tarjeta-servicio");
            tarjeta.dataset.id = idServicio;

            let rutaImagen = (servicio.imagen_url || servicio.imagen || "").trim();

            if (rutaImagen && !rutaImagen.startsWith("http://") && !rutaImagen.startsWith("https://")) {
                const prefijo = rutaImagen.startsWith("/") ? "" : "/";
                rutaImagen = `http://localhost:3000${prefijo}${rutaImagen}`;
            }

            if (!rutaImagen) {
                rutaImagen = "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&q=80";
            }

            tarjeta.innerHTML = `
                <div class="contenedor-imagen-servicio">
                    <img 
                        src="${rutaImagen}" 
                        class="imagen-servicio" 
                        alt="${servicio.nombre}"
                        onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&q=80';"
                    >
                </div>
                <h3>${servicio.nombre}</h3>
                <p class="servicio-info">S/ ${Number(servicio.precio).toFixed(2)} — ⏱️ ${servicio.duracion_minutos} min</p>
            `;

            tarjeta.addEventListener("click", () => {
                tarjeta.classList.toggle("seleccionada");
                if (tarjeta.classList.contains("seleccionada")) {
                    serviciosSeleccionados.push(idServicio);
                } else {
                    serviciosSeleccionados = serviciosSeleccionados.filter(id => id !== idServicio);
                }
            });

            contenedorArriba.appendChild(tarjeta);
        });

    } catch (error) {
        console.error("Error cargando servicios:", error);
    }
}

// ==========================================
// 2. CARGAR PRODUCTOS PÚBLICOS
// ==========================================
async function cargarProductosPublicos() {
    try {
        const respuesta = await fetch("http://localhost:3000/api/productos");
        if (!respuesta.ok) throw new Error("Error al consultar productos");
        
        const resultado = await respuesta.json();
        const productos = Array.isArray(resultado) ? resultado : (resultado.datos || []);
        
        const contenedor = document.getElementById("lista-productos");
        if (!contenedor) return;

        if (productos.length === 0) {
            contenedor.innerHTML = "<p>No hay productos disponibles por el momento.</p>";
            return;
        }

        contenedor.innerHTML = "";

        productos.forEach(producto => {
            const tarjeta = document.createElement("div");
            tarjeta.classList.add("tarjeta-producto");

            let rutaImagen = (producto.imagen_url || producto.imagen || "").trim();

            if (rutaImagen && !rutaImagen.startsWith("http://") && !rutaImagen.startsWith("https://")) {
                const prefijo = rutaImagen.startsWith("/") ? "" : "/";
                rutaImagen = `http://localhost:3000${prefijo}${rutaImagen}`;
            }

            if (!rutaImagen) {
                rutaImagen = "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&q=80";
            }

            tarjeta.innerHTML = `
                <div class="contenedor-imagen-producto">
                    <img 
                        src="${rutaImagen}" 
                        class="imagen-producto" 
                        alt="${producto.nombre}"
                        onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&q=80';"
                    >
                </div>
                <h3>${producto.nombre}</h3>
                <p class="descripcion-producto">${producto.descripcion || "Sin descripción disponible."}</p>
                <p class="precio">S/ ${Number(producto.precio).toFixed(2)}</p>
                <p class="stock-info">📦 Disponibles: ${producto.stock}</p>
            `;

            contenedor.appendChild(tarjeta);
        });

    } catch (error) {
        console.error("Error cargando productos públicos:", error);
    }
}

// ==========================================
// FUNCIONES DE RESERVA
// ==========================================
function reservarServicio(idServicio) {
    window.location.href = `reservar.html?servicio=${idServicio}`;
}

async function verificarReserva() {
    const fecha = document.getElementById("fecha").value;
    const horaInicio = document.getElementById("hora_inicio").value;
    const resultado = document.getElementById("resultado-disponibilidad");
    const btnConfirmar = document.getElementById("btn-confirmar-reserva");

    if (btnConfirmar) btnConfirmar.style.display = "none";

    const servicios = serviciosSeleccionados.map(id => ({
        id_servicio: Number(id),
        cantidad: 1
    }));

    if (servicios.length === 0) {
        resultado.textContent = "⚠️ Seleccione al menos un servicio del catálogo superior.";
        return;
    }
    if (!fecha) {
        resultado.textContent = "⚠️ Seleccione una fecha.";
        return;
    }
    if (!horaInicio) {
        resultado.textContent = "⚠️ Seleccione una hora.";
        return;
    }

    resultado.textContent = "🔎 Verificando disponibilidad...";

    try {
        const respuesta = await fetch("http://localhost:3000/api/citas/verificar-reserva", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fecha,
                hora_inicio: horaInicio,
                servicios
            })
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            resultado.textContent = datos.mensaje || "❌ No se pudo verificar.";
            return;
        }

        if (datos.disponible) {
            resultado.innerHTML = `
                <div class="disponible">
                    🟢 <strong>HORARIO DISPONIBLE</strong><br><br>
                    Inicio: ${datos.hora_inicio}<br>
                    Fin: ${datos.hora_fin}<br>
                    Duración: ${datos.duracion_total_minutos} minutos
                </div>
            `;

            if (btnConfirmar) {
                const params = new URLSearchParams({
                    fecha,
                    hora: horaInicio,
                    servicios: serviciosSeleccionados.join(",")
                });
                btnConfirmar.href = `reservar.html?${params.toString()}`;
                btnConfirmar.style.display = "inline-block";
            }
        } else {
            resultado.innerHTML = `
                <div class="ocupado">
                    🔴 <strong>HORARIO NO DISPONIBLE</strong><br><br>
                    El salón no tiene disponibilidad en ese horario.<br><br>
                    Por favor seleccione otra hora.
                </div>
            `;
        }
    } catch (error) {
        console.error("Error:", error);
        resultado.textContent = "❌ No se pudo conectar con el servidor.";
    }
}
// ==========================================
// 5. SESIÓN DEL USUARIO
// ==========================================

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
                🔐 Iniciar sesión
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
                🔐 Iniciar sesión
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
                👑 Administrador
            </a>

            <button
                type="button"
                class="btn-salir"
                id="btn-salir"
            >
                🚪 Salir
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
                👤 Trabajador
            </a>

            <button
                type="button"
                class="btn-salir"
                id="btn-salir"
            >
                🚪 Salir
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