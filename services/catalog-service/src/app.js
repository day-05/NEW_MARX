const express = require("express");
const { sql, poolPromise } = require("./config/database");
const { solicitud, registrar } = require("./utils/logger");
const { origenInterno } = require("./middlewares/contexto");
const serviciosRoutes = require("./routes/servicios.routes");
const productosRoutes = require("./routes/productos.routes");
const { router: tiendaRoutes } = require("./routes/tienda.routes");

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(solicitud);

app.get("/health", async (_req, res) => {
    try {
        const pool = await poolPromise;
        await pool.request().query("SELECT 1");
        return res.json({ ok: true, servicio: "catalog-service" });
    } catch {
        return res.status(503).json({ ok: false, servicio: "catalog-service" });
    }
});

app.use("/api", origenInterno);
app.use("/api/servicios", serviciosRoutes);
app.use("/api/productos", productosRoutes);
app.use("/api/tienda", tiendaRoutes);

app.use((_req, res) => res.status(404).json({ ok: false, mensaje: "Recurso no encontrado." }));
app.use((error, _req, res, _next) => {
    registrar("error", "Error no controlado", { tipo: error.name, codigo: error.code });
    return res.status(500).json({ ok: false, mensaje: "Error interno del servicio de catálogo." });
});

const PORT = Number(process.env.PORT) || 3002;

if (require.main === module) {
    const servidor = app.listen(PORT, process.env.HOST || "0.0.0.0", () => {
        registrar("info", "Servicio de catálogo escuchando", { puerto: PORT });
    });
    const cerrar = () => servidor.close(() => sql.close().finally(() => process.exit(0)));
    process.on("SIGTERM", cerrar);
    process.on("SIGINT", cerrar);
}

module.exports = app;
