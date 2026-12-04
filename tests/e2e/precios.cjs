const assert = require("node:assert/strict");
const { conChrome } = require("./chrome.cjs");

conChrome(async ({ ancho, ir, hasta, js, captura, excepciones }) => {
    await ancho(1440, 1000);
    await ir("/index.html");
    await hasta("document.querySelectorAll('#lista-servicios .servicio').length >= 45");
    await hasta("document.querySelector('#aviso-servicios-demo').hidden === false");
    const categorias = await js("Array.from(document.querySelectorAll('#filtros-servicios .categoria-visual'), boton => boton.dataset.categoria)");
    for (const categoria of ["Tratamientos faciales", "Manicure y uñas", "Pedicure y cuidado de pies"]) assert(categorias.includes(categoria));
    assert(!categorias.includes("Faciales") && !categorias.includes("Uñas"));
    const tarjetas = await js(`[...document.querySelectorAll('#lista-servicios .servicio')].map((e) => ({
        texto: e.textContent, seleccionable: !!e.querySelector('button.servicio-accion'),
        consulta: !!e.querySelector('a[href="#contacto"]')
    }))`);
    assert(tarjetas.some((t) => t.texto.includes("Manicure spa") && t.seleccionable));
    assert(tarjetas.some((t) => t.texto.includes("Microblading") && t.texto.includes("referencial") && t.consulta && !t.seleccionable));
    assert(tarjetas.some((t) => t.texto.includes("Hybrid Brows") && t.texto.includes("Previa cotización") && !t.seleccionable));
    assert(tarjetas.some((t) => t.texto.includes("CabelloBalayage") && t.seleccionable));
    assert(tarjetas.some((t) => t.texto.includes("Modelado de cejas")));
    assert(tarjetas.every((t) => !t.texto.includes("Demostración académica ·") && !t.texto.includes("Demo ·")));
    await js("document.querySelector('#servicios').scrollIntoView()");
    await hasta("[...document.querySelectorAll('#filtros-servicios .categoria-visual img')].some(img => img.naturalWidth > 0)");
    await captura("catalogo-precios-escritorio.png");
    await ancho(390, 844);
    await captura("catalogo-precios-movil.png");
    assert(await js("document.documentElement.scrollWidth <= innerWidth"));
    await ir("/tienda.html");
    await hasta("document.querySelectorAll('.tarjeta-producto').length >= 30");
    await captura("catalogo-productos-movil.png");
    assert(await js("document.documentElement.scrollWidth <= innerWidth"));
    assert.deepEqual(excepciones, []);
    console.log(JSON.stringify({ servicios: tarjetas.length, modalidades: 3, resoluciones: [1440, 390] }));
}).catch((error) => { console.error(error.message); process.exitCode = 1; });
