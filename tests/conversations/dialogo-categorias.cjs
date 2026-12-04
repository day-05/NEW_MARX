const assert = require('node:assert/strict');
const { writeFile } = require('node:fs/promises');
const { conChrome } = require('../e2e/chrome.cjs');

const categorias = [
    ['cabello', /alisado|balayage|capilar|corte|tinte/i],
    ['manicure', /manicure/i],
    ['pedicure', /pedicure/i],
    ['cejas', /cejas/i],
    ['rostro', /facial/i],
];
const frases = ['Para {c}', 'Hola, para {c}', 'Buenos días, para {c}', 'Todo para {c}',
    'Muéstrame opciones de {c}', 'Qué servicios de {c} tienen', 'Busco servicios de {c}',
    'Quisiera ver tratamientos de {c}', 'Tienen servicios para {c}', 'Qué hay para {c}',
    'Buenas tardes, opciones para {c}', 'Hola Lía, servicios para {c}', 'Enséñame el catálogo de {c}',
    'Me interesan los servicios para {c}', 'Cuáles son los tratamientos de {c}',
    'Estoy buscando opciones para {c}', 'Necesito ver servicios de {c}', 'Lista los servicios de {c}',
    'Quiero conocer los tratamientos para {c}', 'Buenas, qué ofrecen para {c}'];

conChrome(async ({ ir, click, llenar, hasta, js, captura }) => {
    const catalogo = await (await fetch((process.env.YULISA_QA_URL || 'http://localhost:3000') + '/api/servicios')).json();
    const resultados = [];
    async function abrir() { await ir('/index.html'); await click('#lia-boton'); }
    async function turno(pregunta, comprobar) {
        await llenar('#lia-entrada', pregunta);
        await click('#lia-formulario button[type=submit]');
        await hasta("!document.querySelector('#lia-entrada').disabled && !document.querySelector('#lia-entrada').value");
        const respuesta = await js("Array.from(document.querySelectorAll('#lia-mensajes .lia-asistente')).at(-1).textContent");
        let error = null;
        try { comprobar(respuesta); } catch (fallo) { error = fallo.message; }
        resultados.push({ pregunta, respuesta, aprobado: !error, error });
    }
    function lista(patron) {
        const filas = catalogo.datos.filter(s => patron.test(s.nombre));
        return texto => {
            assert.ok(filas.length);
            for (const fila of filas) {
                assert.ok(texto.includes(fila.nombre), 'Falta ' + fila.nombre);
                assert.ok(texto.includes('S/ ' + Number(fila.precio).toFixed(2)), 'Precio distinto al catálogo');
                assert.ok(texto.includes(fila.duracion_minutos + ' min'), 'Duración distinta al catálogo');
            }
            assert.ok(!/Abrir la tienda|te sugiero|no pude/i.test(texto));
        };
    }
    for (const [nombre, patron] of categorias) {
        for (const frase of frases) {
            await abrir();
            await turno(frase.replace('{c}', nombre), lista(patron));
        }
    }
    for (let i = 0; i < 20; i++) {
        await abrir();
        const [nombre, patron] = categorias[i % categorias.length];
        await turno('Muéstrame servicios para ' + nombre, lista(patron));
        const filas = catalogo.datos.filter(s => patron.test(s.nombre));
        const caro = filas.reduce((a, b) => Number(a.precio) >= Number(b.precio) ? a : b);
        await turno('El más caro', t => { assert.ok(t.includes(caro.nombre)); assert.ok(t.includes(Number(caro.precio).toFixed(2))); });
        await turno('Todo para los pies', lista(/pedicure/i));
        await turno('¿Tiene libre a las 11 pm?', t => assert.match(t, /fuera del horario/));
        await turno('Quiero reservar manicure clásica para mañana a las tres de la tarde', t => assert.match(t, /15:00/));
        const href = await js("Array.from(document.querySelectorAll('#lia-mensajes .lia-asistente')).at(-1).querySelector('a')?.getAttribute('href')");
        assert.ok(href?.startsWith('reservar.html?'));
        await ir('/' + href);
        assert.equal(await js("document.querySelector('#hora_inicio, #hora')?.value"), '15:00');
    }
    await abrir();
    await turno('Todo para los pies', lista(/pedicure/i));
    await captura('dialogo-categorias.png');
    await writeFile('docs/refactorizacion/dialogo-categorias.json', JSON.stringify({
        consultas: 100, conversaciones: 20, turnos: resultados.length,
        aprobadas: resultados.filter(r => r.aprobado).length,
        resultados,
        alcance: 'Casos sintéticos de categorías y memoria. Revisión con precios y duraciones de SQL. Regresión conocida después del primer ajuste.'
    }, null, 2));
    if (resultados.some(r => !r.aprobado)) process.exitCode = 1;
    console.log('Turnos', resultados.length, 'fallos', resultados.filter(r => !r.aprobado).length);
}).catch(error => { console.error(error); process.exitCode = 1; });
