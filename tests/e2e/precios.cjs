const assert = require("node:assert/strict");
const { conChrome } = require("./chrome.cjs");

conChrome(async ({ ancho, ir, hasta, js, click, llenar, captura, excepciones }) => {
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
    await click('#filtros-servicios [data-categoria="Manicure y uñas"]');
    await llenar('#maximo-servicios', '31');
    await hasta("document.querySelectorAll('#lista-servicios .servicio').length === 1 && document.querySelector('#lista-servicios').textContent.includes('Manicure clásica')");
    await ir("/tienda.html");
    await hasta("document.querySelectorAll('.tarjeta-producto').length === 36 && !document.querySelector('#aviso-catalogo-demo').hidden");
    assert(await js(`Array.from(document.querySelectorAll('.tarjeta-producto')).every(t =>
        t.querySelector('.cuerpo-producto > .rotulo-tienda') && !/Demo ·|Demostración académica ·/.test(t.textContent) &&
        !t.querySelector('.marco-producto img[src*="/branding/"]'))`));
    await captura("catalogo-productos-movil.png");
    assert(await js("document.documentElement.scrollWidth <= innerWidth"));
    await click(".tarjeta-producto [data-detalle]");
    await hasta("document.querySelector('#dialogo-producto').open && document.querySelector('#detalle-producto').textContent.includes('Formato y contenido por confirmar')");
    await captura("tienda-detalle-sin-foto-movil.png");
    assert.deepEqual(excepciones, []);
    console.log(JSON.stringify({ servicios: tarjetas.length, modalidades: 3, resoluciones: [1440, 390] }));
}).catch((error) => { console.error(error.message); process.exitCode = 1; });
