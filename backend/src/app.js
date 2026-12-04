const express = require("express");
const cors = require("cors");
const path = require("path");
const clientesRoutes = require("./routes/clientes.routes");
const citasRoutes = require("./routes/citas.routes");
const pagosRoutes = require("./routes/pagos.routes");
const productosRoutes = require("./routes/productos.routes");
const configuracionRoutes = require("./routes/configuracion.routes");
const boletasRoutes = require("./routes/boletas.routes");
const { router: tiendaRoutes } = require("./routes/tienda.routes");
const { crearRutasPedidos } = require("./routes/tienda-pedidos.routes");
const { crearRepositorioTienda } = require("./repositories/tienda.repository");
const { verificarAutenticacion, verificarRol } = require("./middlewares/auth.middleware");
const liaRoutes = require("./routes/lia.routes");
const archivos = require("./config/archivos");

const app = express();
const PORT = process.env.PORT || 3000;

// MIDDLEWARES
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// RUTA PRINCIPAL
app.get("/", (req, res) => {
    res.json({
        ok: true,
        mensaje: "API del Salón de Belleza funcionando correctamente"
    });
});

// RUTAS DE LA API (los dominios extraídos viven en sus propios servicios)
if (process.env.CLIENTES_EXTERNAL !== "true") {
    app.use("/api/clientes", clientesRoutes);
    app.use("/api/portal-cliente", require("./routes/portal-cliente.routes"));
}
app.use("/api/portal-cliente/citas", require("./routes/portal-agenda.routes"));
app.use("/api/citas", citasRoutes);
app.use("/api/pagos", pagosRoutes);
app.use("/api/productos", productosRoutes); // consumo de stock ligado a citas, pendiente de extraer
app.use("/api/configuracion", configuracionRoutes);
app.use("/api/boletas", boletasRoutes);
app.use("/api/lia", liaRoutes);
app.use("/api/tienda", tiendaRoutes);
const pedidos = crearRepositorioTienda();
app.use("/api/tienda", crearRutasPedidos(pedidos));

// Carpeta pública para ver las imágenes guardadas
const verificarAdministrador = verificarRol(1);
app.use("/uploads", (req, res, next) => {
    let archivo;
    try {
        archivo = path.posix.normalize(decodeURIComponent(req.path).replace(/\\/g, "/"));
    } catch {
        return res.sendStatus(400);
    }
    res.set("X-Content-Type-Options", "nosniff");
    if (!/^\/vouchers(?:\/|$)/i.test(archivo)) return next();
    return verificarAutenticacion(req, res, () => verificarAdministrador(req, res, () => {
        res.set("Cache-Control", "private, no-store");
        return next();
    }));
}, express.static(archivos.uploads));

// Frontend público, sin cambiar la respuesta de diagnóstico de la raíz.
app.use(express.static(path.join(__dirname, "../../frontend/public"), { index: false }));

// SERVIDOR
if (require.main === module) {
    const liberarVencidos = () => pedidos.vencerPedidos().catch((error) => console.error("Tienda, vencimientos:", error.code || error.number || error.name));
    app.listen(PORT, process.env.HOST || "127.0.0.1", (error) => {
        if (error) {
            console.error("No se pudo iniciar Express:", error.code);
            process.exit(1);
        }
        console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
        liberarVencidos();
        setInterval(liberarVencidos, 60000).unref();
    });
}

module.exports = app;
