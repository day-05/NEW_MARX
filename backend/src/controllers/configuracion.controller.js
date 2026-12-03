const configuracionRepository = require("../repositories/configuracion.repository");

const obtenerConfiguracion = async (req, res) => {
    try {
        const config = await configuracionRepository.obtenerConfiguracion();

        if (!config) {
            return res.status(404).json({ ok: false, mensaje: "No hay configuración registrada" });
        }

        res.json(config);
    } catch (error) {
        console.error("Error al obtener la configuración:", error);
        res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

const actualizarConfiguracion = async (req, res) => {
    try {
        await configuracionRepository.actualizarConfiguracion(req.body);
        res.json({ ok: true, mensaje: "Configuración actualizada correctamente" });
    } catch (error) {
        console.error("Error al actualizar la configuración:", error);
        res.status(500).json({ ok: false, mensaje: "Error al guardar los cambios" });
    }
};

// AMBAS FUNCIONES TIENEN QUE ESTAR AQUÍ EXPORTADAS
module.exports = {
    obtenerConfiguracion,
    actualizarConfiguracion
};