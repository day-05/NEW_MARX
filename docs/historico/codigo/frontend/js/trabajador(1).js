document.addEventListener("DOMContentLoaded", () => {

    verificarTrabajador();

    const btnCerrarSesion =
        document.getElementById("btn-cerrar-sesion");

    if (btnCerrarSesion) {

        btnCerrarSesion.addEventListener("click", cerrarSesion);

    }

});


/* =========================
   VERIFICAR SESIÓN
========================= */

function verificarTrabajador() {

    const token = localStorage.getItem("token");

    const usuarioGuardado =
        localStorage.getItem("usuario");


    // No hay sesión

    if (!token || !usuarioGuardado) {

        window.location.href = "login.html";

        return;
    }


    let usuario;

    try {

        usuario = JSON.parse(usuarioGuardado);

    } catch (error) {

        localStorage.removeItem("token");
        localStorage.removeItem("usuario");

        window.location.href = "login.html";

        return;
    }


    /*
       El rol 2 corresponde a Trabajador
    */

    if (Number(usuario.id_rol) !== 2) {

        /*
           Si es administrador,
           lo enviamos a su panel.
        */

        if (Number(usuario.id_rol) === 1) {

            window.location.href = "admin.html";

            return;
        }


        // Cualquier otro rol

        localStorage.removeItem("token");
        localStorage.removeItem("usuario");

        window.location.href = "login.html";

        return;
    }


    // Mostrar información del trabajador

    const nombreTrabajador =
        document.getElementById("nombre-trabajador");

    if (nombreTrabajador) {

        nombreTrabajador.textContent =
            `👤 ${usuario.email}`;

    }

}


/* =========================
   CERRAR SESIÓN
========================= */

function cerrarSesion() {

    localStorage.removeItem("token");

    localStorage.removeItem("usuario");

    window.location.href = "index.html";

}