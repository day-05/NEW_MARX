const usuarios = require("../repositories/usuarios.repository");
const { verificarToken } = require("../utils/auth");

async function verificarAutenticacion(req, res, next) {
    const coincidencia = /^Bearer (\S+)$/i.exec(req.get("Authorization") || "");
    if (!coincidencia) {
        return res.status(401).json({ ok: false, mensaje: "Inicia sesión para continuar." });
    }

    let datos;
    try {
        datos = verificarToken(coincidencia[1]);
    } catch {
        return res.status(401).json({ ok: false, mensaje: "La sesión venció o es inválida." });
    }

    try {
        const cuenta = await usuarios.obtenerUsuarioPorId(datos.id_usuario);
        if (!cuenta?.estado || cuenta.id_rol !== datos.id_rol ||
            (cuenta.id_rol === 2 && (!cuenta.id_trabajador || !cuenta.estado_trabajador))) {
            return res.status(403).json({ ok: false, mensaje: "Tu cuenta no tiene acceso al sistema." });
        }
        req.usuario = {
            id_usuario: cuenta.id_usuario,
            id_rol: cuenta.id_rol,
            rol: cuenta.rol,
            id_trabajador: cuenta.id_trabajador,
            email: cuenta.email,
            nombres: cuenta.nombres,
            apellidos: cuenta.apellidos
        };
    } catch {
        return res.status(503).json({ ok: false, mensaje: "No pudimos comprobar tu sesión." });
    }
    return next();
}

function verificarRol(...rolesPermitidos) {
    return (req, res, next) => {
        if (!req.usuario) {
            return res.status(401).json({ ok: false, mensaje: "Inicia sesión para continuar." });
        }
        if (!rolesPermitidos.includes(req.usuario.id_rol)) {
            return res.status(403).json({ ok: false, mensaje: "Tu rol no tiene permiso para esta operación." });
        }
        return next();
    };
}

module.exports = { verificarAutenticacion, verificarRol };
