const express = require("express");
const cors = require("cors");
const path = require("path");
const serviciosRoutes = require("./routes/servicios.routes");
const clientesRoutes = require("./routes/clientes.routes");
const citasRoutes = require("./routes/citas.routes");
const pagosRoutes = require("./routes/pagos.routes");
const productosRoutes = require("./routes/productos.routes");
const configuracionRoutes = require("./routes/configuracion.routes"); // <-- 1. LÍNEA AUMENTADA
const usuariosRoutes = require("./routes/usuarios.routes");
const trabajadoresRoutes = require("./routes/trabajadores.routes");
const boletasRoutes = require("./routes/boletas.routes");
const { router: tiendaRoutes } = require("./routes/tienda.routes");
const { crearRutasPedidos } = require("./routes/tienda-pedidos.routes");
const { crearRepositorioTienda } = require("./repositories/tienda.repository");
const { verificarAutenticacion, verificarRol } = require("./middlewares/auth.middleware");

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

// RUTAS DE LA API
app.use("/api/servicios", serviciosRoutes);
app.use("/api/clientes", clientesRoutes);
app.use("/api/citas", citasRoutes);
app.use("/api/pagos", pagosRoutes);
app.use("/api/productos", productosRoutes);
app.use("/api/configuracion", configuracionRoutes); // <-- 2. LÍNEA AUMENTADA
app.use("/api/usuarios", usuariosRoutes);
app.use("/api/trabajadores", trabajadoresRoutes);
app.use("/api/boletas", boletasRoutes);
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
}, express.static(path.join(__dirname, "../uploads")));

// SERVIDOR
if (require.main === module) {
    const liberarVencidos = () => pedidos.vencerPedidos().catch((error) => console.error("Tienda, vencimientos:", error.code || error.number || error.name));
    app.listen(PORT, () => {
        console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
        liberarVencidos();
    });
    setInterval(liberarVencidos, 60000).unref();
}

module.exports = app;
