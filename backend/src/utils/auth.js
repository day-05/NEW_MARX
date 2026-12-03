const jwt = require("jsonwebtoken");
const { randomBytes } = require("node:crypto");

// ======================================================
// CLAVE SECRETA
// ======================================================

const JWT_SECRET = process.env.JWT_SECRET || randomBytes(32);

// ======================================================
// CREAR TOKEN
// ======================================================

function crearToken(usuario) {

    return jwt.sign(
        {
            id_usuario: usuario.id_usuario,
            id_rol: usuario.id_rol,
            rol: usuario.rol
        },
        JWT_SECRET,
        {
            expiresIn: "8h"
        }
    );
}


// ======================================================
// VERIFICAR TOKEN
// ======================================================

function verificarToken(token) {

    return jwt.verify(token, JWT_SECRET);
}


module.exports = {
    crearToken,
    verificarToken
};
