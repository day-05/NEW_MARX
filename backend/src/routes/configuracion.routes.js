const express = require("express");
const configuracionController = require("../controllers/configuracion.controller");
const router = express.Router();

router.get("/", configuracionController.obtenerConfiguracion);
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");
router.put("/", verificarAutenticacion, verificarRol(1), configuracionController.actualizarConfiguracion);

module.exports = router;