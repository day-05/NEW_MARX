const formularioLogin = document.getElementById("formulario-login");
const mensajeLogin = document.getElementById("mensaje-login");
const btnLogin = document.getElementById("btn-login");


formularioLogin.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;


    mensajeLogin.textContent = "";
    mensajeLogin.className = "mensaje-login";

    btnLogin.disabled = true;
    btnLogin.textContent = "⏳ Ingresando...";


    try {

        const respuesta = await fetch(
            "http://localhost:3000/api/usuarios/login",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    password: password
                })
            }
        );


        const resultado = await respuesta.json();


        if (!respuesta.ok || !resultado.ok) {

            mensajeLogin.textContent =
                resultado.mensaje || "No se pudo iniciar sesión";

            mensajeLogin.classList.add("mensaje-error");

            return;
        }


        // ==============================================
        // GUARDAR SESIÓN
        // ==============================================

        localStorage.setItem(
            "token",
            resultado.token
        );


        localStorage.setItem(
            "usuario",
            JSON.stringify(resultado.usuario)
        );


        mensajeLogin.textContent =
            "¡Inicio de sesión correcto!";

        mensajeLogin.classList.add("mensaje-exito");


        // ==============================================
        // REDIRECCIÓN SEGÚN ROL
        // ==============================================

        setTimeout(() => {

            if (resultado.usuario.id_rol === 1) {

                window.location.replace("admin.html");

            } else if (resultado.usuario.id_rol === 2) {

                window.location.replace("trabajador.html");

            }

        }, 700);


    } catch (error) {

        console.error("Error:", error);

        mensajeLogin.textContent =
            "No se pudo conectar con el servidor";

        mensajeLogin.classList.add("mensaje-error");

    } finally {

        btnLogin.disabled = false;
        btnLogin.textContent = " Ingresar";

    }

});