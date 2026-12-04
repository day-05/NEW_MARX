const { conChrome } = require('../e2e/chrome.cjs');
const { writeFile, mkdir } = require('node:fs/promises');
const preguntas = ['¿Qué servicios tiene?', 'Hola, buenos días, ¿para las uñas?', 'Para las uñas.', 'Para el cabello.', 'Sí, quiero para pediquiur.', 'Para los pies.', '¿Cómo separo una cita?', 'Para las uñas del pie.', '¿El más caro?', 'Todo para el cabello.', '¿Tiene libre a las 11 pm?', 'Manicure.', 'Para mañana.', '3 de la tarde.', '3 pm.'];
conChrome(async ({ ir, click, llenar, hasta, js }) => {
    await ir('/index.html');
    await click('#lia-boton');
    const turnos = [];
    for (const pregunta of preguntas) {
        await llenar('#lia-entrada', pregunta);
        await click('#lia-formulario button[type=submit]');
        await hasta("!document.querySelector('#lia-entrada').disabled && !document.querySelector('#lia-entrada').value");
        turnos.push({ pregunta, respuesta: await js("Array.from(document.querySelectorAll('#lia-mensajes .lia-asistente')).at(-1).textContent") });
    }
    await mkdir('docs/refactorizacion', { recursive: true });
    await writeFile(`docs/refactorizacion/conversacion-${process.argv.includes('--antes') ? 'antes' : 'despues'}.json`, JSON.stringify(turnos, null, 2));
    console.log(turnos);
}).catch(error => { console.error(error); process.exitCode = 1; });
