const { verificarToken } = require("../utils/auth");

// ======================================================
// VERIFICAR AUTENTICACIÓN
// ======================================================

function verificarAutenticacion(req, res, next) {

    try {

        const encabezado = req.headers.authorization;

        // ------------------------------------------------
        // COMPROBAR QUE EXISTE EL HEADER
        // ------------------------------------------------
        if (!encabezado) {
            return res.status(401).json({
                ok: false,
                mensaje: "No se proporcionó un token de acceso"
            });
        }

        // ------------------------------------------------
        // COMPROBAR FORMATO:
        // Bearer TOKEN
        // ------------------------------------------------
        const partes = encabezado.split(" ");

        if (partes.length !== 2 || partes[0] !== "Bearer") {
            return res.status(401).json({
                ok: false,
                mensaje: "Formato de token inválido"
            });
        }

        const token = partes[1];

        // ------------------------------------------------
        // VERIFICAR TOKEN
        // ------------------------------------------------
        const datosUsuario = verificarToken(token);

        // ------------------------------------------------
        // GUARDAR USUARIO EN LA PETICIÓN
        // ------------------------------------------------
        req.usuario = datosUsuario;

        // ------------------------------------------------
        // CONTINUAR
        // ------------------------------------------------
        next();

    } catch (error) {

        console.error("Error verificando token:", error);

        return res.status(401).json({
            ok: false,
            mensaje: "Token inválido o expirado"
        });
    }
}


// ======================================================
// VERIFICAR ROL
// ======================================================

function verificarRol(...rolesPermitidos) {

    return (req, res, next) => {

        if (!req.usuario) {
            return res.status(401).json({
                ok: false,
                mensaje: "Usuario no autenticado"
            });
        }

        if (!rolesPermitidos.includes(req.usuario.id_rol)) {
            return res.status(403).json({
                ok: false,
                mensaje: "No tienes permisos para realizar esta acción"
            });
        }

        next();
    };
}


module.exports = {
    verificarAutenticacion,
    verificarRol
};