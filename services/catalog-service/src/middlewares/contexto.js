function origenInterno(req, res, next) {
    const esperado = process.env.INTERNAL_TOKEN || "";
    if (!esperado) return res.status(503).json({ ok: false, mensaje: "Falta configurar la comunicación interna." });
    if (req.get("X-Interno-Token") === esperado) return next();
    return res.status(401).json({ ok: false, mensaje: "Origen no autorizado." });
}

// El gateway ya validó el token contra auth-service; aquí solo se aplica el rol.
function requiereRol(...rolesPermitidos) {
    return (req, res, next) => {
        const rol = Number(req.get("X-Usuario-Rol"));
        const id = Number(req.get("X-Usuario-Id"));
        if (!Number.isInteger(rol) || rol < 1 || !Number.isSafeInteger(id) || id < 1) {
            return res.status(401).json({ ok: false, mensaje: "Inicia sesión para continuar." });
        }
        if (!rolesPermitidos.includes(rol)) {
            return res.status(403).json({ ok: false, mensaje: "Tu rol no tiene permiso para esta operación." });
        }
        req.usuario = {
            id_usuario: id,
            id_rol: rol,
            id_trabajador: Number(req.get("X-Trabajador-Id")) || null
        };
        return next();
    };
}

module.exports = { origenInterno, requiereRol };
