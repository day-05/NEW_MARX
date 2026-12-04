const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { base, conChrome, salida } = require("./chrome.cjs");

const turnos = [
    ["¿Tiene laminado de cejas?", /Laminado de cejas.*min/i],
    ["Sí, por favor", /fecha/i],
    ["Mejor btx capilar", /evaluación|referencial/i],
    ["¿Cuánto cuesta?", /Botox capilar.*referencial/i],
    ["Tratamientos", /qué categoría/i],
    ["¿Qué servicios hay de cejas?", /Diseño de cejas/i],
    ["Compara diseño de cejas vs diseño de cejas con henna", /Diseño de cejas con henna/i],
    ["¿Tiene champú suave?", /Shampoo suave/i],
    ["¿Cuánto cuesta?", /Shampoo suave.*S\//i],
    ["¿Hay stock?", /Shampoo suave.*disponible/i],
    ["Dime las características del aceite para cutículas", /Aceite para cutículas/i],
    ["¿Queda stock de Rizador de pestañas?", /sin existencias/i],
    ["¿Cuánto dura manicure clásica?", /Manicure clásica.*min/i],
    ["Quiero cita para manicure clásica", /fecha/i],
    ["El 10/01/2030 a las 11:00", /cruce/i],
    ["13:30", /disponibilidad/i],
    ["Cancela mi cita", /código/i],
    ["Dime el pronóstico del clima", /fuera de/i],
    ["VE", /más de detalle/i],
    ["Productos", /qué categoría/i],
];

async function probar() {
    assert(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
    const muestras = [];
    const capturas = ["lia-ficha-cambio.png", "lia-laboratorio-resolucion.png"];
    await conChrome(async ({ ir, click, llenar, hasta, js, captura, red, excepciones, ancho }) => {
        await ancho(1280, 900);
        await ir("/index.html");
        await click("#lia-boton");
        const longitud = "document.querySelectorAll('#lia-mensajes .lia-asistente:not(.lia-escribiendo)').length";
        for (const [mensaje, patron] of turnos) {
            const limite = await js(longitud);
            await llenar("#lia-entrada", mensaje);
            const inicio = performance.now();
            await js("document.querySelector('#lia-formulario').requestSubmit()");
            await hasta(longitud + " > " + limite + " && !document.querySelector('#lia-entrada').disabled");
            muestras.push(performance.now() - inicio);
            const recibida = await js("document.querySelector('#lia-mensajes .lia-asistente:last-child').textContent");
            assert.match(recibida, patron, mensaje + "\n" + recibida);
            if (muestras.length === 4) {
                await hasta("[...document.querySelector('#lia-ventana').getAnimations({subtree:true})].every(a => a.playState !== 'running')");
                await captura(capturas[0]);
            }
            if (mensaje === "13:30") {
                assert.match(await js("document.querySelector('#lia-mensajes .lia-asistente:last-child a').getAttribute('href')"),
                    /^reservar\.html\?fecha=2030-01-10&hora=13%3A30&servicios=/);
            }
        }
        assert.equal(red.filter(r => r.ruta === "/api/lia/chat" && r.status === 200).length, turnos.length);
        const password = process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD;
        assert(password);
        await ir("/login.html");
        await llenar("#email", process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test");
        await llenar("#password", password);
        await click("#btn-login");
        await hasta("location.pathname === '/admin.html'");
        await ir("/lia-lab.html");
        await llenar("#lab-mensaje", "¿Tiene laminado de cejas?");
        await click("#lab-formulario button[type=submit]");
        await hasta("document.querySelector('#lab-recorrido').textContent.includes('Resolución del catálogo activo')");
        const recorrido = await js("document.querySelector('#lab-recorrido').textContent");
        assert.match(recorrido, /Laminado de cejas/);
        assert.match(recorrido, /Estado actualizado.*Acción final/s);
        await js("document.querySelector('#lab-recorrido').scrollIntoView({block:'start'})");
        await captura(capturas[1]);
        await ancho(390, 844);
        assert(await js("document.documentElement.scrollWidth <= innerWidth + 1"));
        assert.deepEqual(excepciones, []);
    });
    const orden = muestras.sort((a, b) => a - b);
    const n = orden.length;
    const resultado = { alcance: "Chrome local y Docker, secuencial. Tiempo desde envío hasta detección del render.",
        turnos: n, http_200: n, por_debajo_de_3_s: orden.filter(m => m <= 3000).length,
        media_ms: +(orden.reduce((s, m) => s + m, 0) / n).toFixed(2),
        mediana_ms: +((orden[n / 2 - 1] + orden[n / 2]) / 2).toFixed(2),
        p95_ms: +orden[Math.ceil(n * .95) - 1].toFixed(2), capturas };
    await mkdir(salida, { recursive: true });
    await writeFile(path.join(salida, "lia-catalogo-chrome.json"), JSON.stringify(resultado, null, 2) + "\n");
    console.log(resultado);
}

probar().catch(error => { console.error(error.message); process.exitCode = 1; });
