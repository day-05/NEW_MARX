const { test } = require("node:test");
const assert = require("node:assert/strict");
const { cabeceras } = require("../src/proxy");

test("descarta identidad y metadatos de transporte recibidos del cliente", () => {
    const entrada = {
        correlacion: "solicitud-de-prueba",
        headers: {
            "content-type": "application/json", "x-usuario-id": "101", "x-usuario-rol": "2",
            "x-trabajador-id": "99", "x-interno-token": "entrada", "x-real-ip": "metadato-externo",
            connection: "x-solo-salto", "x-solo-salto": "no reenviar"
        }
    };
    const salida = cabeceras(entrada);
    assert.equal(salida["content-type"], "application/json");
    assert.equal(salida["x-correlation-id"], entrada.correlacion);
    for (const nombre of ["x-usuario-id", "x-usuario-rol", "x-trabajador-id", "x-real-ip", "x-solo-salto", "connection"]) {
        assert.equal(salida[nombre], undefined);
    }
    assert.notEqual(salida["x-interno-token"], entrada.headers["x-interno-token"]);
});

test("reenvía únicamente el perfil resuelto por autenticación", () => {
    const previo = process.env.INTERNAL_TOKEN;
    process.env.INTERNAL_TOKEN = "valor-ficticio-para-prueba";
    try {
        const salida = cabeceras({
            correlacion: "solicitud-de-prueba",
            headers: { "x-usuario-rol": "2", "x-trabajador-id": "99" },
            contextoUsuario: { id_usuario: 10, id_rol: 1 }
        });
        assert.equal(salida["x-usuario-id"], "10");
        assert.equal(salida["x-usuario-rol"], "1");
        assert.equal(salida["x-trabajador-id"], undefined);
        assert.equal(salida["x-interno-token"], process.env.INTERNAL_TOKEN);
    } finally {
        if (previo === undefined) delete process.env.INTERNAL_TOKEN;
        else process.env.INTERNAL_TOKEN = previo;
    }
});
