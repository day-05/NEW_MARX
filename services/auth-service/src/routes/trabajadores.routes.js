const express = require("express");
const trabajadoresController = require("../controllers/trabajadores.controller");
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");

const router = express.Router();
const admin = [verificarAutenticacion, verificarRol(1)];

router.get("/", admin, trabajadoresController.obtenerTrabajadores);
router.get("/:id", admin, trabajadoresController.obtenerTrabajadorPorId);
router.post("/", admin, trabajadoresController.crearTrabajador);
router.put("/:id", admin, trabajadoresController.actualizarTrabajador);
router.put("/:id/conceder-acceso", admin, trabajadoresController.concederAcceso);
router.put("/:id/denegar-acceso", admin, trabajadoresController.denegarAcceso);

module.exports = router;
