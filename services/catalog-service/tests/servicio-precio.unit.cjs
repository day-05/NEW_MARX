const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validarServicio } = require("../src/utils/servicio-precio");

const base = { nombre: "Tratamiento demo", duracion_minutos: 60 };
test("conserva los precios fijos enviados por clientes anteriores", () => {
    const { datos } = validarServicio({ ...base, precio: "35.5" });
    assert.equal(datos.precio, 35.5);
    assert.equal(datos.modalidad_precio, "FIJO");
});
test("valida los extremos de un rango sin guardarlo como precio definitivo", () => {
    const { datos } = validarServicio({ ...base, modalidad_precio: "DESDE", precio_desde: 90, precio_hasta: 130 });
    assert.deepEqual([datos.precio, datos.precio_desde, datos.precio_hasta], [null, 90, 130]);
    assert.ok(validarServicio({ ...base, modalidad_precio: "DESDE", precio_desde: 90, precio_hasta: 80 }).error);
});
test("una cotización carece de importe en vez de registrar cero", () => {
    const { datos } = validarServicio({ ...base, modalidad_precio: "COTIZACION", precio: 0 });
    assert.deepEqual([datos.precio, datos.precio_desde, datos.precio_hasta], [null, null, null]);
    assert.ok(validarServicio({ ...base, precio: "" }).error);
});
