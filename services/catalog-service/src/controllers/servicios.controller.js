const repositorio = require("../repositories/servicios.repository");
const { validarServicio } = require("../utils/servicio-precio");

function responder(res, codigo, mensaje) {
    return res.status(codigo).json({ ok: false, mensaje });
}

async function listar(res, inactivos) {
    try {
        const datos = await repositorio.obtenerServicios(inactivos);
        return res.json({ ok: true, total: datos.length, datos });
    } catch {
        return responder(res, 503, "No se pudo consultar el catálogo.");
    }
}

const obtenerServicios = (_req, res) => listar(res, false);
const obtenerServiciosGestion = (_req, res) => listar(res, true);

async function guardar(req, res, id = null) {
    const validado = validarServicio(req.body);
    if (validado.error) return responder(res, 400, validado.error);
    try {
        const datos = await repositorio.guardarServicio(validado.datos, id);
        if (!datos) return responder(res, 404, "El servicio no existe.");
        return res.status(id === null ? 201 : 200).json({
            ok: true, mensaje: id === null ? "Servicio creado correctamente." : "Servicio actualizado correctamente.", datos
        });
    } catch (error) {
        if (error.status === 409) return responder(res, 409, error.message);
        return responder(res, 503, "No se pudo guardar el servicio.");
    }
}

function validarId(req, res, operacion) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) return responder(res, 400, "El ID del servicio no es válido.");
    return operacion(id);
}

const crearServicio = (req, res) => guardar(req, res);
const actualizarServicio = (req, res) => validarId(req, res, (id) => guardar(req, res, id));
const desactivarServicio = (req, res) => validarId(req, res, async (id) => {
    try {
        const datos = await repositorio.desactivarServicio(id);
        if (!datos) return responder(res, 404, "El servicio no existe.");
        return res.json({ ok: true, mensaje: "Servicio desactivado correctamente.", datos });
    } catch {
        return responder(res, 503, "No se pudo desactivar el servicio.");
    }
});

module.exports = { obtenerServicios, obtenerServiciosGestion, crearServicio, actualizarServicio, desactivarServicio };
