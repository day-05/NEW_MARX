const express = require("express");
const productos = require("../repositories/productos.repository");
const { fotoPublica, lineasValidas } = require("../utils/catalogo");

const router = express.Router();
const unidadesDemo = 20;

async function catalogo(req, res) {
    const id = req.params.id === undefined ? null : Number(req.params.id);
    if (id !== null && (!Number.isSafeInteger(id) || id < 1 || id > 2147483647)) {
        return res.status(400).json({ ok: false, mensaje: "El identificador del producto no es válido." });
    }
    if (req.query.q !== undefined && (typeof req.query.q !== "string" || req.query.q.length > 100)) {
        return res.status(400).json({ ok: false, mensaje: "La búsqueda admite hasta 100 caracteres." });
    }
    try {
        const { categorias, productos: registros } = await productos.obtenerCatalogoTienda(id, req.query.q?.trim());
        const datos = registros.map((p) => ({ ...p, imagen_url: fotoPublica(p.imagen_url) }));
        if (id !== null && !datos.length) return res.status(404).json({ ok: false, mensaje: "Producto no disponible." });
        if (id !== null) return res.json({ ok: true, datos: datos[0] });
        return res.json({ ok: true, datos, total: datos.length, categorias });
    } catch {
        return res.status(503).json({ ok: false, mensaje: "No pudimos consultar el catálogo. Inténtalo de nuevo." });
    }
}

router.get("/productos", catalogo);
router.get("/productos/:id", catalogo);

router.get("/recomendaciones", async (req, res) => {
    const { presupuesto, q = "" } = req.query;
    if (typeof presupuesto !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(presupuesto) ||
        Number(presupuesto) <= 0 || typeof q !== "string" || q.length > 100) {
        return res.status(400).json({ ok: false, mensaje: "Indica un presupuesto positivo en soles." });
    }
    try {
        const { productos: registros } = await productos.obtenerCatalogoTienda(null, q.trim());
        const datos = registros.filter((p) => p.disponible && Math.round(p.precio * 100) <= Math.round(Number(presupuesto) * 100))
            .sort((a, b) => a.precio - b.precio || a.id_producto - b.id_producto).slice(0, 8)
            .map((p) => ({ ...p, imagen_url: fotoPublica(p.imagen_url) }));
        return res.json({ ok: true, moneda: "PEN", datos });
    } catch {
        return res.status(503).json({ ok: false, mensaje: "No pudimos consultar alternativas." });
    }
});

router.post("/cotizacion", async (req, res) => {
    const lineas = req.body?.productos;
    if (!lineasValidas(lineas)) {
        return res.status(400).json({ ok: false, mensaje: "La bolsa debe incluir hasta 30 productos distintos, con 1 a 99 unidades por producto." });
    }
    res.set("Cache-Control", "no-store");
    try {
        const datos = (await productos.cotizarTienda(lineas, req.body.modo === "demo" ? unidadesDemo : null))
            .map((p) => ({ ...p, imagen_url: fotoPublica(p.imagen_url) }));
        const total = datos.reduce((suma, p) => suma + (p.disponible ? Math.round(p.precio * 100) * p.cantidad : 0), 0);
        return res.json({ ok: true, datos, disponible: datos.every((p) => p.disponible), total: total / 100, moneda: "PEN" });
    } catch {
        return res.status(503).json({ ok: false, mensaje: "No pudimos verificar la disponibilidad. Inténtalo de nuevo." });
    }
});

module.exports = { router, catalogo, lineasValidas };
