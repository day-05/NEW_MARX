const jwt = require("jsonwebtoken");
const { createHmac, randomBytes } = require("node:crypto");

// ======================================================
// CLAVE SECRETA
// ======================================================

const JWT_SECRET = process.env.JWT_SECRET || randomBytes(32);
const JWT_RESERVA = createHmac("sha256", JWT_SECRET).update("yulisa-reserva").digest();

function firmarReserva(tipo, id) {
    return jwt.sign({}, JWT_RESERVA, { audience: tipo, subject: String(id), expiresIn: "30m", algorithm: "HS256" });
}

function comprobarReserva(req, tipo, id) {
    try {
        jwt.verify(req.get("X-Reserva-Token") || "", JWT_RESERVA, {
            algorithms: ["HS256"], audience: tipo, subject: String(id)
        });
        return true;
    } catch {
        return false;
    }
}

function firmarPortalCliente(id) {
    return jwt.sign({}, JWT_RESERVA, { audience: "portal-citas", subject: String(id), expiresIn: "15m", algorithm: "HS256" });
}

function clienteDePortal(req) {
    try {
        const datos = jwt.verify(req.get("X-Cliente-Token") || "", JWT_RESERVA, { audience: "portal-citas", algorithms: ["HS256"], maxAge: "15m" });
        const id = Number(datos.sub);
        return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
    } catch {
        return null;
    }
}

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
            expiresIn: "30m", algorithm: "HS256"
        }
    );
}


// ======================================================
// VERIFICAR TOKEN
// ======================================================

function verificarToken(token) {

    return jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"], maxAge: "30m" });
}


module.exports = {
    crearToken,
    verificarToken,
    firmarPortalCliente,
    clienteDePortal,
    firmarReserva,
    comprobarReserva
};
