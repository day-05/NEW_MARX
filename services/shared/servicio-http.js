const express = require("express");
const { timingSafeEqual } = require("node:crypto");
const { poolPromise } = require("../config/database");

function servir({ nombre, puerto, montajes, comprobar }) {
    const app = express();
    app.disable("x-powered-by");
    const esperado = Buffer.from(process.env.INTERNAL_TOKEN || "");
    app.get("/health", async (_req, res) => {
        try {
            const pool = await poolPromise;
            await comprobar(pool);
            res.json({ ok: true, servicio: nombre });
        } catch {
            res.status(503).json({ ok: false, servicio: nombre });
        }
    });
    app.use((req, res, next) => {
        const enviado = Buffer.from(req.get("X-Interno-Token") || "");
        if (!esperado.length || enviado.length !== esperado.length || !timingSafeEqual(enviado, esperado)) {
            return res.status(403).json({ ok: false, mensaje: "Acceso interno requerido." });
        }
        res.set("X-Yulisa-Servicio", nombre);
        return next();
    });
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    for (const [ruta, router] of montajes) app.use(ruta, router);
    app.use((_req, res) => res.status(404).json({ ok: false, mensaje: "Ruta no encontrada." }));
    app.use((error, _req, res, next) => {
        if (res.headersSent) return next(error);
        if ([400, 413].includes(error.status)) return res.status(error.status).json({ ok: false, mensaje: "Solicitud no válida." });
        console.error(nombre, error.code || error.name);
        return res.status(500).json({ ok: false, mensaje: "No se pudo completar la solicitud." });
    });
    const servidor = app.listen(Number(process.env.PORT) || puerto, process.env.HOST || "0.0.0.0");
    process.once("SIGTERM", () => servidor.close(() => process.exit(0)));
    process.once("SIGINT", () => servidor.close(() => process.exit(0)));
    return app;
}

module.exports = { servir };
