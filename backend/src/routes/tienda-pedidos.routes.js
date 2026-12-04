const express = require("express");
const multer = require("multer");
const { createHash } = require("node:crypto");
const path = require("node:path");
const { crearRepositorioTienda } = require("../repositories/tienda.repository");
const { crearArchivosTienda } = require("../utils/tienda-archivos");
const { lineasValidas } = require("./tienda.routes");
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");

const admin = [verificarAutenticacion, verificarRol(1)];
const estados = ["PENDIENTE_PAGO", "PENDIENTE_VALIDACION", "PAGADO", "PREPARACION", "LISTO_RECOJO", "ENTREGADO", "CANCELADO"];
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const numeroValido = /^[TD]-[A-F0-9]{16}$/;
const esDemo = (numero) => numero.startsWith("D-");
// Docker enmascara la IP de origen; el compose demo habilita la simulación de forma explícita.
const local = (req) => process.env.DEMO_HABILITADO === "true" ||
    ["127.0.0.1", "::ffff:127.0.0.1", "::1"].includes(req.get("X-Real-IP") || req.socket.remoteAddress);
const secretoValido = /^[a-f0-9]{64}$/i;
const referenciaValida = /^[A-Z0-9][A-Z0-9-]{3,79}$/;

function limitar(maximo) {
    const visitas = new Map();
    return (req, res, next) => {
        const ahora = Date.now();
        for (const [clave, fila] of visitas) if (fila.hasta <= ahora) visitas.delete(clave);
        if (!visitas.has(req.ip) && visitas.size >= 4096) {
            return res.status(429).json({ ok: false, mensaje: "Inténtalo en un momento." });
        }
        const intento = visitas.get(req.ip) || { cantidad: 0, hasta: ahora + 60000 };
        intento.cantidad++;
        visitas.set(req.ip, intento);
        if (intento.cantidad <= maximo) return next();
        return res.set("Retry-After", String(Math.ceil((intento.hasta - ahora) / 1000)))
            .status(429).json({ ok: false, mensaje: "Demasiados intentos. Espera unos segundos." });
    };
}

function carga(campo, fileSize) {
    const upload = multer({ storage: multer.memoryStorage(), limits: { files: 1, fields: 2, fieldSize: 160, fileSize } }).single(campo);
    return (req, res, next) => upload(req, res, (error) => {
        if (!error) return next();
        return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400)
            .json({ ok: false, mensaje: "El archivo supera el tamaño permitido o el formulario no es válido." });
    });
}

const texto = (valor) => typeof valor === "string" ? valor.trim() : "";
const fechaISO = (valor) => {
    if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
    const fecha = new Date(valor + "T00:00:00Z");
    return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor ? fecha : null;
};
const entero = (valor, maximo) => /^\d+$/.test(String(valor)) && Number.isSafeInteger(Number(valor)) &&
    Number(valor) > 0 && Number(valor) <= maximo;
function contactoValido(datos) {
    const c = Object.fromEntries(["dni", "nombres", "apellidos", "telefono", "email"].map((k) => [k, texto(datos?.[k])]));
    if (!/^\d{8}$/.test(c.dni) || c.dni === "00000000" || !c.nombres || c.nombres.length > 100 || !c.apellidos || c.apellidos.length > 100 ||
        !/^\+?[\d ()-]{7,20}$/.test(c.telefono) || c.telefono.replace(/\D/g, "").length < 7 ||
        (c.email && (c.email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)))) return null;
    c.email ||= null;
    return c;
}

function crearRutasPedidos(repositorio = crearRepositorioTienda(), archivos = crearArchivosTienda()) {
    const router = express.Router();
    const respuesta = (res, datos, codigo = 200) => res.status(codigo).json({ ok: true, datos });
    const error = (res, mensaje, status = 400) => res.status(status).json({ ok: false, mensaje });
    const proteger = (handler) => async (req, res) => {
        res.set("Cache-Control", "no-store");
        try { return await handler(req, res); }
        catch (fallo) {
            if (fallo.status) return error(res, fallo.message, fallo.status);
            if ([51020, 51021].includes(fallo.number)) return error(res, fallo.message, 409);
            if ([2601, 2627].includes(fallo.number)) {
                return error(res, "El comprobante, la referencia de pago o el registro ya está en uso.", 409);
            }
            console.error("Tienda:", fallo.code || fallo.number || fallo.name);
            return error(res, "No pudimos completar la operación de tienda. Inténtalo nuevamente.", 503);
        }
    };
    const privado = limitar(30), compras = limitar(12), cargas = limitar(10);
    function credenciales(req, res, next) {
        if (!numeroValido.test(req.params.numero) || !secretoValido.test(req.get("X-Tienda-Clave") || "")) {
            return error(res, "No encontramos el pedido con esas credenciales.", 404);
        }
        return next();
    }
    function pedidoAdmin(req, res, next) {
        if (!numeroValido.test(req.params.numero) ||
            (req.params.pago !== undefined && !entero(req.params.pago, Number.MAX_SAFE_INTEGER))) {
            return error(res, "El identificador no es válido.");
        }
        return next();
    }

    router.get("/yape", proteger(async (req, res) => {
        const yape = await archivos.leerYape();
        return respuesta(res, { habilitado: Boolean(yape), numero: yape?.numero || null, titular: yape?.titular || null, demo_disponible: local(req) });
    }));
    router.get("/yape/qr", proteger(async (_req, res) => {
        const yape = await archivos.leerYape();
        if (!yape) return error(res, "Yape no está configurado.", 404);
        res.set("X-Content-Type-Options", "nosniff");
        return res.type(yape.tipo).send(Buffer.from(yape.imagen, "base64"));
    }));

    router.post("/pedidos", compras, proteger(async (req, res) => {
        const datos = req.body || {};
        const demo = datos.modo === "demo";
        if (datos.modo !== undefined && !["demo", "real"].includes(datos.modo)) return error(res, "Modo de compra no válido.");
        if (demo && !local(req)) return error(res, "La demostración solo está disponible en la instancia local.", 403);
        const clave = req.get("X-Tienda-Clave") || "";
        const idempotencia = req.get("Idempotency-Key") || "";
        const contacto = contactoValido(datos.contacto);
        if (!secretoValido.test(clave) || !uuid.test(idempotencia) || (!demo && !contacto) || datos.consentimiento !== true ||
            !lineasValidas(datos.productos) || typeof datos.total !== "number" || !Number.isFinite(datos.total) ||
            datos.total <= 0 || datos.total > 300000000000 || Math.abs(datos.total * 100 - Math.round(datos.total * 100)) > 0.001) {
            return error(res, "Revisa tus datos, el consentimiento y los productos seleccionados.");
        }
        if (!demo && !await archivos.leerYape()) return error(res, "Los pagos aún no están habilitados en la tienda.", 409);
        const productos = datos.productos.map(({ id_producto, cantidad }) => ({ id_producto, cantidad }))
            .sort((a, b) => a.id_producto - b.id_producto);
        await repositorio.vencerPedidos(demo ? "demo" : "real");
        const resultado = await repositorio.crearPedido({ idempotencia, contacto, productos, total: datos.total, modo: demo ? "demo" : "real" }, clave.toLowerCase());
        return respuesta(res, resultado.pedido, resultado.nuevo ? 201 : 200);
    }));
    router.get("/pedidos/:numero", privado, credenciales, proteger(async (req, res) => {
        await repositorio.vencerPedidos(esDemo(req.params.numero) ? "demo" : "real");
        return respuesta(res, await repositorio.seguimiento(req.params.numero, req.get("X-Tienda-Clave").toLowerCase()));
    }));
    router.post("/pedidos/:numero/comprobante", cargas, credenciales, carga("comprobante", 5 * 1024 * 1024),
        proteger(async (req, res) => {
            if (esDemo(req.params.numero)) return error(res, "Envía el comprobante de demostración generado por la tienda.", 409);
            if (!await archivos.leerYape()) return error(res, "Los pagos aún no están habilitados en la tienda.", 409);
            const envio = req.get("Idempotency-Key") || "";
            if (!uuid.test(envio)) return error(res, "La clave de envío no es válida.");
            const tipo = archivos.validarImagen(req.file);
            if (!tipo) return error(res, "Sube un comprobante JPG, PNG o WEBP válido.", 415);
            const claveArchivo = archivos.claveComprobante(req.file, tipo[0]);
            const pedido = await repositorio.registrarComprobante(req.params.numero, req.get("X-Tienda-Clave").toLowerCase(),
                envio, claveArchivo, () => archivos.guardarComprobante(claveArchivo, req.file.buffer));
            return respuesta(res, pedido);
        }));
    router.post("/pedidos/:numero/comprobante-demo", cargas, credenciales, proteger(async (req, res) => {
        if (!local(req) || !esDemo(req.params.numero)) return error(res, "Comprobante de demostración no disponible.", 403);
        const envio = req.get("Idempotency-Key") || "";
        if (!uuid.test(envio)) return error(res, "La clave de envío no es válida.");
        const archivo = createHash("sha256").update("demostracion:" + req.params.numero + ":" + envio.toLowerCase()).digest("hex");
        const pedido = await repositorio.registrarComprobante(req.params.numero, req.get("X-Tienda-Clave").toLowerCase(),
            envio, "demo-" + archivo, async () => {});
        return respuesta(res, pedido);
    }));

    router.use("/gestion", ...admin);
    router.get("/gestion/pedidos", proteger(async (req, res) => {
        const estado = req.query.estado || null;
        const modo = req.query.modo || "real";
        const q = req.query.q ?? "";
        const desde = fechaISO(req.query.desde), hasta = fechaISO(req.query.hasta);
        if ((estado && !estados.includes(estado)) || !["demo", "real"].includes(modo) || typeof q !== "string" || q.length > 120 ||
            (req.query.desde && !desde) || (req.query.hasta && !hasta) || (desde && hasta && desde > hasta)) {
            return error(res, "Revisa el estado y el intervalo de fechas.");
        }
        await repositorio.vencerPedidos(modo);
        return respuesta(res, await repositorio.listado(estado, { modo, q: q.trim(), desde, hasta }));
    }));
    router.get("/gestion/pedidos/:numero", pedidoAdmin, proteger(async (req, res) => {
        return respuesta(res, await repositorio.detalleGestion(req.params.numero));
    }));
    router.get("/gestion/pedidos/:numero/pagos/:pago/comprobante", pedidoAdmin, proteger(async (req, res) => {
        const archivo = await repositorio.archivoPago(req.params.numero, Number(req.params.pago));
        res.set("X-Content-Type-Options", "nosniff");
        if (esDemo(req.params.numero)) return res.sendFile(path.join(__dirname, "../../../frontend/public/assets/tienda/comprobante-demo.svg"));
        return res.download(archivos.rutaComprobante(archivo), "comprobante." + archivo.split(".").pop(), (fallo) => {
            if (fallo && !res.headersSent) error(res, "El comprobante no está disponible.", 404);
        });
    }));
    router.patch("/gestion/pedidos/:numero/pagos/:pago", pedidoAdmin, proteger(async (req, res) => {
        const { aprobar } = req.body || {};
        const referencia = esDemo(req.params.numero) ? "DEMO-" + req.params.numero + "-" + req.params.pago : texto(req.body?.referencia).toUpperCase();
        const observacion = texto(req.body?.observacion);
        if (typeof aprobar !== "boolean" || (aprobar ? !referenciaValida.test(referencia) : !observacion) || observacion.length > 500) {
            return error(res, "Indica la referencia de Yape para aprobar o el motivo para rechazar.");
        }
        return respuesta(res, await repositorio.validarPago(req.params.numero, Number(req.params.pago),
            { aprobar, referencia: aprobar ? referencia : null, observacion: observacion || null }, req.usuario.id_usuario));
    }));
    router.patch("/gestion/pedidos/:numero/estado", pedidoAdmin, proteger(async (req, res) => {
        const { estado } = req.body || {};
        const motivo = texto(req.body?.motivo);
        const reembolso = esDemo(req.params.numero) ? "DEMO-DEV-" + req.params.numero : texto(req.body?.reembolso).toUpperCase();
        if (!["PREPARACION", "LISTO_RECOJO", "ENTREGADO", "CANCELADO"].includes(estado) ||
            (estado === "CANCELADO" && !motivo) || motivo.length > 300 || (reembolso && !referenciaValida.test(reembolso))) {
            return error(res, "Revisa el estado, el motivo y la referencia del reembolso.");
        }
        return respuesta(res, await repositorio.actualizarEstado(req.params.numero, estado, req.usuario.id_usuario, motivo || null, reembolso || null));
    }));
    router.get("/gestion/indicadores", proteger(async (req, res) => {
        const modo = req.query.modo || "real";
        if (!["demo", "real"].includes(modo)) return error(res, "Modo no válido.");
        return respuesta(res, await repositorio.indicadores(modo));
    }));
    router.get("/gestion/yape", proteger(async (_req, res) => {
        const ajustes = await archivos.leerAjustesYape();
        return respuesta(res, { habilitado: Boolean(await archivos.leerYape()),
            numero: ajustes?.numero || null, titular: ajustes?.titular || null });
    }));
    router.put("/gestion/yape", carga("qr", 1024 * 1024), proteger(async (req, res) => {
        const numero = texto(req.body?.numero);
        const titular = texto(req.body?.titular);
        const tipo = archivos.validarImagen(req.file);
        if (!/^9\d{8}$/.test(numero) || !tipo || !titular || titular.length > 100) return error(res, "Indica el titular, el número oficial y el QR válido (máximo 1 MB).");
        await archivos.guardarYape({ numero, titular, tipo: tipo[1], imagen: req.file.buffer.toString("base64") });
        return respuesta(res, { habilitado: true, numero, titular });
    }));
    router.delete("/gestion/yape", proteger(async (_req, res) => {
        await archivos.guardarYape(null);
        return respuesta(res, { habilitado: false, numero: null });
    }));
    router.get("/gestion/categorias", proteger(async (_req, res) => respuesta(res, await repositorio.categorias())));
    const categoria = proteger(async (req, res) => {
        const id = req.params.id ?? null;
        const nombre = texto(req.body?.nombre);
        const activa = req.body?.activa;
        const slug = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (!slug || nombre.length > 100 || typeof activa !== "boolean" || (id !== null && !entero(id, 2147483647))) {
            return error(res, "Indica un nombre de categoría y su estado.");
        }
        return respuesta(res, await repositorio.guardarCategoria(id === null ? null : Number(id), nombre, slug, activa), id === null ? 201 : 200);
    });
    router.post("/gestion/categorias", categoria);
    router.put("/gestion/categorias/:id", categoria);
    return router;
}

module.exports = { crearRutasPedidos };
