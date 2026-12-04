const Tienda = (() => {
    const clave = "yulisa.tienda.bolsa.v1";
    const clavePedido = "yulisa.tienda.pedido.v1";
    const nombresEstado = {
        PENDIENTE_PAGO: "Pendiente de pago", PENDIENTE_VALIDACION: "Pendiente de validación", PAGADO: "Pagado",
        LISTO_RECOJO: "Listo para recojo", ENTREGADO: "Entregado", CANCELADO: "Cancelado",
        PREPARACION: "En preparación", PAGO_RECHAZADO: "Pago rechazado"
    };
    const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
    const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (letra) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[letra]);

    function leerBolsa() {
        try {
            const datos = JSON.parse(localStorage.getItem(clave) || "[]");
            if (!Array.isArray(datos)) return [];
            const porId = new Map();
            for (const p of datos) {
                if (Number.isInteger(p?.id_producto) && p.id_producto > 0 && p.id_producto <= 2147483647 &&
                    Number.isInteger(p.cantidad) && p.cantidad >= 1 && p.cantidad <= 99) {
                    porId.set(p.id_producto, { id_producto: p.id_producto, cantidad: p.cantidad });
                }
            }
            return [...porId.values()].slice(0, 30);
        } catch {
            return [];
        }
    }

    function guardarBolsa(productos) {
        try {
            localStorage.setItem(clave, JSON.stringify(productos));
            return true;
        } catch {
            return false;
        }
    }

    async function api(ruta, opciones) {
        const respuesta = await fetch(ORIGEN_API_PUBLICA + "/api/tienda/" + ruta, {
            cache: "no-store", ...opciones
        });
        const datos = await respuesta.json();
        if (!respuesta.ok || !datos.ok) {
            const error = new Error(datos.mensaje || "No pudimos cargar la tienda.");
            error.estado = respuesta.status;
            throw error;
        }
        return datos;
    }

    function leerSesion(nombre = clavePedido) {
        try { return JSON.parse(sessionStorage.getItem(nombre) || "null"); }
        catch { return null; }
    }

    function guardarSesion(datos, nombre = clavePedido) {
        try { sessionStorage.setItem(nombre, JSON.stringify(datos)); }
        catch { return false; }
        return true;
    }

    const fechaLima = new Intl.DateTimeFormat("es-PE", {
        timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short"
    });
    const fecha = (valor) => valor ? fechaLima.format(new Date(valor)) : "—";
    const titulos = { PENDIENTE_PAGO: "Pedido registrado", PENDIENTE_VALIDACION: "Comprobante enviado · pago en revisión",
        PAGADO: "Pago aprobado", PAGO_RECHAZADO: "Pago rechazado", PREPARACION: "Pedido en preparación",
        LISTO_RECOJO: "Listo para recojo", ENTREGADO: "Entregado", CANCELADO: "Pedido cancelado" };
    function historial(eventos = []) {
        return `<ol class="historial-tienda">${eventos.map((e) => `<li><strong>${escapar(titulos[e.estado] || "Estado actualizado")}</strong>
            <time datetime="${escapar(e.creado_utc)}">${escapar(fecha(e.creado_utc))}</time></li>`).join("")}</ol>`;
    }
    function lineas(datos) {
        return datos.map((p) => {
            const foto = fotoCatalogo(p, "productos")?.src || "assets/branding/isotipo-dorado.png";
            const unitario = p.precio_unitario ?? p.precio;
            return `<article class="linea-checkout"><img src="${escapar(foto)}" width="62" height="62" alt="">
                <div><h3>${escapar(p.nombre_producto || p.nombre || "Producto no disponible")}</h3>
                <p>${p.cantidad} × ${unitario == null ? "—" : escapar(soles.format(unitario))}</p></div>
                <strong>${p.disponible === false ? "No disponible" : escapar(soles.format(p.importe ?? p.cantidad * unitario))}</strong></article>`;
        }).join("");
    }
    return {
        clave, escapar, soles: (valor) => soles.format(valor), leerBolsa, guardarBolsa, api,
        leerSesion, guardarSesion, estado: (valor) => nombresEstado[valor] || "Sin estado",
        fecha, historial, lineas
    };
})();
