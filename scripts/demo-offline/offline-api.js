/*
 * Modo demostración sin conexión para el CD.
 * Intercepta fetch y responde con los datos congelados de datos-demo.js.
 * No crea reservas, pagos ni pedidos reales: todo es simulado.
 */
(() => {
    const DATOS = window.DATOS_DEMO || {};
    const fetchOriginal = window.fetch.bind(window);

    // Polyfills para file:// (Chrome no expone randomUUID ni subtle fuera de localhost).
    if (!globalThis.crypto) globalThis.crypto = {};
    if (!crypto.randomUUID) {
        crypto.randomUUID = () => "demo-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
    }
    if (!crypto.subtle) crypto.subtle = {};
    if (!crypto.subtle.digest) {
        crypto.subtle.digest = async (_algoritmo, datos) => {
            const bytes = new Uint8Array(datos);
            let h = 2166136261;
            for (const b of bytes) { h ^= b; h = Math.imul(h, 16777619); }
            const salida = new Uint8Array(32);
            for (let i = 0; i < 32; i++) { h ^= i; h = Math.imul(h, 16777619); salida[i] = h & 255; }
            return salida.buffer;
        };
    }

    const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), {
        status: estado, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
    const ok = (datos, extra = {}) => ({ ok: true, datos, ...extra });
    const lista = (clave) => DATOS[clave]?.datos || [];

    const leerCuerpo = async (init) => {
        try {
            if (typeof init?.body === "string") return JSON.parse(init.body);
            if (init?.body instanceof FormData) return Object.fromEntries(init.body.entries());
        } catch { /* cuerpo no JSON */ }
        return {};
    };

    const tokenDemo = (rol) => {
        const payload = { id_usuario: rol === 2 ? 2 : 1, id_rol: rol, exp: Math.floor(Date.now() / 1000) + 86400 };
        return "demo." + btoa(JSON.stringify(payload)) + ".demo";
    };

    const productos = () => lista("GET /api/tienda/productos").length
        ? lista("GET /api/tienda/productos") : lista("GET /api/productos");
    const servicios = () => lista("GET /api/servicios");

    const pedidos = new Map();
    let secuencia = 0;

    function cotizar(cuerpo) {
        const lineas = (cuerpo?.productos || []).map((item) => {
            const producto = productos().find((p) => Number(p.id_producto) === Number(item.id_producto));
            if (!producto) return null;
            const cantidad = Math.max(1, Math.min(99, Number(item.cantidad) || 1));
            return {
                ...producto, cantidad, precio_unitario: Number(producto.precio),
                importe: +(Number(producto.precio) * cantidad).toFixed(2),
                nombre_producto: producto.nombre, disponible: true
            };
        }).filter(Boolean);
        const total = +lineas.reduce((suma, linea) => suma + linea.importe, 0).toFixed(2);
        return { ok: true, disponible: lineas.length > 0, datos: lineas, total };
    }

    function nuevoPedido(cuerpo) {
        const cotizacion = cotizar(cuerpo);
        const numero = "D-" + (Date.now().toString(16) + "0000000000000000").slice(0, 16).toUpperCase();
        const pedido = {
            numero, estado: "PENDIENTE_PAGO", modo: "demo", total: cotizacion.total,
            productos: cotizacion.datos, creado_utc: new Date().toISOString(),
            vence_pago_utc: new Date(Date.now() + 30 * 60000).toISOString()
        };
        pedidos.set(numero, pedido);
        return pedido;
    }

    function respuestaChat(texto) {
        const mensaje = String(texto || "").toLocaleLowerCase("es-PE");
        if (/precio|costo|cu[aá]nto|tarifa/.test(mensaje)) {
            const muestra = servicios().filter((s) => s.precio != null).slice(0, 3)
                .map((s) => `${s.nombre}: S/ ${Number(s.precio).toFixed(2)}`).join(" · ");
            return { respuesta: `En esta demostración los precios son ficticios. Algunos ejemplos: ${muestra || "consulta el catálogo"}.`, enlace: { ruta: "index.html#servicios", etiqueta: "Ver catálogo" } };
        }
        if (/reserv|cita|horario|disponib/.test(mensaje)) {
            return { respuesta: "Puedo orientarte con una reserva de demostración. Elige un tratamiento, la fecha y la hora en el formulario; no se cobrará nada.", enlace: { ruta: "reservar.html", etiqueta: "Ir a reservar" } };
        }
        if (/producto|tienda|comprar|bolsa/.test(mensaje)) {
            return { respuesta: "La tienda de la demostración tiene productos ficticios y un flujo de pago simulado con comprobante de ejemplo.", enlace: { ruta: "tienda.html", etiqueta: "Abrir tienda" } };
        }
        if (/hola|buenas|saludos/.test(mensaje)) {
            return { respuesta: "Hola, soy LÍA. En esta versión sin conexión puedo mostrarte el catálogo, orientarte con una reserva simulada o llevarte a la tienda." };
        }
        return { respuesta: "Esta es una demostración sin conexión: puedo mostrarte servicios, precios ficticios, reservas simuladas y la tienda. ¿Qué te gustaría ver?", enlace: { ruta: "index.html#servicios", etiqueta: "Ver servicios" } };
    }

    function responder(metodo, ruta, init) {
        const cuerpo = init?._cuerpo;

        if (metodo === "POST" && ruta === "/api/usuarios/login") {
            const email = String(cuerpo?.email || "demo@example.test");
            const rol = /ana|trabajadora/i.test(email) ? 2 : 1;
            return json({
                ok: true, token: tokenDemo(rol),
                usuario: { id_usuario: rol, id_rol: rol, nombres: rol === 1 ? "Administración" : "Ana", apellidos: "Demo", email, estado: 1 }
            });
        }

        if (metodo === "POST" && (ruta === "/api/lia/chat" || ruta === "/api/lia/lab/chat")) {
            return json(respuestaChat(cuerpo?.mensaje));
        }

        if (metodo === "POST" && (ruta === "/api/citas/verificar-reserva" || ruta === "/api/citas/verificar-disponibilidad")) {
            const ids = new Set((cuerpo?.servicios || []).map((s) => Number(s.id_servicio ?? s)));
            const minutos = servicios().filter((s) => ids.has(Number(s.id_servicio)))
                .reduce((suma, s) => suma + (Number(s.duracion_minutos) || 45), 0) || 45;
            const [h, m] = String(cuerpo?.hora_inicio || cuerpo?.hora || "10:00").split(":").map(Number);
            const fin = new Date(2000, 0, 1, h || 10, m || 0, 0);
            fin.setMinutes(fin.getMinutes() + minutos);
            const hhmm = `${String(fin.getHours()).padStart(2, "0")}:${String(fin.getMinutes()).padStart(2, "0")}`;
            return json({ ok: true, disponible: true, hora_inicio: cuerpo?.hora_inicio || cuerpo?.hora || "10:00", hora_fin: hhmm, duracion_total_minutos: minutos });
        }

        if (metodo === "POST" && ruta === "/api/clientes") {
            return json(ok({ id_cliente: 1, token_reserva: "demo-reserva" }));
        }

        if (metodo === "POST" && ruta === "/api/citas") {
            return json(ok({ id_cita: 1, token_pago: "demo-pago" }));
        }

        if (metodo === "POST" && ruta === "/api/pagos") {
            return json(ok({ id_pago: 1, estado: "PENDIENTE" }, { mensaje: "Adelanto simulado; no se cobró nada." }));
        }

        if (metodo === "POST" && ruta === "/api/tienda/cotizacion") {
            return json(cotizar(cuerpo));
        }

        if (metodo === "POST" && ruta === "/api/tienda/pedidos") {
            return json(ok(nuevoPedido(cuerpo)));
        }

        if (metodo === "POST" && /^\/api\/tienda\/pedidos\/[^/]+\/comprobante-demo$/.test(ruta)) {
            const numero = decodeURIComponent(ruta.split("/")[4]);
            const pedido = pedidos.get(numero) || { numero, modo: "demo", total: 0, productos: [] };
            pedido.estado = "PENDIENTE_VALIDACION";
            return json(ok(pedido));
        }

        if (metodo === "POST" && ruta === "/api/portal-cliente/codigos") {
            return json(ok({ codigo: "DEMO-1234", expira_utc: new Date(Date.now() + 3600000).toISOString() }));
        }

        if (metodo === "GET" && ruta === "/api/tienda/yape") {
            return json(ok({ habilitado: true, demo_disponible: true, titular: "Demostración universitaria", numero: null }));
        }

        if (metodo === "GET" && /^\/api\/citas\/[^/]+\/detalle$/.test(ruta)) {
            const id = decodeURIComponent(ruta.split("/")[3]);
            const cita = lista("GET /api/citas").find((c) => String(c.id_cita) === id) || {};
            return json(ok({ cita, servicios: [], pagos: [], boleta: null }));
        }

        if (metodo === "GET" && /^\/api\/citas\/[^/]+\/auditoria$/.test(ruta)) {
            return json(ok([]));
        }

        if (metodo === "GET" && /^\/api\/tienda\/pedidos\/[^/]+$/.test(ruta)) {
            const numero = decodeURIComponent(ruta.split("/")[4]);
            return json(ok(pedidos.get(numero) || {
                numero, estado: "PENDIENTE_PAGO", modo: "demo", total: 0, productos: [],
                vence_pago_utc: new Date(Date.now() + 30 * 60000).toISOString()
            }));
        }

        if (metodo === "GET" && ruta === "/api/portal-cliente/sesion") {
            return json(ok({ cliente: null }));
        }

        const guardado = DATOS[metodo + " " + ruta];
        if (guardado !== undefined) return json(guardado);

        if (metodo !== "GET") {
            return json({ ok: true, datos: {}, mensaje: "Acción simulada en la demostración sin conexión." });
        }

        return json({ ok: true, datos: [], mensaje: "Modo demostración sin conexión." });
    }

    window.fetch = async (entrada, init = {}) => {
        // Base http ficticia: con file://, new URL("/api/x", location.href) daría "/C:/api/x".
        const url = new URL(typeof entrada === "string" ? entrada : entrada.url, "http://demo.local");
        if (!url.pathname.startsWith("/api/")) return fetchOriginal(entrada, init);
        const metodo = String(init.method || (typeof entrada === "object" && entrada.method) || "GET").toUpperCase();
        const copia = { ...init };
        copia._cuerpo = await leerCuerpo(init);
        return responder(metodo, url.pathname, copia);
    };
})();
