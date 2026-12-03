const API_URL = "http://localhost:3000/api/trabajadores";

document.addEventListener("DOMContentLoaded", () => {
    console.log("🚀 JS Admin Trabajadores cargado correctamente.");

    verificarAdministrador();
    cargarTrabajadores();

    // Eventos del modal y botones
    const btnNuevo = document.getElementById("btn-nuevo-trabajador");
    const btnCerrar = document.getElementById("btn-cerrar-modal");
    const btnCancelar = document.getElementById("btn-cancelar");
    const btnActualizar = document.getElementById("btn-actualizar");
    const formTrabajador = document.getElementById("form-trabajador");

    if (btnNuevo) btnNuevo.addEventListener("click", abrirNuevo);
    if (btnCerrar) btnCerrar.addEventListener("click", cerrarModal);
    if (btnCancelar) btnCancelar.addEventListener("click", cerrarModal);
    if (btnActualizar) btnActualizar.addEventListener("click", cargarTrabajadores);
    if (formTrabajador) formTrabajador.addEventListener("submit", guardarTrabajador);
});

/* ==========================================
   TOKEN
========================================== */
function obtenerToken() {
    return localStorage.getItem("token");
}

/* ==========================================
   VERIFICAR ADMINISTRADOR
========================================== */
function verificarAdministrador() {
    const token = localStorage.getItem("token");
    const usuarioGuardado = localStorage.getItem("usuario");

    if (!token || !usuarioGuardado) {
        console.warn("⚠️ No hay sesión activa. Redirigiendo a login...");
        window.location.href = "login.html";
        return;
    }

    try {
        const usuario = JSON.parse(usuarioGuardado);
        if (Number(usuario.id_rol) !== 1) {
            if (Number(usuario.id_rol) === 2) {
                window.location.href = "trabajador.html";
            } else {
                window.location.href = "login.html";
            }
        }
    } catch (error) {
        localStorage.removeItem("token");
        localStorage.removeItem("usuario");
        window.location.href = "login.html";
    }
}

/* ==========================================
   CARGAR TRABAJADORES
========================================== */
async function cargarTrabajadores() {
    const contenedor = document.getElementById("lista-trabajadores");
    if (!contenedor) return;

    contenedor.innerHTML = "<p>Cargando trabajadores...</p>";

    const token = obtenerToken();

    try {
        const respuesta = await fetch(API_URL, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.mensaje || "No se pudieron cargar los trabajadores");
        }

        const trabajadores = resultado.datos || resultado;
        mostrarTrabajadores(trabajadores);

    } catch (error) {
        console.error("❌ Error al cargar trabajadores:", error);
        contenedor.innerHTML = `<p class="mensaje error" style="display:block;">${error.message}</p>`;
    }
}

/* ==========================================
   MOSTRAR TRABAJADORES
========================================== */
function mostrarTrabajadores(trabajadores) {
    const contenedor = document.getElementById("lista-trabajadores");

    if (!trabajadores || trabajadores.length === 0) {
        contenedor.innerHTML = "<p>No hay trabajadores registrados.</p>";
        return;
    }

    let html = `
        <div style="overflow-x:auto;">
            <table class="tabla-trabajadores">
                <thead>
                    <tr>
                        <th>DNI</th>
                        <th>Trabajador</th>
                        <th>Especialidad</th>
                        <th>Teléfono</th>
                        <th>Correo</th>
                        <th>Estado</th>
                        <th>Acceso</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
    `;

    trabajadores.forEach(trabajador => {
        const estadoTrabajador = trabajador.estado_trabajador ?? trabajador.estado;
        const estadoUsuario = trabajador.estado_usuario ?? trabajador.estado;

        html += `
            <tr>
                <td>${trabajador.dni}</td>
                <td><strong>${trabajador.nombres} ${trabajador.apellidos}</strong></td>
                <td>${trabajador.especialidad || "-"}</td>
                <td>${trabajador.telefono || "-"}</td>
                <td>${trabajador.email || "-"}</td>
                <td>
                    <span class="estado ${estadoTrabajador ? "activo" : "inactivo"}">
                        ${estadoTrabajador ? "ACTIVO" : "INACTIVO"}
                    </span>
                </td>
                <td>
                    <span class="estado ${estadoUsuario ? "activo" : "inactivo"}">
                        ${estadoUsuario ? "CON ACCESO" : "SIN ACCESO"}
                    </span>
                </td>
                <td>
                    <button class="btn-tabla btn-editar" onclick="editarTrabajador(${trabajador.id_trabajador})">
                        ✏️ Editar
                    </button>
                    ${
                        estadoUsuario
                            ? `<button class="btn-tabla btn-denegar" onclick="denegarAcceso(${trabajador.id_trabajador})">🔒 Denegar</button>`
                            : `<button class="btn-tabla btn-conceder" onclick="concederAcceso(${trabajador.id_trabajador})">🔓 Conceder</button>`
                    }
                </td>
            </tr>
        `;
    });

    html += `
                </tbody>
            </table>
        </div>
    `;

    contenedor.innerHTML = html;
}

/* ==========================================
   MODAL Y ACCIONES
========================================== */
function abrirNuevo() {
    const form = document.getElementById("form-trabajador");
    if (form) form.reset();

    document.getElementById("id_trabajador").value = "";
    document.getElementById("titulo-modal").textContent = "➕ Nuevo trabajador";

    const campoPassword = document.getElementById("campo-password");
    const inputPassword = document.getElementById("password");

    if (campoPassword) campoPassword.style.display = "flex";
    if (inputPassword) inputPassword.required = true;

    abrirModal();
}

function abrirModal() {
    const modal = document.getElementById("modal-trabajador");
    if (modal) modal.classList.add("visible");
}

function cerrarModal() {
    const modal = document.getElementById("modal-trabajador");
    if (modal) modal.classList.remove("visible");
}

/* ==========================================
   GUARDAR TRABAJADOR
========================================== */
async function guardarTrabajador(event) {
    event.preventDefault();

    const id = document.getElementById("id_trabajador").value;

    const datos = {
        dni: document.getElementById("dni").value.trim(),
        nombres: document.getElementById("nombres").value.trim(),
        apellidos: document.getElementById("apellidos").value.trim(),
        telefono: document.getElementById("telefono").value.trim(),
        especialidad: document.getElementById("especialidad").value.trim(),
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value
    };

    const token = obtenerToken();

    try {
        let respuesta;

        if (id) {
            respuesta = await fetch(`${API_URL}/${id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    dni: datos.dni,
                    nombres: datos.nombres,
                    apellidos: datos.apellidos,
                    telefono: datos.telefono,
                    especialidad: datos.especialidad
                })
            });
        } else {
            respuesta = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(datos)
            });
        }

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.mensaje || "No se pudo guardar el trabajador");
        }

        mostrarMensaje(resultado.mensaje, "exito");
        cerrarModal();
        cargarTrabajadores();

    } catch (error) {
        console.error(error);
        mostrarMensaje(error.message, "error");
    }
}

/* ==========================================
   EDITAR / CONCEDER / DENEGAR ACCESO
========================================== */
async function editarTrabajador(id) {
    const token = obtenerToken();

    try {
        const respuesta = await fetch(`${API_URL}/${id}`, {
            headers: { "Authorization": `Bearer ${token}` }
        });

        const resultado = await respuesta.json();
        if (!respuesta.ok) throw new Error(resultado.mensaje);

        const trabajador = resultado.datos || resultado;

        document.getElementById("id_trabajador").value = trabajador.id_trabajador;
        document.getElementById("dni").value = trabajador.dni;
        document.getElementById("nombres").value = trabajador.nombres;
        document.getElementById("apellidos").value = trabajador.apellidos;
        document.getElementById("telefono").value = trabajador.telefono || "";
        document.getElementById("especialidad").value = trabajador.especialidad || "";
        document.getElementById("email").value = trabajador.email || "";

        document.getElementById("password").value = "";
        document.getElementById("password").required = false;
        document.getElementById("campo-password").style.display = "none";
        document.getElementById("titulo-modal").textContent = "✏️ Editar trabajador";

        abrirModal();
    } catch (error) {
        mostrarMensaje(error.message, "error");
    }
}

async function concederAcceso(id) {
    if (!confirm("¿Deseas conceder nuevamente el acceso a este trabajador?")) return;
    await cambiarAcceso(id, "conceder-acceso");
}

async function denegarAcceso(id) {
    if (!confirm("¿Deseas denegar el acceso a este trabajador?")) return;
    await cambiarAcceso(id, "denegar-acceso");
}

async function cambiarAcceso(id, accion) {
    const token = obtenerToken();

    try {
        const respuesta = await fetch(`${API_URL}/${id}/${accion}`, {
            method: "PUT",
            headers: { "Authorization": `Bearer ${token}` }
        });

        const resultado = await respuesta.json();
        if (!respuesta.ok) throw new Error(resultado.mensaje);

        mostrarMensaje(resultado.mensaje, "exito");
        cargarTrabajadores();
    } catch (error) {
        mostrarMensaje(error.message, "error");
    }
}

function mostrarMensaje(texto, tipo) {
    const mensaje = document.getElementById("mensaje");
    if (!mensaje) return;

    mensaje.textContent = texto;
    mensaje.className = `mensaje ${tipo}`;

    setTimeout(() => {
        mensaje.className = "mensaje";
    }, 4000);
}