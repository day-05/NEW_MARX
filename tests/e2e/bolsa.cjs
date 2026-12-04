const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");
const path = require("node:path");
const { conChrome, salida } = require("./chrome.cjs");

conChrome(async ({ ancho, ir, hasta, click, llenar, js, captura, red, excepciones }) => {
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
    await click("[data-enlace-bolsa]");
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
    if (process.argv.includes("--compra-demo")) {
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
    await writeFile(path.join(salida, "bolsa.json"), JSON.stringify({
        aprobado: true,
        comprobaciones: ["navegación", "recarga", "varios artículos", "aumento", "reducción", "stock",
            "subtotal", "quitar", "vaciar", "cotización"],
        compra_demo: process.argv.includes("--compra-demo")
    }, null, 2) + "\n");
    console.log("Bolsa: navegación, recarga, cantidades, stock, totales, vaciado y checkout verificados.");
}).catch((error) => { console.error(error); process.exitCode = 1; });
