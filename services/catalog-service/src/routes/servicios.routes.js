const express = require("express");
const serviciosController = require("../controllers/servicios.controller");
const { requiereRol } = require("../middlewares/contexto");

const router = express.Router();
const admin = requiereRol(1);

router.get("/gestion", admin, serviciosController.obtenerServiciosGestion);
router.get("/", serviciosController.obtenerServicios);
router.post("/", admin, serviciosController.crearServicio);
router.put("/:id", admin, serviciosController.actualizarServicio);
router.delete("/:id", admin, serviciosController.desactivarServicio);

module.exports = router;
