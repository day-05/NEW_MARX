const assert = require("node:assert/strict");
const { test } = require("node:test");
const { elegirRegla } = require("../src/rutas");

const destino = (ruta) => elegirRegla(ruta)?.servicio;

test("cada dominio tiene un único destino", () => {
    assert.equal(destino("/api/usuarios/login"), "auth");
    assert.equal(destino("/api/trabajadores/3"), "auth");
    assert.equal(destino("/api/servicios"), "catalog");
    assert.equal(destino("/api/productos/gestion"), "catalog");
    assert.equal(destino("/api/tienda/productos/7"), "catalog");
    assert.equal(destino("/api/tienda/cotizacion"), "catalog");
    assert.equal(destino("/api/citas"), "agenda");
    assert.equal(destino("/api/portal-cliente/citas"), "agenda");
    assert.equal(destino("/api/clientes"), "clientes");
    assert.equal(destino("/api/portal-cliente/sesion"), "clientes");
    assert.equal(destino("/api/portal-cliente/codigos"), "clientes");
    assert.equal(destino("/api/tienda/pedidos"), "backend");
    assert.equal(destino("/uploads/productos/a.webp"), "backend");
});

test("el consumo de stock sigue en el backend hasta extraer reservas", () => {
    assert.equal(destino("/api/productos/consumo"), "backend");
    assert.equal(destino("/api/productos/consumo/cita/5"), "backend");
});

test("las rutas desconocidas no se reenvían", () => {
    assert.equal(elegirRegla("/otra"), null);
    assert.equal(elegirRegla("/"), null);
});
