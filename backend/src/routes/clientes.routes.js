const express = require("express");
const clientesController =
    require("../controllers/clientes.controller");
const router = express.Router();
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");
router.get(
    "/dni/:dni",
    verificarAutenticacion, verificarRol(1),
    clientesController.buscarClientePorDni
);
router.post(
    "/",
    clientesController.registrarCliente
);
module.exports = router;
