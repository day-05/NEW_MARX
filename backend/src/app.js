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

const app = express();
const PORT = 3000;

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

// Carpeta pública para ver las imágenes guardadas
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// SERVIDOR
app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});