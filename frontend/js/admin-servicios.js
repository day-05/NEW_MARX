let serviciosAdmin = [];
let servicioEditando = null;

document.addEventListener("DOMContentLoaded", () => {
    configurarFormulario();
    cargarServicios();
});

function configurarFormulario() {
    const formulario = document.getElementById("formulario-servicio");
    if (!formulario) return;

    formulario.addEventListener("submit", async (event) => {
        event.preventDefault();

        // OBTENER Y LIMPIAR DATOS
        const nombre = document.getElementById("nombre").value.trim();
        const descripcion = document.getElementById("descripcion").value.trim();
        const precio = Number(document.getElementById("precio").value);
        const duracion_minutos = Number(document.getElementById("duracion").value);
        const imagen_url = document.getElementById("imagen_url").value.trim();

        // VALIDACIONES PREVIAS
        if (!nombre) {
            mostrarMensaje("⚠️ Ingrese el nombre del servicio.");
            return;
        }

        if (isNaN(precio) || precio < 0) {
            mostrarMensaje("⚠️ Ingrese un precio válido.");
            return;
        }

        if (isNaN(duracion_minutos) || duracion_minutos <= 0) {
            mostrarMensaje("⚠️ La duración debe ser mayor que 0.");
            return;
        }

        // ENVIAR A LA API
        try {
            mostrarMensaje("⏳ Guardando servicio...");

            const url = servicioEditando
                ? `http://localhost:3000/api/servicios/${servicioEditando}`
                : "http://localhost:3000/api/servicios";

            const metodo = servicioEditando ? "PUT" : "POST";

            const respuesta = await fetch(url, {
                method: metodo,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    nombre,
                    descripcion: descripcion || null,
                    precio,
                    duracion_minutos,
                    imagen_url: imagen_url || null
                })
            });

            const resultado = await respuesta.json();

            // ERROR EN LA API
            if (!respuesta.ok) {
                mostrarMensaje(
                    "❌ " + (resultado.mensaje || "No se pudo guardar el servicio.")
                );
                return;
            }

            // ÉXITO
            mostrarMensaje(
                servicioEditando
                    ? "✅ Servicio actualizado correctamente."
                    : "✅ Servicio creado correctamente."
            );

            console.log("Servicio guardado:", resultado.datos);

            // LIMPIEZA
            formulario.reset();
            servicioEditando = null;
            cargarServicios();

        } catch (error) {
            console.error("Error:", error);
            mostrarMensaje("❌ No se pudo conectar con el servidor.");
        }
    });
}

function mostrarMensaje(texto) {
    const mensaje = document.getElementById("mensaje");
    if (mensaje) {
        mensaje.textContent = texto;
    }
}

async function cargarServicios() {
    const contenedor = document.getElementById("lista-servicios");
    if (!contenedor) return;

    try {
        const respuesta = await fetch("http://localhost:3000/api/servicios");
        if (!respuesta.ok) {
            throw new Error("Error al obtener servicios");
        }

        const resultado = await respuesta.json();
        const servicios = Array.isArray(resultado)
            ? resultado
            : resultado.datos || [];

        serviciosAdmin = servicios;
        contenedor.innerHTML = "";

        if (servicios.length === 0) {
            contenedor.textContent = "No hay servicios registrados.";
            return;
        }

        servicios.forEach((servicio) => {
            const tarjeta = document.createElement("div");
            tarjeta.classList.add("servicio-admin");

            // VALIDACIÓN Y CONSTRUCCIÓN DE LA IMAGEN
            let imagen = "";
            if (servicio.imagen_url) {
                imagen = `<img src="${servicio.imagen_url}" class="imagen-servicio" alt="${servicio.nombre}">`;
            }

            tarjeta.innerHTML = `
                ${imagen}
                <h3>${servicio.nombre}</h3>
                <p>${servicio.descripcion || "Sin descripción"}</p>
                <p>💰 S/ ${Number(servicio.precio).toFixed(2)}</p>
                <p>⏱️ ${servicio.duracion_minutos} minutos</p>
                <button
                    type="button"
                    class="btn-editar"
                    onclick="editarServicio(${servicio.id_servicio})"
                >
                    ✏️ Editar
                </button>
                <button
                    type="button"
                    class="btn-eliminar"
                    onclick="desactivarServicio(${servicio.id_servicio})"
                >
                    🗑️ Eliminar
                </button>
            `;
            contenedor.appendChild(tarjeta);
        });
    } catch (error) {
        console.error("Error cargando servicios:", error);
        contenedor.textContent = "❌ No se pudieron cargar los servicios.";
    }
}

function editarServicio(idServicio) {
    const servicio = serviciosAdmin.find(
        (s) => Number(s.id_servicio) === Number(idServicio)
    );

    if (!servicio) {
        mostrarMensaje("❌ No se encontró el servicio.");
        return;
    }

    document.getElementById("nombre").value = servicio.nombre || "";
    document.getElementById("descripcion").value = servicio.descripcion || "";
    document.getElementById("precio").value = servicio.precio;
    document.getElementById("duracion").value = servicio.duracion_minutos;
    document.getElementById("imagen_url").value = servicio.imagen_url || "";

    servicioEditando = servicio.id_servicio;

    mostrarMensaje("✏️ Editando servicio: " + servicio.nombre);

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

async function desactivarServicio(idServicio) {
    const servicio = serviciosAdmin.find(
        (s) => Number(s.id_servicio) === Number(idServicio)
    );
    const nombreServicio = servicio ? servicio.nombre : "este servicio";

    const confirmar = confirm(
        `⚠️ ¿Está seguro de eliminar el servicio "${nombreServicio}"?\n\n` +
        `El servicio dejará de aparecer en la página pública.`
    );

    if (!confirmar) return;

    try {
        mostrarMensaje("⏳ Desactivando servicio...");

        const respuesta = await fetch(
            `http://localhost:3000/api/servicios/${idServicio}`,
            { method: "DELETE" }
        );

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            mostrarMensaje(
                "❌ " + (resultado.mensaje || "No se pudo eliminar el servicio.")
            );
            return;
        }

        mostrarMensaje("✅ Servicio eliminado correctamente.");
        cargarServicios();

    } catch (error) {
        console.error("Error al eliminar servicio:", error);
        mostrarMensaje("❌ No se pudo conectar con el servidor.");
    }
}