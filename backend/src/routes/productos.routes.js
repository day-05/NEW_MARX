const express = require("express");
const productosController = require("../controllers/productos.controller");

const router = express.Router();

router.get("/", productosController.obtenerProductos);
router.get("/inventario",productosController.obtenerInventario);
router.get("/movimientos",productosController.obtenerMovimientosInventario);
router.post("/", productosController.crearProducto);
router.post("/consumo",productosController.registrarConsumoProducto);
router.get( "/consumo/cita/:idCita",productosController.obtenerConsumosPorCita);
router.post("/:id/stock", productosController.aumentarStock);
router.put("/:id", productosController.actualizarProducto);
router.delete("/:id", productosController.desactivarProducto);
router.get("/:id/movimientos",productosController.obtenerMovimientosProducto);

module.exports = router;