const usuarios = require("../repositories/usuarios.repository");
const { sql, poolPromise } = require("../config/database");
const { verificarToken } = require("../utils/auth");

async function verificarAutenticacion(req, res, next) {
    // El gateway ya validó la sesión contra auth-service; no se vuelve a leer su tabla.
    const interno = process.env.INTERNAL_TOKEN || "";
    const id = Number(req.get("X-Usuario-Id"));
    const rol = Number(req.get("X-Usuario-Rol"));
    if (interno && req.get("X-Interno-Token") === interno &&
        Number.isInteger(id) && id > 0 && [1, 2].includes(rol)) {
        req.usuario = {
            id_usuario: id,
            id_rol: rol,
            id_trabajador: Number(req.get("X-Trabajador-Id")) || null
        };
        return next();
    }
    if (process.env.GATEWAY_SESSION_ONLY === "true") {
        return res.status(401).json({ ok: false, mensaje: "Inicia sesión para continuar." });
    }

    const encabezado = req.get("Authorization") || "";
    const coincidencia = /^Bearer (\S+)$/i.exec(encabezado);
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
            return res.status(403).json({ ok: false, mensaje: "Tu cuenta no tiene acceso a esta función." });
        }
        req.usuario = {
            id_usuario: cuenta.id_usuario, id_rol: cuenta.id_rol, rol: cuenta.rol,
            id_trabajador: cuenta.id_trabajador, email: cuenta.email,
            nombres: cuenta.nombres, apellidos: cuenta.apellidos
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

function verificarCita(obtenerId, { boleta = false, estados } = {}) {
    return async (req, res, next) => {
        if (req.usuario.id_rol === 1) return next();
        const id = Number(obtenerId(req));
        if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
            return res.status(400).json({ ok: false, mensaje: "El identificador no es válido." });
        }

        let recordset;
        try {
            const pool = await poolPromise;
            ({ recordset } = await pool.request()
                .input("id", sql.Int, id)
                .input("trabajador", sql.Int, req.usuario.id_trabajador)
                .query(boleta
                    ? `SELECT c.estado FROM citas c INNER JOIN boletas b ON c.id_cita = b.id_cita
                       WHERE b.id_boleta = @id AND c.id_trabajador = @trabajador`
                    : `SELECT estado FROM citas WHERE id_cita = @id AND id_trabajador = @trabajador`));
        } catch {
            return res.status(503).json({ ok: false, mensaje: "No pudimos verificar la asignación de la cita." });
        }
        if (!recordset.length) {
            return res.status(403).json({ ok: false, mensaje: "Esta cita no está asignada a tu cuenta." });
        }
        if (estados && !estados.includes(recordset[0].estado)) {
            return res.status(409).json({ ok: false, mensaje: "El estado actual de la cita no permite esta operación." });
        }
        return next();
    };
}

module.exports = { verificarAutenticacion, verificarRol, verificarCita };
