const express = require("express");
const clientesController =
    require("../controllers/clientes.controller");
const router = express.Router();
router.get(
    "/dni/:dni",
    clientesController.buscarClientePorDni
);
router.post(
    "/",
    clientesController.registrarCliente
);
module.exports = router;