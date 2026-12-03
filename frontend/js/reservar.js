document.addEventListener("DOMContentLoaded", async () => {
    configurarFormulario();
    configurarBusquedaDni();
    configurarTerminos();
    await cargarDatosReservaDesdeURL();
});
async function cargarServicios() {
    try {
        const respuesta = await fetch("http://localhost:3000/api/servicios");
        if (!respuesta.ok) throw new Error("Error al obtener servicios");
        const resultado = await respuesta.json();
        const select = document.getElementById("servicio");
        resultado.datos.forEach(servicio => {
            const opcion = document.createElement("option");
            opcion.value = servicio.id_servicio;
            opcion.textContent = `${servicio.nombre} - S/ ${Number(servicio.precio).toFixed(2)}`;
            opcion.dataset.precio = servicio.precio;
            opcion.dataset.nombre = servicio.nombre;
            select.appendChild(opcion);
        });
    } catch (error) {
        console.error("Error:", error);
    }
}
function configurarFormulario() {
    const formulario = document.getElementById("formulario-reserva");
    formulario.addEventListener("submit", async event => {
        event.preventDefault();
        const dni = document.getElementById("dni").value.trim();
        const nombre = document.getElementById("nombre").value.trim();
        const apellido = document.getElementById("apellido").value.trim();
        const telefono = document.getElementById("telefono").value.trim();
        const correo = document.getElementById("correo").value.trim();
        const direccion = document.getElementById("direccion").value.trim();
        const clienteEncontrado = document.getElementById("mensaje-dni").textContent.includes("Cliente encontrado");
        // SI ES CLIENTE NUEVO
        if (!clienteEncontrado) {
            await registrarCliente({
                dni,
                nombres: nombre,
                apellidos: apellido,
                telefono,
                email: correo,
                direccion
            });
            return;
        }
        // VERIFICAR CLIENTE
        if (!window.clienteActual) {
            alert("⚠️ Primero debe buscar o registrar el cliente.");
            return;
        }
        // OBTENER SERVICIOS (Usa los traídos por URL o los del select antiguo)
        const servicios = window.serviciosDetalle || obtenerServiciosSeleccionados();
        if (!servicios || servicios.length === 0) {
            alert("⚠️ Debe seleccionar al menos un servicio.");
            return;
        }
        const adelanto = Number(document.getElementById("adelanto").value);
        const voucher = document.getElementById("voucher").files[0];
        if (!voucher) {
            alert("⚠️ Debe subir el voucher de Yape.");
            return;
        }    
        // OBTENER FECHA Y HORA
        const fecha = document.getElementById("fecha").value;
        const hora = document.getElementById("hora").value;
        if (!fecha || !hora) {
            alert("⚠️ Debe seleccionar fecha y hora.");
            return;
        }
        // CREAR CITA (id_trabajador en null)
        await crearCita({
            id_cliente: window.clienteActual.id_cliente,
            id_trabajador: null,
            fecha,
            hora_inicio: hora,
            observaciones: "",
            servicios,
            adelanto,
            voucher
        });
    });
}
async function registrarCliente(datos) {
    try {
        const respuesta = await fetch("http://localhost:3000/api/clientes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(datos)
        });
        const resultado = await respuesta.json();
        if (!respuesta.ok) {
            alert(resultado.mensaje || "No se pudo registrar el cliente.");
            return;
        }
        alert("✅ Cliente registrado correctamente.");
        window.clienteActual = resultado.datos;
    } catch (error) {
        console.error("Error registrando cliente:", error);
        alert("❌ No se pudo conectar con el servidor.");
    }
}
function configurarBusquedaDni() {
    const boton = document.getElementById("btn-buscar-dni");
    boton.addEventListener("click", buscarCliente);
}
async function buscarCliente() {
    const dni = document.getElementById("dni").value.trim();
    const mensaje = document.getElementById("mensaje-dni");
    if (!/^\d{8}$/.test(dni)) {
        mensaje.textContent = "⚠️ El DNI debe tener 8 dígitos.";
        return;
    }
    mensaje.textContent = "🔎 Buscando cliente...";
    try {
        const respuesta = await fetch(`http://localhost:3000/api/clientes/dni/${dni}`);
        const resultado = await respuesta.json();
        if (respuesta.ok && resultado.encontrado) {
            cargarDatosCliente(resultado.datos);
            window.clienteActual = resultado.datos;
            mensaje.textContent = "✅ Cliente encontrado.";
        } else {
            limpiarDatosCliente();
            mensaje.textContent = "⚠️ Cliente nuevo. Complete sus datos.";
        }
    } catch (error) {
        console.error("Error buscando cliente:", error);
        mensaje.textContent = "❌ No se pudo consultar el cliente.";
    }
}
function cargarDatosCliente(cliente) {
    document.getElementById("nombre").value = cliente.nombres || "";
    document.getElementById("apellido").value = cliente.apellidos || "";
    document.getElementById("telefono").value = cliente.telefono || "";
    document.getElementById("correo").value = cliente.email || "";
    document.getElementById("direccion").value = cliente.direccion || "";
    bloquearDatosCliente();
}
function bloquearDatosCliente() {
    document.getElementById("nombre").readOnly = true;
    document.getElementById("apellido").readOnly = true;
    document.getElementById("telefono").readOnly = true;
    document.getElementById("correo").readOnly = true;
    document.getElementById("direccion").readOnly = true;
}
function limpiarDatosCliente() {
    document.getElementById("nombre").value = "";
    document.getElementById("apellido").value = "";
    document.getElementById("telefono").value = "";
    document.getElementById("correo").value = "";
    document.getElementById("direccion").value = "";
    desbloquearDatosCliente();
}
function desbloquearDatosCliente() {
    document.getElementById("nombre").readOnly = false;
    document.getElementById("apellido").readOnly = false;
    document.getElementById("telefono").readOnly = false;
    document.getElementById("correo").readOnly = false;
    document.getElementById("direccion").readOnly = false;
}
function obtenerServiciosSeleccionados() {
    const select = document.getElementById("servicio");
    if (!select) return [];
    const opciones = Array.from(select.selectedOptions);
    return opciones.map(opcion => ({
        id_servicio: Number(opcion.value),
        cantidad: 1,
        precio_unitario: Number(opcion.dataset.precio)
    }));
}
async function crearCita(datos) {
    try {
        const respuestaCita = await fetch("http://localhost:3000/api/citas", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                id_cliente: datos.id_cliente,
                id_trabajador: datos.id_trabajador,
                fecha: datos.fecha,
                hora_inicio: datos.hora_inicio,
                observaciones: datos.observaciones,
                servicios: datos.servicios
            })
        });
        const resultadoCita = await respuestaCita.json();
        if (!respuestaCita.ok) {
            alert(resultadoCita.mensaje || "No se pudo crear la cita.");
            return;
        }
        const cita = resultadoCita.datos;
        // REGISTRAR PAGO
        const formularioPago = new FormData();
        formularioPago.append("id_cita", cita.id_cita);
        formularioPago.append("metodo_pago", "YAPE");
        formularioPago.append("monto", datos.adelanto);
        formularioPago.append("voucher", datos.voucher);
        const respuestaPago = await fetch("http://localhost:3000/api/pagos", {
            method: "POST",
            body: formularioPago
        });
        const resultadoPago = await respuestaPago.json();
        if (!respuestaPago.ok) {
            alert("La cita fue creada, pero no se pudo registrar el pago.");
            console.error(resultadoPago);
            return;
        }
        alert("🎉 ¡Reserva registrada correctamente! Tu adelanto está pendiente de validación.");
        document.getElementById("formulario-reserva").reset();
        document.getElementById("lista-servicios").textContent = "No hay servicios seleccionados.";
        document.getElementById("total-reserva").textContent = "0.00";
    } catch (error) {
        console.error("Error creando reserva:", error);
        alert("❌ No se pudo conectar con el servidor.");
    }
}
function configurarCalculoTotal() {
    const select = document.getElementById("servicio");
    if (select) select.addEventListener("change", actualizarResumen);
    const adelanto = document.getElementById("adelanto");
    if (adelanto) {
        adelanto.addEventListener("input", () => {
            const valor = Number(adelanto.value) || 0;
            document.getElementById("adelanto-mostrado").textContent = valor.toFixed(2);
        });
    }
}
function actualizarResumen() {
    const select = document.getElementById("servicio");
    const lista = document.getElementById("lista-servicios");
    const totalElemento = document.getElementById("total-reserva");
    if (!select) return;
    const servicios = Array.from(select.selectedOptions);
    if (servicios.length === 0) {
        lista.textContent = "No hay servicios seleccionados.";
        totalElemento.textContent = "0.00";
        return;
    }
    let total = 0;
    lista.innerHTML = "";
    servicios.forEach(servicio => {
        const precio = Number(servicio.dataset.precio);
        total += precio;
        const elemento = document.createElement("div");
        elemento.textContent = `${servicio.dataset.nombre} - S/ ${precio.toFixed(2)}`;
        lista.appendChild(elemento);
    });
    totalElemento.textContent = total.toFixed(2);
}
async function cargarDatosReservaDesdeURL() {
    const parametros = new URLSearchParams(window.location.search);
    const fecha = parametros.get("fecha");
    const hora = parametros.get("hora");
    const servicios = parametros.get("servicios");
    if (fecha) {
        const campoFecha = document.getElementById("fecha");
        if (campoFecha) {
            campoFecha.value = fecha;
            campoFecha.readOnly = true;
        }
    }
    if (hora) {
        const campoHora = document.getElementById("hora");
        if (campoHora) {
            campoHora.value = hora;
            campoHora.readOnly = true;
        }
    }
    if (servicios) {
        const arrayIds = servicios.split(",").map(id => Number(id));
        window.serviciosSeleccionados = arrayIds;
        await cargarYRenderizarServiciosURL(arrayIds);
    } else {
        window.serviciosSeleccionados = [];
    }
}
async function cargarYRenderizarServiciosURL(idsArray) {
    const lista = document.getElementById("lista-servicios");
    const totalElemento = document.getElementById("total-reserva");
    try {
        const respuesta = await fetch("http://localhost:3000/api/servicios");
        if (!respuesta.ok) throw new Error("Error al obtener servicios");
        const resultado = await respuesta.json();
        const serviciosFiltrados = resultado.datos.filter(servicio => 
            idsArray.includes(Number(servicio.id_servicio))
        );
        if (serviciosFiltrados.length === 0) {
            lista.textContent = "No se encontraron los servicios seleccionados.";
            totalElemento.textContent = "0.00";
            return;
        }
        let total = 0;
        lista.innerHTML = "";
        window.serviciosDetalle = [];
        serviciosFiltrados.forEach(servicio => {
            const precio = Number(servicio.precio);
            total += precio;
            window.serviciosDetalle.push({
                id_servicio: Number(servicio.id_servicio),
                cantidad: 1,
                precio_unitario: precio
            });
            const elemento = document.createElement("div");
            elemento.textContent = `${servicio.nombre} - S/ ${precio.toFixed(2)}`;
            lista.appendChild(elemento);
        });
        totalElemento.textContent = total.toFixed(2);
    } catch (error) {
        console.error("Error al cargar servicios del resumen:", error);
        if (lista) lista.textContent = "Error al obtener la información de los servicios.";
    }
}
function configurarTerminos() {
    const checkbox = document.getElementById("acepto-terminos");
    const btnSolicitar = document.getElementById("btn-solicitar");

    if (checkbox && btnSolicitar) {
        checkbox.addEventListener("change", () => {
            // Si está marcado, se quita el atributo disabled, si no, se vuelve a poner
            btnSolicitar.disabled = !checkbox.checked;
        });
    }
}