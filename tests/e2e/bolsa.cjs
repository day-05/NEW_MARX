const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");
const path = require("node:path");
const { conChrome, salida } = require("./chrome.cjs");

const compraDemo = process.argv.includes("--compra-demo");
const administrarDemo = process.argv.includes("--administrar-demo");

conChrome(async ({ ancho, ir, hasta, click, llenar, js, captura, red, excepciones }) => {
    assert.ok(!administrarDemo || compraDemo, "La revisión requiere crear primero un pedido ficticio.");
    let pedido;
    await ancho(390, 844);
    await ir("/tienda.html");
    await hasta("document.querySelectorAll('.tarjeta-producto').length > 0");
    await llenar("#buscar-producto", "Shampoo suave");
    await click(".tarjeta-producto [data-agregar]");
    await hasta("document.querySelector('#dialogo-bolsa').open");
    await hasta("document.querySelector('#contador-bolsa').textContent === '1'");
    assert.equal(await js("document.querySelector('#contador-bolsa').textContent"), "1");
    await click("#dialogo-bolsa [data-cerrar]");
    await click(".marca-tienda");
    await hasta("location.pathname === '/index.html'");
    if (process.argv.includes("--repro")) {
        const enlace = await js("Boolean(document.querySelector('[data-enlace-bolsa]'))");
        if (!enlace) await captura("bolsa-antes.png");
        assert.ok(enlace, "La portada perdió el acceso a Mi bolsa al navegar desde la tienda.");
        return;
    }
    await hasta("document.querySelector('[data-enlace-bolsa]')?.getAttribute('aria-label') === 'Mi bolsa, 1 unidad'");
    await click("[data-enlace-bolsa]");
    await hasta("location.pathname === '/tienda.html' && new URLSearchParams(location.search).has('bolsa')");
    await hasta("document.querySelector('#dialogo-bolsa')?.open && document.querySelector('#lineas-bolsa').textContent.includes('Shampoo suave')");
    await click("#dialogo-bolsa [data-cerrar]");
    await click("#abrir-bolsa");
    assert.equal(await js("document.querySelector('#contador-bolsa').textContent"), "1");
    await captura("bolsa-movil.png");
    await ir("/tienda.html?bolsa=1");
    await hasta("document.querySelector('#lineas-bolsa').textContent.includes('Shampoo suave')");
    await click("[data-cantidad][data-cambio='1']");
    await hasta("document.querySelector('#contador-bolsa').textContent === '2'");
    assert.match(await js("document.querySelector('#subtotal-bolsa').textContent"), /56[.,]00/);
    await click("[data-cantidad][data-cambio='-1']");
    await hasta("document.querySelector('#contador-bolsa').textContent === '1'");
    await click("#dialogo-bolsa [data-cerrar]");
    await llenar("#buscar-producto", "Gel limpiador facial");
    await click(".tarjeta-producto [data-agregar]");
    await hasta("document.querySelector('#contador-bolsa').textContent === '2'");
    assert.match(await js("document.querySelector('#subtotal-bolsa').textContent"), /54[.,]00/);
    await click("#dialogo-bolsa [data-cerrar]");
    await click('.cabecera-tienda a[href="seguimiento.html"]');
    await hasta("location.pathname === '/seguimiento.html'");
    await click("[data-enlace-bolsa]");
    await hasta("document.querySelectorAll('.linea-bolsa').length === 2");
    await click("#ir-checkout");
    await hasta("location.pathname === '/checkout.html' && document.querySelectorAll('.linea-checkout').length === 2");
    assert.match(await js("document.querySelector('#total-checkout strong').textContent"), /54[.,]00/);
    if (compraDemo) {
        assert.match(await js("fetch('/api/configuracion').then(r => r.json()).then(d => d.descripcion_hero)"), /Entorno de desarrollo/);
        await click("#activar-demo");
        await click("#ir-datos");
        await click('[name="consentimiento"]');
        await click("#enviar-pedido");
        await click('[data-pago="simular"]');
        await hasta("document.querySelector('[data-pago=vista]').complete && document.querySelector('[data-pago=vista]').naturalWidth > 0");
        await click('#pago-checkout button[type="submit"]');
        try {
            await hasta(`!document.querySelector('[data-etapa="4"]').hidden`);
        } catch (error) {
            console.error(await js("document.querySelector('#pago-checkout [role=status]:not([hidden])')?.textContent"),
                red.slice(-8), excepciones);
            await captura("pedido-demo-error.png");
            throw error;
        }
        assert.match(await js("document.querySelector('#confirmacion-numero').textContent"), /^D-[A-F0-9]{16}$/);
        assert.match(await js("document.querySelector('#confirmacion-estado').textContent"), /validación/i);
        await captura("pedido-demo.png");
        await click("#seguir-pedido");
        await hasta("location.pathname === '/seguimiento.html' && document.querySelector('#detalle-seguimiento')?.textContent.includes('Pendiente de validación')");
        pedido = await js(`({ numero: document.querySelector('[name=numero]').value, clave: document.querySelector('[name=clave]').value })`);
    }
    await ir("/tienda.html?bolsa=1");
    await hasta("document.querySelectorAll('.linea-bolsa').length === 2");
    await click("[data-quitar]");
    await hasta("document.querySelectorAll('.linea-bolsa').length === 1");
    await click("#vaciar-bolsa");
    await hasta("document.querySelector('#contador-bolsa').textContent === '0'");
    assert.ok(await js("document.querySelector('#ir-checkout').hidden"));
    await click("#dialogo-bolsa [data-cerrar]");

    await llenar("#buscar-producto", "Aceite capilar");
    const selectorAceite = "article:has(h3 button:nth-child(1))";
    await js(`Array.from(document.querySelectorAll(${JSON.stringify(selectorAceite)}))
        .find(e => e.querySelector('h3 button')?.textContent === 'Aceite capilar')?.setAttribute('data-qa-aceite', '')`);
    await click("[data-qa-aceite] [data-agregar]");
    for (let cantidad = 1; cantidad <= 8; cantidad++) {
        await hasta(`document.querySelector('#contador-bolsa').textContent === '${cantidad}'`);
        await click("[data-cantidad][data-cambio='1']");
    }
    await hasta("document.querySelector('#aviso-bolsa').textContent.includes('No hay stock')");
    assert.equal(await js("document.querySelector('#contador-bolsa').textContent"), "8");
    if (administrarDemo) {
        const contraseña = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
        assert.ok(contraseña, "Define la contraseña local de demostración.");
        await ancho(1440, 900);
        await ir("/login.html");
        await llenar("#email", (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"));
        await llenar("#password", contraseña);
        await click("#btn-login");
        await hasta("location.pathname === '/admin.html'");
        await ir("/admin-pedidos.html?modo=demo");
        await llenar("#buscar-pedidos", pedido.numero);
        await click(`#filas-pedidos [data-pedido="${pedido.numero}"]`);
        await click("[data-comprobante]");
        await hasta("document.querySelector('#vista-comprobante').naturalWidth > 0");
        await click("#ampliar-comprobante");
        await hasta("document.querySelector('#comprobante-ampliado').open && document.querySelector('#imagen-ampliada').naturalWidth > 0");
        await click("#cerrar-ampliado");
        for (const accion of ["aprobar", "PREPARACION", "LISTO_RECOJO", "ENTREGADO"]) {
            await click(`#contenido-pedido-admin [data-accion="${accion}"]`);
            await click("#accion-pedido button[type=submit]");
            await hasta("document.querySelector('#respuesta-pedido-admin').textContent === 'Pedido actualizado.'");
        }
        await hasta("document.querySelector('.pedido-historial').textContent.includes('Entregado') && !!document.querySelector('[data-imprimir]')");
        await captura("pedido-entregado-admin-demo.png");
        await click("#cerrar-pedido");
        await click(".eq-salir");
        await hasta("location.pathname === '/login.html'");
        await ancho(390, 844);
        await ir("/seguimiento.html");
        await hasta("!document.querySelector('#consultar-pedido button[type=submit]')?.disabled");
        await llenar("#consultar-pedido [name=numero]", pedido.numero);
        await llenar("#consultar-pedido [name=clave]", "0".repeat(64));
        await click("#consultar-pedido button[type=submit]");
        await hasta("document.querySelector('#detalle-seguimiento').textContent.includes('Revisa el número y la clave')");
        await llenar("#consultar-pedido [name=clave]", pedido.clave);
        await click("#consultar-pedido button[type=submit]");
        await hasta("document.querySelector('.etiqueta-pedido')?.textContent === 'Entregado' && !!document.querySelector('.nota-boleta') && !document.querySelector('#consultar-pedido button[type=submit]').disabled");
        await captura("pedido-entregado-seguimiento-demo.png");
    }
    await writeFile(path.join(salida, "bolsa.json"), JSON.stringify({
        aprobado: true,
        comprobaciones: ["navegación", "recarga", "varios artículos", "aumento", "reducción", "stock",
            "subtotal", "quitar", "vaciar", "cotización"],
        compra_demo: compraDemo,
        entrega_demo: administrarDemo
    }, null, 2) + "\n");
    console.log("Bolsa: navegación, recarga, cantidades, stock, totales, vaciado y checkout verificados.");
}).catch((error) => { console.error(error); process.exitCode = 1; });
