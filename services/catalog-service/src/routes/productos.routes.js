const express = require("express");
const productos = require("../controllers/productos.controller");
const { catalogo } = require("./tienda.routes");
const { conFotoProducto } = require("../middlewares/fotoProducto");
const { requiereRol } = require("../middlewares/contexto");

const router = express.Router();
const admin = requiereRol(1);
const equipo = requiereRol(1, 2);

router.get("/", catalogo);
router.get("/gestion", admin, productos.obtenerProductos);
router.get("/atencion", equipo, productos.obtenerProductosAtencion);
router.get("/inventario", admin, productos.obtenerInventario);
router.get("/movimientos", admin, productos.obtenerMovimientosInventario);
router.post("/", admin, conFotoProducto(productos.crearProducto));
router.post("/:id/stock", admin, productos.aumentarStock);
router.put("/:id", admin, conFotoProducto(productos.actualizarProducto));
router.patch("/:id/reactivar", admin, productos.reactivarProducto);
router.delete("/:id", admin, productos.desactivarProducto);
router.get("/:id/movimientos", admin, productos.obtenerMovimientosProducto);

module.exports = router;
