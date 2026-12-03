const express = require("express");
const configuracionController = require("../controllers/configuracion.controller");
const router = express.Router();

router.get("/", configuracionController.obtenerConfiguracion);
router.put("/", configuracionController.actualizarConfiguracion);

module.exports = router;