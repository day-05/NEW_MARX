document.addEventListener("DOMContentLoaded", () => {
    cargarDatosFormulario();

    document.getElementById("form-configuracion").addEventListener("submit", guardarConfiguracion);
    document.getElementById("form-configuracion").addEventListener("input", actualizarVistaPrevia);
});

async function cargarDatosFormulario() {
    try {
        const res = await Equipo.peticion("http://localhost:3000/api/configuracion");
        if (!res.ok) return;

        const data = await res.json();

        document.getElementById("nombre_salon").value = data.nombre_salon || "";
        document.getElementById("logo_url").value = data.logo_url || "";
        document.getElementById("subtitulo_hero").value = data.subtitulo_hero || "";
        document.getElementById("titulo_hero").value = data.titulo_hero || "";
        document.getElementById("descripcion_hero").value = data.descripcion_hero || "";
        document.getElementById("telefono").value = data.telefono || "";
        document.getElementById("email").value = data.email || "";
        document.getElementById("horario").value = data.horario || "";
        actualizarVistaPrevia();
    } catch (error) {
        console.error("Error al cargar la configuración:", error);
    }
}

async function guardarConfiguracion(e) {
    e.preventDefault();
    const mensajeDiv = document.getElementById("mensaje-estado");

    const payload = {
        nombre_salon: document.getElementById("nombre_salon").value,
        logo_url: document.getElementById("logo_url").value,
        subtitulo_hero: document.getElementById("subtitulo_hero").value,
        titulo_hero: document.getElementById("titulo_hero").value,
        descripcion_hero: document.getElementById("descripcion_hero").value,
        telefono: document.getElementById("telefono").value,
        email: document.getElementById("email").value,
        horario: document.getElementById("horario").value
    };

    try {
        const res = await Equipo.peticion("http://localhost:3000/api/configuracion", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const respuesta = await res.json();

        if (res.ok) {
            mensajeDiv.textContent = " " + respuesta.mensaje;
            mensajeDiv.style.color = "green";
        } else {
            mensajeDiv.textContent = " " + respuesta.mensaje;
            mensajeDiv.style.color = "red";
        }
    } catch (error) {
        console.error("Error al guardar:", error);
        mensajeDiv.textContent = " Error de conexión al guardar los cambios";
        mensajeDiv.style.color = "red";
    }
}

function actualizarVistaPrevia() {
    const leer = (id) => document.getElementById(id).value.trim();
    document.getElementById("vista-subtitulo").textContent = leer("subtitulo_hero");
    document.getElementById("vista-titulo").textContent = leer("titulo_hero") || "La belleza es personal.";
    document.getElementById("vista-descripcion").textContent = leer("descripcion_hero");
}
