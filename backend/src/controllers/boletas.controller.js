const boletasRepository =
    require("../repositories/boletas.repository");
//OBTENER BOLETAS
async function obtenerBoletas(req, res) {
    try {
        const boletas =
            await boletasRepository.obtenerBoletas(req.usuario.id_rol === 2 ? req.usuario.id_trabajador : null);
        res.json({
            ok: true,
            datos: boletas
        });
    } catch (error) {
        console.error(
            "Error al obtener boletas:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener boletas"
        });
    }
}
/*OBTENER BOLETA POR ID*/
async function obtenerBoletaPorId(req, res) {
    try {
        const idBoleta =
            Number(req.params.id);
        if (!Number.isInteger(idBoleta)) {
            return res.status(400).json({
                ok: false,
                mensaje: "ID de boleta inválido"
            });
        }
        const boleta =
            await boletasRepository
                .obtenerBoletaPorId(idBoleta);
        if (!boleta) {
            return res.status(404).json({
                ok: false,
                mensaje: "Boleta no encontrada"
            });
        }
        const detalle =
            await boletasRepository
                .obtenerDetalleBoleta(idBoleta);
        res.json({
            ok: true,
            datos: {
                boleta,
                detalle
            }
        });
    } catch (error) {
        console.error(
            "Error al obtener boleta:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener boleta"
        });
    }
}
/*OBTENER BOLETA POR CITA*/
async function obtenerBoletaPorCita(req, res) {
    try {
        const idCita =
            Number(req.params.idCita);
        if (!Number.isInteger(idCita)) {
            return res.status(400).json({
                ok: false,
                mensaje: "ID de cita inválido"
            });
        }
        const boleta =
            await boletasRepository
                .obtenerBoletaPorCita(idCita);
        res.json({
            ok: true,
            datos: boleta
        });
    } catch (error) {
        console.error(
            "Error al buscar boleta:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje: "Error al buscar boleta"
        });
    }
}
/*CREAR BOLETA*/
async function crearBoleta(req, res) {
    try {
        const idCita =
            Number(req.body.id_cita);
        if (!Number.isInteger(idCita)) {
            return res.status(400).json({
                ok: false,
                mensaje: "Debe indicar una cita válida"
            });
        }
        const resultado =
            await boletasRepository
                .crearBoleta(idCita);
        res.status(201).json({
            ok: true,
            mensaje: "Boleta creada correctamente",
            datos: resultado
        });
    } catch (error) {
        console.error(
            "Error al crear boleta:",
            error
        );
        if (error.message === "CITA_NO_ENCONTRADA") {
            return res.status(404).json({
                ok: false,
                mensaje: "La cita no existe"
            });
        }
        // 🟢 VALIDACIÓN AGREGADA
        if (error.message === "CITA_NO_ATENDIDA") {
            return res.status(400).json({
                ok: false,
                mensaje: "La cita debe estar ATENDIDA para generar la boleta."
            });
        }
        if (error.message === "BOLETA_YA_EXISTE") {
            return res.status(409).json({
                ok: false,
                mensaje:
                    "Esta cita ya tiene una boleta"
            });
        }
        res.status(500).json({
            ok: false,
            mensaje: "Error al crear boleta"
        });
    }
}
module.exports = {
    obtenerBoletas,
    obtenerBoletaPorId,
    obtenerBoletaPorCita,
    crearBoleta
};