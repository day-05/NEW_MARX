const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { base, conChrome, salida } = require("./chrome.cjs");

const mensaje = "Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos.";

async function probar() {
    assert(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
    const config = await fetch(`${base}/api/configuracion`).then(r => r.json());
    assert.equal(config.descripcion_hero, "Entorno de desarrollo");
    const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
    assert(password);
    const resultado = {};
    await conChrome(async ({ ir, click, llenar, hasta, js, captura, ancho }) => {
        await ancho(1280, 900);
        await ir("/login.html");
        await llenar("#email", (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"));
        await llenar("#password", password);
        await click("#btn-login");
        await hasta("location.pathname === '/admin.html'");
        await ir("/lia-lab.html");
        await hasta("document.querySelector('#lab-por-clase tbody tr')");
        await llenar("#lab-mensaje", mensaje);
        await click("#lab-formulario button[type=submit]");
        await hasta("document.querySelector('#lab-recorrido').textContent.includes('IDF suavizado')");

        const traza = await js(`Equipo.api('lia/lab/chat', {
            method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({mensaje:${JSON.stringify(mensaje)},sesion:${JSON.stringify(randomUUID())}})
        }).then(r=>r.traza)`);
        assert.equal(traza.clasificacion.documentos_idf, 384);
        assert(traza.clasificacion.caracteristicas.every(c => c.df >= 1 && c.df <= 384 &&
            Math.abs(Math.log(385 / (1 + c.df)) + 1 - c.idf) < 1e-10));
        assert(traza.clasificacion.caracteristicas.every(c => Math.abs(c.tf * c.idf / c.norma - c.tfidf) < 1e-10));
        assert.equal(traza.estado_objetivo.logrado, true);
        assert(traza.estado_objetivo.precondiciones.every(p => p.estado === "cumplida"));
        const elegida = traza.seleccion;
        assert.equal(elegida.entradas_criterios.preferencias.coincidencias, 2);
        assert.equal(elegida.entradas_criterios.presupuesto.limite_centimos, 8500);
        assert(Math.abs(elegida.utilidad - Object.entries(traza.pesos).reduce((u, [k, p]) => u + p * elegida.criterios[k], 0)) < 1e-10);
        const a = traza.busquedas[1];
        assert.equal(a.algoritmo, "A*");
        assert(a.pasos.every(p => p.nodo.g + p.nodo.h === p.nodo.f));
        await llenar('[aria-label="Algoritmo de búsqueda"]', '1');
        await llenar('[aria-label="Nodo expandido para inspeccionar"]', '2');
        await hasta("document.querySelector('#lab-recorrido').textContent.includes('Iteración 2/')");
        assert.equal(await js(`document.querySelector('[aria-label="Iteración de búsqueda"]').value`), "2");

        const curvas = await js("Array.from(document.querySelectorAll('#lab-recorrido .lab-fases-difusas'), n => n.querySelectorAll('figure svg').length)");
        assert.deepEqual(curvas, [4, 4]);
        const difusas = await js("Array.from(document.querySelectorAll('#lab-recorrido [data-valores-difusos]'), n => JSON.parse(n.dataset.valoresDifusos))");
        for (const [i, dato] of Object.values(elegida.difusa).filter(Boolean).entries()) {
            assert(Math.abs(difusas[i].mamdani - dato.mamdani) < 1e-10);
            assert(Math.abs(difusas[i].sugeno - dato.sugeno) < 1e-10);
        }
        await llenar('#lab-simulador select', 'gaussiana');
        await llenar('#lab-simulador [aria-label="Punto de salida Mamdani"]', '.71');
        await hasta("document.querySelector('#lab-simulador').textContent.includes('y=0.7100')");
        assert.match(await js("document.querySelector('#lab-simulador').textContent"), /Justa \/ Amplia en x=0\.5000/);
        await js("document.querySelector('#lab-recorrido .lab-fases-difusas').scrollIntoView()");
        await captura("laboratorio-fases-mamdani.png");
        await ancho(390, 844);
        assert(await js("document.documentElement.scrollWidth <= innerWidth + 1"), "El laboratorio desborda en móvil.");

        await click("#lab-reiniciar");
        await llenar("#lab-mensaje", "Quiero reservar manicure clásica.");
        await click("#lab-formulario button[type=submit]");
        await hasta("document.querySelector('#lab-recorrido').textContent.includes('Objetivo pendiente') && document.querySelector('#lab-recorrido').textContent.includes('Agenda sin cruce')");
        Object.assign(resultado, { entorno: "Chrome local y SQL de demostración", documentos_idf: traza.clasificacion.documentos_idf,
            terminos_comprobados: traza.clasificacion.caracteristicas.length, utilidad: elegida.utilidad,
            nodos_astar_verificados: a.pasos.length, graficas_por_inferencia: curvas[0],
            precondiciones_pendientes: true, centroide_y_sugeno_coinciden_con_motor: true, anchos_probados_px: [1280, 390] });
    });
    await mkdir(salida, { recursive: true });
    await writeFile(path.join(salida, "laboratorio-calculos.json"), JSON.stringify(resultado, null, 2) + "\n");
    console.log(JSON.stringify(resultado));
}

probar().catch(error => { console.error(error.message); process.exitCode = 1; });
