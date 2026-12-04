const assert = require('node:assert/strict');
const { conChrome } = require('./chrome.cjs');

conChrome(async ({ ir, hasta, js, ancho, red, excepciones, captura }) => {
    for (const [ruta, selector] of [['/index.html', '.servicio-foto'], ['/tienda.html', '.foto-producto']]) {
        await ancho(390, 844);
        await ir(ruta);
        await hasta(`document.querySelectorAll('${selector}[src*="/catalogo/"]').length >= 3`, ruta);
        const imagenes = await js(`Promise.all([...document.querySelectorAll('${selector}[src*="/catalogo/"]')].slice(0, 3).map(async img => {
            await img.decode(); return { ancho: img.naturalWidth, ruta: img.getAttribute('src') };
        }))`);
        assert.ok(imagenes.every(i => i.ancho > 0), ruta);
        assert.equal(await js('document.documentElement.scrollWidth <= innerWidth + 1'), true, ruta);
        assert.equal(await js('document.body.textContent.includes("Imagen ilustrativa")'), true, ruta);
        await js(`document.querySelector('${selector}')?.scrollIntoView({ block: 'center', behavior: 'instant' })`);
        await captura(ruta === '/index.html' ? 'catalogo-ilustraciones-movil.png' : 'tienda-ilustraciones-movil.png');
        console.log(ruta, imagenes.map(i => i.ruta).join(', '));
    }
    assert.equal(red.filter(r => r.ruta.startsWith('/assets/catalogo/') && r.status !== 200).length, 0);
    assert.deepEqual(excepciones, []);
    console.log('Catálogo y tienda: ilustraciones visibles en Chrome móvil, sin fallos de carga ni JS.');
}).catch(e => { console.error(e); process.exitCode = 1; });
