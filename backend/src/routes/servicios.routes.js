const express = require("express");
const serviciosController =
    require("../controllers/servicios.controller");
const router = express.Router();
router.get(
    "/",
    serviciosController.obtenerServicios
);
router.post(
    "/",
    serviciosController.crearServicio
);
router.put(
    "/:id",
    serviciosController.actualizarServicio
);
router.delete(
    "/:id",
    serviciosController.desactivarServicio
);
module.exports = router;