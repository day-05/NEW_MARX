const express = require("express");
const serviciosController =
    require("../controllers/servicios.controller");
const router = express.Router();
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");
const admin = [verificarAutenticacion, verificarRol(1)];
router.get("/gestion", admin, serviciosController.obtenerServiciosGestion);
router.get(
    "/",
    serviciosController.obtenerServicios
);
router.post(
    "/",
    admin, serviciosController.crearServicio
);
router.put(
    "/:id",
    admin, serviciosController.actualizarServicio
);
router.delete(
    "/:id",
    admin, serviciosController.desactivarServicio
);
module.exports = router;
