const usuariosRepository = require("../repositories/usuarios.repository");
const { compararPassword } = require("../utils/password");
const { crearToken } = require("../utils/auth");

// ======================================================
// OBTENER TODOS LOS USUARIOS
// ======================================================
async function obtenerUsuarios(req, res) {
    try {
        const usuarios = await usuariosRepository.obtenerUsuarios();

        res.json({
            ok: true,
            datos: usuarios
        });

    } catch (error) {
        console.error("Error al obtener usuarios:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener los usuarios"
        });
    }
}


// ======================================================
// OBTENER USUARIO POR ID
// ======================================================
async function obtenerUsuarioPorId(req, res) {
    try {
        const idUsuario = Number(req.params.id);

        if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: "ID de usuario inválido"
            });
        }

        const usuario =
            await usuariosRepository.obtenerUsuarioPorId(idUsuario);

        if (!usuario) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario no encontrado"
            });
        }

        res.json({
            ok: true,
            datos: usuario
        });

    } catch (error) {
        console.error("Error al obtener usuario:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener el usuario"
        });
    }
}


// ======================================================
// BUSCAR USUARIO POR EMAIL
// ======================================================
async function obtenerUsuarioPorEmail(req, res) {
    try {
        const email = String(req.params.email || "").trim();

        if (!email) {
            return res.status(400).json({
                ok: false,
                mensaje: "El email es obligatorio"
            });
        }

        const usuario =
            await usuariosRepository.obtenerUsuarioPorEmail(email);

        if (!usuario) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario no encontrado"
            });
        }

        delete usuario.password_hash;
        delete usuario.google_id;

        res.json({
            ok: true,
            datos: usuario
        });

    } catch (error) {
        console.error("Error al buscar usuario:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al buscar el usuario"
        });
    }
}


// ======================================================
// LOGIN
// ======================================================
async function login(req, res) {
    try {

        const email = String(req.body.email || "")
            .trim()
            .toLowerCase();

        const password = String(req.body.password || "");

        // ----------------------------------------------
        // VALIDAR DATOS
        // ----------------------------------------------
        if (!email || !password) {
            return res.status(400).json({
                ok: false,
                mensaje: "El email y la contraseña son obligatorios"
            });
        }

        // ----------------------------------------------
        // BUSCAR USUARIO
        // ----------------------------------------------
        const usuario =
            await usuariosRepository.obtenerUsuarioPorEmail(email);

        if (!usuario) {
            return res.status(401).json({
                ok: false,
                mensaje: "Credenciales incorrectas"
            });
        }

        // ----------------------------------------------
        // VERIFICAR CUENTA ACTIVA
        // ----------------------------------------------
        if (!usuario.estado) {
            return res.status(403).json({
                ok: false,
                mensaje: "La cuenta está desactivada"
            });
        }

        // ----------------------------------------------
        // SOLO ADMINISTRADOR Y TRABAJADOR
        // ----------------------------------------------
        if (usuario.id_rol !== 1 && usuario.id_rol !== 2) {
            return res.status(403).json({
                ok: false,
                mensaje: "Este usuario no tiene acceso al sistema"
            });
        }

        // ----------------------------------------------
        // VERIFICAR PASSWORD
        // ----------------------------------------------
        const passwordCorrecta = await compararPassword(
            password,
            usuario.password_hash
        );

        if (!passwordCorrecta) {
            return res.status(401).json({
                ok: false,
                mensaje: "Credenciales incorrectas"
            });
        }

        // ----------------------------------------------
        // CREAR TOKEN
        // ----------------------------------------------
        const token = crearToken(usuario);


        // ----------------------------------------------
        // PREPARAR RESPUESTA
        // ----------------------------------------------
        delete usuario.password_hash;
        delete usuario.google_id;

        res.json({
            ok: true,
            mensaje: "Inicio de sesión correcto",
            token: token,
            usuario: usuario
        });

    } catch (error) {

        console.error("Error en login:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error interno al iniciar sesión"
        });
    }
}


module.exports = {
    obtenerUsuarios,
    obtenerUsuarioPorId,
    obtenerUsuarioPorEmail,
    login
};