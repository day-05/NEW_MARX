(() => {
    const clave = "yulisa-portal-cliente";
    const formulario = document.getElementById("verificar-cliente");
    const salida = document.getElementById("portal-estado");
    const salir = document.getElementById("salir-cliente");
    const listado = document.getElementById("portal-citas");

    function cerrar() {
        sessionStorage.removeItem(clave);
        listado.replaceChildren();
        formulario.hidden = false;
        salir.hidden = true;
    }

    async function pedir(ruta, cuerpo, method = "GET") {
        const headers = { "Content-Type": "application/json" };
        const token = sessionStorage.getItem(clave);
        if (token) headers["X-Cliente-Token"] = token;
        const respuesta = await fetch(`/api/portal-cliente/${ruta}`, { method, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
        const datos = await respuesta.json();
        if (!respuesta.ok) {
            if (respuesta.status === 401) cerrar();
            throw new Error(datos.mensaje || "No pudimos completar tu solicitud.");
        }
        return datos;
    }

    function tarjeta(cita) {
        const panel = document.createElement("section");
        const encabezado = document.createElement("h2");
        encabezado.textContent = `${cita.fecha} · ${cita.hora} · ${cita.estado}`;
        panel.append(encabezado);
        if (["PENDIENTE", "CONFIRMADA"].includes(cita.estado) && Date.parse(`${cita.fecha}T${cita.hora}:00-05:00`) > Date.now()) {
            const form = document.createElement("form");
            form.className = "eq-filtros";
            form.innerHTML = `<label class="eq-campo-filtro">Nueva fecha <input name="fecha" type="date" required></label>
                <label class="eq-campo-filtro">Nueva hora <input name="hora" type="time" required></label>
                <button class="eq-boton" value="reprogramar">Reprogramar</button>
                <button class="eq-secundario" value="cancelar" formnovalidate>Cancelar cita</button>`;
            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const accion = e.submitter?.value || "reprogramar";
                if (accion === "cancelar" && !window.confirm("¿Cancelar esta cita? Si hiciste un adelanto, contacta al estudio para revisarlo.")) return;
                const botones = [...form.querySelectorAll("button")];
                botones.forEach(b => { b.disabled = true; });
                try {
                    await pedir(`citas/${cita.id_cita}`, { accion, fecha: form.elements.fecha.value, hora_inicio: form.elements.hora.value }, "PATCH");
                    await cargar();
                } catch (error) { salida.textContent = error.message; }
                finally { botones.forEach(b => { b.disabled = false; }); }
            });
            panel.append(form);
        }
        return panel;
    }

    async function cargar() {
        const { datos } = await pedir("citas");
        listado.replaceChildren(...datos.map(tarjeta));
        formulario.hidden = true;
        salir.hidden = false;
        salida.textContent = datos.length ? "Estas son tus citas registradas." : "Tu cuenta todavía no tiene citas registradas.";
    }

    formulario.addEventListener("submit", async (e) => {
        e.preventDefault();
        const boton = formulario.querySelector("button");
        boton.disabled = true;
        try {
            const { token } = await pedir("sesion", { contacto: formulario.elements.contacto.value, codigo: formulario.elements.codigo.value }, "POST");
            sessionStorage.setItem(clave, token);
            formulario.reset();
            await cargar();
        } catch (error) { salida.textContent = error.message; }
        finally { boton.disabled = false; }
    });
    salir.addEventListener("click", () => { cerrar(); salida.textContent = "Acceso cerrado en esta pestaña."; });
    if (sessionStorage.getItem(clave)) cargar().catch(error => { salida.textContent = error.message; });
})();
