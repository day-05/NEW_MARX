const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { writeFile } = require("node:fs/promises");
const path = require("node:path");
const { base, conChrome, salida } = require("../e2e/chrome.cjs");

const combinacion = "¿Puedes juntar tratamientos de cabello y uñas con S/ 85 y 90 minutos como máximo?";

async function main() {
    assert(new URL(base).hostname === "127.0.0.1" || new URL(base).hostname === "localhost");
    assert((process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD));
    async function pedir(ruta, cuerpo, token) {
        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        const r = await fetch(base + ruta, { headers, method: cuerpo ? "POST" : "GET",
            body: cuerpo ? JSON.stringify(cuerpo) : undefined });
        assert(r.ok, `${ruta} devolvió ${r.status}`);
        return r.json();
    }
    assert.equal((await pedir("/api/configuracion")).descripcion_hero, "Entorno de desarrollo");
    const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
    const { token } = await pedir("/api/usuarios/login", { email: (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), password });
    const publicos = (await pedir("/api/tienda/productos")).datos;
    const evidencia = [];
    function conversacion() {
        const sesion = randomUUID();
        return async (mensaje, objetivo) => {
            const r = await pedir("/api/lia/lab/chat", { sesion, mensaje }, token);
            assert.equal(r.traza.objetivo, objetivo, `${mensaje}\n${r.respuesta}`);
            evidencia.push(r);
            return r;
        };
    }

    const tienda = conversacion();
    for (const mensaje of ["¿Qué venden en la tienda?", "Tengo 100 soles", "Muéstrame algo diferente"]) {
        const r = await tienda(mensaje, "productos");
        assert.match(r.respuesta, /tipo de producto|categoría de la tienda/i);
        assert.equal(r.traza.seleccion, undefined);
        assert(!r.traza.herramientas.some(h => h.herramienta === "cotizar_stock"));
    }
    const nuevo = conversacion();
    assert.equal((await nuevo("Mi tope es S/ 94", "aclarar_presupuesto")).traza.memoria.presupuesto, 9400);
    const conObjetivo = await nuevo("Necesito productos para cabello seco", "productos");
    assert.equal(conObjetivo.traza.memoria.presupuesto, 9400);
    assert(conObjetivo.traza.seleccion.reglas.includes("R5"));

    const comprar = conversacion();
    const r = await comprar("Busco dos shampoos y una mascarilla capilar con S/ 180", "productos");
    const { seleccion, alternativas, pesos } = r.traza;
    assert.deepEqual(r.traza.entidades.tipos_producto, ["shampoo", "mascarilla"]);
    assert.deepEqual(r.traza.entidades.cantidades_producto, { shampoo: 2, mascarilla: 1 });
    assert.deepEqual(seleccion.unidades, [2, 1]);
    assert.match(seleccion.nombres.join(" "), /shampoo.*mascarilla/i);
    assert.equal(seleccion.costo_centimos, seleccion.ids.reduce((sum, id, i) =>
        sum + Math.round(publicos.find(p => p.id_producto === id).precio * 100) * seleccion.unidades[i], 0));
    assert(seleccion.costo_centimos <= 18000);
    assert(seleccion.utilidad === Math.max(...alternativas.filter(a => a.factible).map(a => a.utilidad)));
    assert(Math.abs(seleccion.utilidad - Object.entries(pesos).reduce((u, [k, p]) => u + p * seleccion.criterios[k], 0)) < 1e-10);
    assert(alternativas.some(a => a.reglas.includes("R2")));

    const ajustado = await comprar("Tengo 155 so", "productos");
    assert.equal(ajustado.traza.memoria.presupuesto, 15500);
    assert.deepEqual(ajustado.traza.seleccion.ids, seleccion.ids);
    const total = await comprar("¿Cuánto gastaría en total?", "total");
    assert.equal(total.traza.memoria.total, seleccion.costo_centimos);
    assert.equal(total.traza.memoria.saldo, 15500 - seleccion.costo_centimos);
    assert.match(total.respuesta, new RegExp((seleccion.costo_centimos / 100).toFixed(2)));

    const stock = await comprar("¿Quedan unidades?", "stock");
    assert(stock.traza.herramientas.some(h => h.herramienta === "cotizar_stock" && h.http === 200));
    assert(seleccion.nombres.every(nombre => stock.respuesta.includes(nombre)));
    assert.match(stock.respuesta, /disponible para 2/);
    const otra = await comprar("¿Me sugieres algo diferente?", "productos");
    assert.notDeepEqual(otra.traza.seleccion.ids, seleccion.ids);
    assert.match(otra.traza.seleccion.nombres.join(" "), /shampoo.*mascarilla/i);
    assert(otra.traza.seleccion.costo_centimos <= 15500);
    const cambio = await comprar("Quiero hacerme las cejas", "reserva");
    assert.equal(cambio.traza.memoria.dominio, "servicios");
    assert.equal(cambio.traza.memoria.total, undefined);
    const fecha = await comprar("Mañana a las tres de la tarde", "reserva");
    assert.equal(fecha.traza.memoria.hora, "15:00");
    assert.match(fecha.traza.memoria.fecha, /^\d{4}-\d\d-\d\d$/);
    const fuera = await comprar("Necesito reparar el motor de un camión", "fuera_dominio");
    assert.equal(fuera.traza.memoria.objetivo, undefined);
    assert.equal(fuera.enlace, null);
    const retomar = await comprar("¿Dónde consulto mis citas?", "portal_cliente");
    assert.match(retomar.respuesta, /código/);
    assert.equal(retomar.enlace.ruta, "mis-citas.html");
    const agotado = await conversacion()("¿Hay existencias de la mascarilla capilar hidratante?", "stock");
    assert.match(agotado.respuesta, /Mascarilla capilar hidratante: sin existencias suficientes/i);

    const cejas = conversacion();
    await cejas("¿Qué opciones ofrecen para cejas?", "servicios");
    const exclusivo = await cejas("¿Cuál les parece más exclusivo?", "comparar");
    assert.match(exclusivo.respuesta, /no clasifica la exclusividad.*cejas/i);
    assert.match(exclusivo.respuesta, /Laminado de cejas/i);
    assert.doesNotMatch(exclusivo.respuesta, /manicure/i);
    assert.match((await cejas("¿Y el de mayor precio?", "comparar")).respuesta, /precio fijo/i);

    const lab = await conversacion()(combinacion, "recomendar_servicio");
    assert(lab.traza.intencion && lab.traza.confianza >= 0 && lab.traza.confianza <= 1);
    const clasificacion = lab.traza.clasificacion;
    const predicha = clasificacion.clases.find(c => c.intencion === lab.traza.intencion);
    assert(clasificacion.caracteristicas.every(c => Math.abs(c.tf * c.idf / c.norma - c.tfidf) < 1e-10));
    const maximo = Math.max(...clasificacion.clases.map(c => c.puntuacion));
    const sumaExp = clasificacion.clases.reduce((s, c) => s + Math.exp(c.puntuacion - maximo), 0);
    assert(Math.abs(Math.exp(predicha.puntuacion - maximo) / sumaExp - predicha.probabilidad) < 1e-10);
    assert(Math.abs(clasificacion.intercepto + clasificacion.suma_aportes - predicha.puntuacion) < 1e-9);
    assert(Math.abs(clasificacion.clases.reduce((s, c) => s + c.probabilidad, 0) - 1) < 1e-9);
    assert.deepEqual(lab.traza.busquedas.map(b => b.algoritmo), ["Greedy", "A*"]);
    assert(lab.traza.busquedas.every(b => b.explorados > 0 && b.estados.length > 0));
    assert(lab.traza.busquedas.every(b => b.pasos.some(p => p.generados.length && p.abierta.length && p.cerrada.length)));
    assert(lab.traza.busquedas.flatMap(b => b.pasos).every(p => p.nodo.f === p.nodo.g + p.nodo.h));
    assert(lab.traza.alternativas.some(a => a.reglas.includes("R1")));
    assert(Number.isFinite(lab.traza.seleccion.difusa.presupuesto.mamdani));
    assert(Number.isFinite(lab.traza.seleccion.difusa.tiempo.sugeno));

    await conChrome(async ({ ir, click, llenar, hasta, js, captura }) => {
        await ir("/login.html");
        await llenar("#email", (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"));
        await llenar("#password", password);
        await click("#btn-login");
        await hasta("location.pathname === '/admin.html'");
        await ir("/lia-lab.html");
        await llenar("#lab-mensaje", combinacion);
        await click("#lab-formulario button[type=submit]");
        await hasta("document.querySelector('#lab-traza').hidden === false");
        const traza = await js(`Object.fromEntries(['nlp','plan','utilidad','busqueda','difusa'].map(id => [id, JSON.parse(document.getElementById('lab-'+id).textContent)]))`);
        assert.equal(traza.plan.objetivo, lab.traza.objetivo);
        assert.equal(traza.nlp.intencion, lab.traza.intencion);
        assert.deepEqual(traza.utilidad.seleccion, lab.traza.seleccion);
        assert(traza.utilidad.alternativas.some(a => a.reglas.includes("R1") && !a.factible));
        assert.deepEqual(traza.busqueda.map(b => b.algoritmo), ["Greedy", "A*"]);
        assert.deepEqual(traza.difusa, lab.traza.seleccion.difusa);
        await hasta("document.querySelector('#lab-simulador [data-valores-difusos]') && document.querySelector('#lab-matriz td').style.backgroundColor");
        await hasta("document.querySelector('#lab-por-clase tbody tr') && document.querySelector('#lab-recorrido').textContent.includes('Softmax')");
        const comparacion = await js(`Array.from(document.querySelectorAll('#lab-recorrido [data-valores-difusos]'), n => JSON.parse(n.dataset.valoresDifusos))`);
        for (const [i, real] of Object.values(traza.difusa).filter(Boolean).entries()) {
            assert(Math.abs(comparacion[i].mamdani - real.mamdani) < 1e-10);
            assert(Math.abs(comparacion[i].sugeno - real.sugeno) < 1e-10);
        }
        const inicial = await js("document.querySelector('#lab-simulador [data-valores-difusos]').dataset.valoresDifusos");
        await llenar('#lab-simulador select', 'gaussiana');
        await llenar('#lab-simulador input[type=range]', '.78');
        assert.notEqual(await js("document.querySelector('#lab-simulador [data-valores-difusos]').dataset.valoresDifusos"), inicial);
        await llenar('[aria-label="Algoritmo de búsqueda"]', '1');
        await llenar('[aria-label="Iteración de búsqueda"]', '2');
        await hasta("document.querySelector('#lab-recorrido').textContent.includes('Iteración 2/')");
        await js("document.querySelectorAll('#lab-traza details').forEach(e => { e.open = true; }); document.querySelector('#lab-traza').scrollIntoView()");
        await captura("lia-laboratorio-objetivos.png");
    });
    await writeFile(path.join(salida, "lia-objetivos-utilidad.json"), JSON.stringify(evidencia, null, 2) + "\n");
    console.log(`${evidencia.length} turnos focalizados y traza comprobada en Chrome.`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
