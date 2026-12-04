const assert = require("node:assert/strict");
const { test } = require("node:test");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "prueba-unitaria-sin-datos";
const { comprobarReserva, crearToken, firmarReserva, verificarToken } = require("../src/utils/auth");

const encabezado = (valor) => ({ get: (nombre) => nombre === "X-Reserva-Token" ? valor : undefined });

test("expira la sesión del equipo", () => {
    const token = jwt.sign({ id_usuario: 1, id_rol: 1 }, process.env.JWT_SECRET, { expiresIn: -1 });
    assert.throws(() => verificarToken(token), { name: "TokenExpiredError" });
});

test("la autorización de reserva solo funciona para su operación y recurso", () => {
    const token = encabezado(firmarReserva("crear-cita", 10));
    assert.equal(comprobarReserva(token, "crear-cita", 10), true);
    assert.equal(comprobarReserva(token, "crear-cita", 11), false);
    assert.equal(comprobarReserva(token, "adelanto-cita", 10), false);
});

test("los tokens de equipo y reserva pertenecen a flujos distintos", () => {
    const tokenEquipo = encabezado(crearToken({ id_usuario: 1, id_rol: 1 }));
    assert.equal(comprobarReserva(tokenEquipo, "crear-cita", 1), false);
    assert.throws(() => verificarToken(firmarReserva("crear-cita", 1)), { name: "JsonWebTokenError" });
});
