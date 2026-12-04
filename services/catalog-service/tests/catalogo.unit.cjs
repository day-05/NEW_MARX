const assert = require("node:assert/strict");
const { test } = require("node:test");
const { fotoPublica, lineasValidas } = require("../src/utils/catalogo");

test("solo publica fotos locales de productos", () => {
    assert.equal(fotoPublica("/uploads/productos/a.webp"), "/uploads/productos/a.webp");
    assert.equal(fotoPublica("http://cualquier-sitio/uploads/productos/a.webp"), "/uploads/productos/a.webp");
    assert.equal(fotoPublica("/uploads/vouchers/a.png"), null);
    assert.equal(fotoPublica("/uploads/productos/../../.env"), null);
    assert.equal(fotoPublica(null), null);
});

test("la bolsa admite hasta 30 productos distintos", () => {
    assert.equal(lineasValidas([{ id_producto: 1, cantidad: 2 }]), true);
    assert.equal(lineasValidas([]), false);
    assert.equal(lineasValidas([{ id_producto: 1, cantidad: 0 }]), false);
    assert.equal(lineasValidas([{ id_producto: 1, cantidad: 1 }, { id_producto: 1, cantidad: 2 }]), false);
    assert.equal(lineasValidas([{ id_producto: 1.5, cantidad: 1 }]), false);
});
