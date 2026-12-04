const express = require("express");
const citas = require("../controllers/citas.controller");
const { historial } = require("../repositories/auditoria-citas.repository");
const { verificarAutenticacion, verificarRol, verificarCita } = require("../middlewares/auth.middleware");
const router = express.Router();
const equipo = [verificarAutenticacion, verificarRol(1, 2)];

router.post("/", citas.crearCita);
router.post("/verificar-disponibilidad", citas.verificarDisponibilidad);
router.post("/calcular-duracion", citas.calcularDuracionServicios);
router.post("/calcular-hora-fin", citas.calcularHoraFin);
router.post("/verificar-reserva", citas.verificarReservaCompleta);
router.get("/", equipo, citas.obtenerCitas);
router.get("/:id/auditoria", verificarAutenticacion, verificarRol(1), async (req, res) => {
    res.set("Cache-Control", "no-store");
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) return res.status(400).json({ ok: false });
    return res.json({ ok: true, datos: await historial(id) });
});
router.get("/:id/detalle", equipo, verificarCita((req) => req.params.id), citas.obtenerDetalleCita);
router.post("/:id/servicios", equipo, verificarCita((req) => req.params.id, { estados: ["CONFIRMADA"] }), citas.agregarServicioACita);
router.patch("/:id/estado", equipo, verificarCita((req) => req.params.id, { estados: ["CONFIRMADA"] }), citas.actualizarEstadoCita);
router.patch("/:id/asignacion", verificarAutenticacion, verificarRol(1), citas.asignarTrabajador);
router.patch("/:id/agenda", verificarAutenticacion, verificarRol(1), citas.modificarAgenda);

module.exports = router;
