const assert = require("node:assert/strict");
const { test } = require("node:test");
const jwt = require("jsonwebtoken");

// Requiere el stack de compose con la base de demostración cargada.
const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const secreto = process.env.JWT_SECRET;
if (!secreto) throw new Error("Define JWT_SECRET para firmar las sesiones de prueba.");

const token = (id, rol) => jwt.sign({ id_usuario: id, id_rol: rol, rol: rol === 1 ? "Administrador" : "Trabajador" }, secreto, { expiresIn: "10m" });
const admin = token(1, 1);
const trabajadora = token(2, 2);

async function pedir(ruta, opciones = {}) {
    const respuesta = await fetch(base + ruta, { ...opciones, signal: AbortSignal.timeout(20000) });
    const tipo = respuesta.headers.get("content-type") || "";
    return { estado: respuesta.status, cabeceras: respuesta.headers, cuerpo: tipo.includes("json") ? await respuesta.json() : await respuesta.text() };
}

test("el gateway publica el frontend y el catálogo", async () => {
    assert.equal((await pedir("/index.html")).estado, 200);
    const catalogo = await pedir("/api/servicios");
    assert.equal(catalogo.estado, 200);
    assert.ok(Array.isArray(catalogo.cuerpo.datos) && catalogo.cuerpo.datos.length > 0);
    assert.ok(catalogo.cabeceras.get("x-correlation-id"));
});

test("las rutas administrativas exigen sesión y rol", async () => {
    assert.equal((await pedir("/api/productos/gestion")).estado, 401);
    assert.equal((await pedir("/api/productos/gestion", { headers: { Authorization: "Bearer " + admin } })).estado, 200);
    assert.equal((await pedir("/api/productos/gestion", { headers: { Authorization: "Bearer " + trabajadora } })).estado, 403);
    assert.equal((await pedir("/api/trabajadores", { headers: { Authorization: "Bearer " + admin } })).estado, 200);
    assert.equal((await pedir("/api/trabajadores", { headers: { Authorization: "Bearer " + trabajadora } })).estado, 403);
});

test("auth-service resuelve el perfil y el gateway lo reutiliza en el backend legacy", async () => {
    const perfil = await pedir("/api/usuarios/perfil", { headers: { Authorization: "Bearer " + admin } });
    assert.equal(perfil.estado, 200);
    assert.equal(perfil.cuerpo.usuario.id_usuario, 1);
    assert.equal((await pedir("/api/citas", { headers: { Authorization: "Bearer " + admin } })).estado, 200);
    assert.equal((await pedir("/api/usuarios/perfil", { headers: { Authorization: "Bearer token-invalido" } })).estado, 401);
});

test("LÍA conversa a través del gateway y del catálogo extraído", async () => {
    const sesion = "11111111-1111-4111-8111-111111111111";
    const chat = await pedir("/api/lia/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensaje: "Hola, ¿tienen manicure?", sesion })
    });
    assert.equal(chat.estado, 200);
    assert.ok(typeof chat.cuerpo.respuesta === "string" && chat.cuerpo.respuesta.length > 20);
});
