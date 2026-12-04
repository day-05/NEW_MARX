const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { base, conChrome } = require("./chrome.cjs");

const turnos = [
    ["Hola", "¿Cuáles son los servicios de cejas?", "¿Cuál es el de mayor precio?", "Quiero reservar modelado de cejas", "Mañana a las tres de la tarde"],
    ["¿Qué venden en la tienda?", "Tengo 100 so", "Un shampoo y una mascarilla", "¿Hay stock?", "¿Cuánto gastaría en total?"],
    ["Quiero juntar tratamientos de cabello y uñas por S/ 85", "Tengo 90 minutos", "¿Qué me recomendaste?", "¿Tienen tiempo el 10/01/2030 a las 13:30?", "Olvídalo"],
    ["Busco hidratación capilar", "¿Cuánto demora el alisado?", "Consulta manicure clásica el 10/01/2030 a las 11:00", "¿Y a las 13:30?", "¿Cómo arreglo el motor de un camión?"]
];

conChrome(async ({ ir, click, js, red }) => {
    const config = await fetch(`${base}/api/configuracion`).then(r => r.json());
    assert.equal(config.descripcion_hero, "Entorno de desarrollo");
    const tiempos = [];
    for (const mensajes of turnos) {
        await ir("/index.html");
        await click("#lia-boton");
        for (const mensaje of mensajes) {
            const muestra = await js(`new Promise(resolve => {
                const historial = document.querySelector('#lia-mensajes');
                const entrada = document.querySelector('#lia-entrada');
                entrada.value = ${JSON.stringify(mensaje)};
                entrada.dispatchEvent(new Event('input', { bubbles: true }));
                const inicio = performance.now();
                const observador = new MutationObserver(() => {
                    if (entrada.disabled) return;
                    const respuesta = historial.querySelector('.lia-asistente:last-child:not(.lia-escribiendo)');
                    if (!respuesta) return;
                    observador.disconnect();
                    clearTimeout(limite);
                    resolve({ ms: performance.now() - inicio, error: respuesta.textContent.includes('No pude responder ahora') });
                });
                const limite = setTimeout(() => { observador.disconnect(); resolve({ ms: performance.now() - inicio, error: true }); }, 26000);
                observador.observe(historial, { childList: true, subtree: true });
                document.querySelector('#lia-formulario').requestSubmit();
            })`);
            tiempos.push(muestra);
        }
    }
    const valores = tiempos.map(t => Math.round(t.ms)).sort((a, b) => a - b);
    const dentro = tiempos.filter(t => !t.error && t.ms <= 3000).length;
    const resumen = { entorno: "Chrome en loopback, Docker Compose y SQL demo, cuatro sesiones, sin carga concurrente",
        muestras: valores.length, errores: tiempos.filter(t => t.error).length, dentro_3000_ms: dentro,
        porcentaje: 100 * dentro / valores.length, mediana_ms: (valores[9] + valores[10]) / 2,
        p95_ms: valores[Math.ceil(.95 * valores.length) - 1], maximo_ms: valores.at(-1),
        http_200: red.filter(r => r.ruta === "/api/lia/chat" && r.status === 200).length, duraciones_ordenadas_ms: valores };
    const carpeta = path.resolve(process.env.YULISA_QA_DIR || ".qa-local");
    await mkdir(carpeta, { recursive: true });
    await writeFile(path.join(carpeta, "latencia-lia.json"), JSON.stringify(resumen, null, 2) + "\n");
    console.log(JSON.stringify(resumen));
}).catch(error => { console.error(error); process.exitCode = 1; });
