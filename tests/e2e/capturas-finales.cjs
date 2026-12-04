const assert = require('node:assert/strict');
const { writeFile, mkdir } = require('node:fs/promises');
const path = require('node:path');
const { conChrome, base, salida } = require('./chrome.cjs');

conChrome(async ({ ir, ancho, hasta, llenar, click, js, captura, excepciones }) => {
    assert.equal((await fetch(base + '/api/configuracion').then(r => r.json())).descripcion_hero, 'Entorno de desarrollo');
    const capturas = [];
    async function guardar(nombre, selector, descripcion) {
        if (selector) {
            await hasta(`!!document.querySelector(${JSON.stringify(selector)})`);
            await js(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'})`);
        }
        await captura(nombre + '.png');
        capturas.push({ archivo: nombre + '.png', ruta: await js('location.pathname'), descripcion });
    }
    await ancho(1440, 1000);
    await ir('/index.html');
    await guardar('portal-principal', null, 'Portal real de la demo');
    await guardar('catalogo-servicios', '#servicios', 'Servicios y precios cargados desde SQL demo');
    await click('#lia-boton');
    await llenar('#lia-entrada', 'Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos');
    await click('#lia-formulario button[type=submit]');
    await hasta("!document.querySelector('#lia-entrada').disabled && !!document.querySelector('.lia-asistente:not(.lia-escribiendo)')");
    await guardar('lia-recomendacion-presupuesto', '#lia-ventana', 'Recomendación real dentro de las restricciones');
    await ir('/reservar.html');
    await guardar('formulario-reserva', null, 'Formulario inicial de reserva');
    await ir('/mis-citas.html');
    await guardar('portal-clientes', null, 'Entrada al portal de titularidad presencial');
    await ir('/tienda.html');
    await hasta("document.querySelector('.tarjeta-producto')");
    await guardar('tienda-productos', null, 'Catálogo de productos ficticios');
    await click('.tarjeta-producto [data-agregar]');
    await hasta("document.querySelector('#dialogo-bolsa').open");
    await guardar('carrito', '#dialogo-bolsa', 'Carrito abierto con un producto ficticio');

    await ir('/login.html');
    await llenar('#email', (process.env.YULISA_DEMO_ADMIN_EMAIL || 'admin@example.test'));
    await llenar('#password', (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD));
    await click('#btn-login');
    await hasta("location.pathname === '/admin.html'");
    await guardar('panel-administrativo', null, 'Panel de administración demo');
    for (const [ruta, nombre] of [['admin-citas.html', 'agenda'], ['admin-productos.html', 'inventario']]) {
        await ir('/' + ruta);
        await guardar(nombre, 'main', 'Vista administrativa autorizada');
    }
    await ir('/lia-lab.html');
    await hasta("document.querySelector('#lab-por-clase tbody tr')");
    await llenar('#lab-mensaje', 'Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos.');
    await click('#lab-formulario button[type=submit]');
    await hasta("document.querySelector('#lab-recorrido').textContent.includes('IDF suavizado')");
    await guardar('laboratorio-general', null, 'Laboratorio con una traza operativa real');
    const etapas = await js("Array.from(document.querySelectorAll('#lab-recorrido .lab-etapa'), e => e.querySelector('h3').textContent)");
    for (const [i, titulo] of etapas.entries()) {
        await guardar('laboratorio-etapa-' + (i + 1), `#lab-recorrido .lab-etapa:nth-child(${i + 1})`, titulo);
    }
    for (const [nombre, texto] of [['clasificacion-softmax', 'Softmax de la clase predicha'],
        ['mamdani-centroide', 'Centroide con 101 puntos'], ['sugeno-resultado', 'Sugeno de orden cero']]) {
        await js(`Array.from(document.querySelectorAll('#lab-recorrido p')).find(e => e.textContent.startsWith(${JSON.stringify(texto)})).setAttribute('data-captura-calculo', ${JSON.stringify(nombre)})`);
        await guardar(nombre, `[data-captura-calculo="${nombre}"]`, 'Sustitución numérica operativa');
    }
    for (const [indice, nombre] of ['greedy', 'astar'].entries()) {
        await llenar('[aria-label="Algoritmo de búsqueda"]', String(indice));
        await guardar('busqueda-' + nombre, '#lab-recorrido .lab-etapa:nth-child(4)', 'Búsqueda operativa ' + nombre);
    }
    for (let i = 1; i <= 4; i++) {
        await guardar('mamdani-fase-' + i, `#lab-recorrido .lab-fases-difusas figure:nth-child(${i})`, 'Fase operativa Mamdani ' + i);
    }
    await llenar('#lab-conjunto', 'independiente');
    await guardar('comparacion-clasificadores', '#lab-metricas', 'Métricas persistidas de los cuatro clasificadores');
    await guardar('matriz-confusion', '#lab-matriz', 'Matriz del clasificador y conjunto seleccionados');
    for (const forma of ['triangular', 'trapezoidal', 'gaussiana']) {
        await llenar('#lab-simulador select', forma);
        await guardar('pertenencia-' + forma, '#lab-simulador', 'Simulación didáctica de pertenencia ' + forma);
    }
    assert.deepEqual(excepciones, []);
    await mkdir(salida, { recursive: true });
    await writeFile(path.join(salida, 'indice-capturas.json'), JSON.stringify({ base, capturas, excepciones }, null, 2));
    console.log(capturas.length + ' capturas reales registradas');
}).catch(error => { console.error(error); process.exitCode = 1; });
