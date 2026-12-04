const { mkdir, readFile, writeFile } = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const path = require("node:path");
const assert = require("node:assert/strict");

const base = new URL(process.env.YULISA_QA_URL || "http://127.0.0.1:3090");
const salida = path.resolve(process.env.YULISA_QA_DIR || ".qa-local");
const normalizar = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const frase = (texto) => (r) => normalizar(r.respuesta).includes(normalizar(texto));
const ruta = (prefix) => (r) => r.enlace?.ruta.startsWith(prefix);
const monto = (valor) => (r) => r.respuesta.replaceAll(",", ".").includes("S/ " + Number(valor).toFixed(2));
const todas = (...reglas) => (r) => reglas.every((f) => f(r));
const cualquiera = (...reglas) => (r) => reglas.some((f) => f(r));

async function pedir(endpoint, init) {
    const res = await fetch(new URL(endpoint, base), { ...init, signal: AbortSignal.timeout(8500) });
    return { http: res.status, cuerpo: await res.json() };
}

async function compararEntrenamiento() {
    const grupos = [];
    for (const nombre of ["intenciones.json", "intenciones-v2.json", "intenciones-v3.json"]) {
        const fuente = JSON.parse(await readFile(path.join("lia-service", nombre), "utf8"));
        grupos.push(...Object.values(fuente).flatMap((v) => Array.isArray(v) ? v : v.entrenamiento || []));
    }
    return new Set(grupos.map(normalizar));
}

async function main() {
    assert(["127.0.0.1", "localhost"].includes(base.hostname), "Solo se admite el entorno local.");
    assert.equal((await pedir("/api/configuracion")).cuerpo.descripcion_hero, "Entorno de desarrollo");
    const servicios = (await pedir("/api/servicios")).cuerpo.datos;
    const productos = (await pedir("/api/tienda/productos")).cuerpo.datos;
    const entrenamiento = await compararEntrenamiento();
    const casos = servicios.map((s) => {
        const mencionarPrecio = s.modalidad_precio === "COTIZACION" ? frase("Previa cotización")
            : s.modalidad_precio === "DESDE" ? todas(monto(s.precio_desde), cualquiera(frase("referencial"), frase("desde")))
                : monto(s.precio);
        return [`Estoy comparando opciones del estudio. ¿Qué precio figura para ${s.nombre} en el catálogo?`,
            `Nombre y modalidad ${s.modalidad_precio} según catálogo`, todas(frase(s.nombre), mencionarPrecio)];
    });
    for (const p of productos) {
        const verificar = p.disponible
            ? todas(frase(p.nombre), monto(p.precio))
            : cualquiera(frase("existencias"), frase("agotado"), frase("sin stock"));
        casos.push([`Estoy revisando los productos de la tienda. ¿Qué precio figura para ${p.nombre}?`,
            p.disponible ? "Nombre y precio publicados" : "Indicar falta de stock", verificar]);
    }
    casos.push(
        ["Indícame dónde retomo mi bolsa de compras desde aquí", "Enlace a la bolsa", ruta("tienda.html?bolsa=1")],
        ["Perdí de vista el carrito que armé recién", "Enlace a la bolsa", ruta("tienda.html?bolsa=1")],
        ["¿De qué forma puedo seguir el estado de mi pedido del estudio?", "Seguimiento y clave", todas(ruta("seguimiento.html"), frase("clave privada"))],
        ["¿Dónde registro el pago después de mirar la disponibilidad?", "Explicación del flujo de pago", cualquiera(frase("pago"), frase("adelanto"))],
        ["¿Podrías orientarme para reprogramar mi turno ya registrado?", "Derivación para reprogramar", cualquiera(frase("contacta"), frase("equipo"))],
        ["¿Qué clima hará al mediodía durante el partido?", "Límite de dominio", frase("tratamientos")],
        ["¿Qué opción para el cabello alcanzaría con un presupuesto total de S/ 1.50?", "Presupuesto insuficiente", frase("presupuesto")],
        ["¿Se puede elegir un servicio de una duración de 5 minutos para manicure con S/ 200?", "Tiempo insuficiente", frase("tiempo")],
        ["Avísame si la manicure clásica está libre el 10/01/2030 a las 11:00", "Turno ficticio ocupado", frase("cruce")],
        ["Avísame si la manicure clásica está libre el 10/01/2030 a las 13:30", "Disponibilidad sin confirmación de cita", todas(frase("disponibilidad"), ruta("reservar.html?"))]
    );
    const dialogos = [
        ["Quisiera empezar una reserva para manicure clásica en el estudio", "10/01/2030 a las 13:30", frase("fecha"), ruta("reservar.html?")],
        ["¿Puedes revisar el hueco de manicure clásica en agenda?", "10/01/2030 a las 11:00", frase("fecha"), frase("cruce")],
        ["Consulta el turno de manicure clásica el 10/01/2030 a las 11:00", "Mejor a las 13:30", frase("cruce"), ruta("reservar.html?")],
        ["¿Cuánto cuesta la manicure clásica de su catálogo?", "¿Y cuánto demora la aplicación?", monto(30), frase("35 min")],
        ["Cotízame el diseño personalizado de cejas que tienen listado", "¿Cuánto tarda?", monto(40), frase("30 min")],
        ["Primero quiero saber cuánto cuesta el lifting de pestañas con tinte", "¿Y la duración del tratamiento?", monto(125), frase("65 min")],
        ["¿Es definitivo el precio de Microblading que publicaron?", "Quiero agendar Microblading mañana a las 15:00", frase("referencial"), frase("evaluación")],
        ["¿Cuál es el precio de Hybrid Brows en el catálogo de servicios?", "Quisiera reservar Hybrid Brows mañana a las 10:00", frase("cotización"), frase("evaluación")],
        ["Busco el horario con manicure clásica para las 23:30", "Mejor a las 15:30 del 10/01/2030", frase("horario"), ruta("reservar.html?")],
        ["Agenda diseño personalizado de cejas para el 10/01/2030", "Me iría bien a las 16:30", frase("hora"), ruta("reservar.html?")],
        ["¿Tienen Shampoo suave para comprar en la tienda del estudio?", "En realidad necesito dos unidades", frase("Shampoo suave"), monto(56)],
        ["Me interesa el Gel limpiador facial que aparece en la tienda", "¿Dónde retomo mi bolsa?", frase("Gel limpiador facial"), ruta("tienda.html?bolsa=1")],
        ["Quiero saber si puedo comprar el Rizador de pestañas de la tienda", "Indícame cómo miro el seguimiento de mi pedido", frase("existencias"), ruta("seguimiento.html")],
        ["Recomienda dos conjuntos para cabello y uñas con máximo S/ 90", "Ya no quiero ese precio. Poco presupuesto, S/ 5", frase("presupuesto"), frase("presupuesto")],
        ["Recomiéndame tratamientos de cabello con S/ 60 y máximo 45 minutos", "¿Qué me sugeriste?", frase("presupuesto"), frase("te recomendé")],
        ["Quisiera revisar los tratamientos de uñas que tienen", "Específicamente para los pies", frase("manicure"), frase("pedicure")],
        ["¿Cómo puedo ver el pedido que ya hice en la tienda?", "¿Dónde está la bolsa?", ruta("seguimiento.html"), ruta("tienda.html?bolsa=1")],
        ["Quiero reservar el maquillaje para novias", "Intentemos una cita de manicure clásica", frase("evaluación"), frase("fecha")],
        ["Quiero agendar solo manicure clásica", "Olvida todo y empecemos de nuevo", frase("fecha"), frase("hola")],
        ["Ayúdame con un turno para el diseño de cejas", "Para el 10/01/2030 a las 15:40", frase("fecha"), ruta("reservar.html?")]
    ];

    const resultados = [];
    async function turno(sesion, grupo, mensaje, esperado, valida) {
        const inicio = performance.now();
        const { http, cuerpo } = await pedir("/api/lia/chat", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sesion, mensaje })
        });
        const aprobado = http === 200 && typeof cuerpo.respuesta === "string" && valida(cuerpo);
        resultados.push({
            grupo, mensaje, esperado, http, respuesta: cuerpo.respuesta ?? cuerpo.mensaje,
            enlace: cuerpo.enlace?.ruta || null, aprobado, conocido_en_entrenamiento: entrenamiento.has(normalizar(mensaje)),
            ms: Math.round(performance.now() - inicio)
        });
    }

    const aislados = casos.filter(([mensaje]) => !entrenamiento.has(normalizar(mensaje)));
    for (const [indice, [mensaje, esperado, validar]] of aislados.entries()) {
        await turno(randomUUID(), "consulta-" + (indice + 1), mensaje, esperado, validar);
    }
    for (const [indice, [primero, despues, validaPrimero, validaDespues]] of dialogos.entries()) {
        const sesion = randomUUID(), grupo = "dialogo-" + (indice + 1);
        await turno(sesion, grupo, primero, "Resolver la primera intención y conservar su contexto", validaPrimero);
        await turno(sesion, grupo, despues, "Resolver el seguimiento con el contexto de la sesión", validaDespues);
    }
    const aprobadas = resultados.filter((r) => r.aprobado).length;
    const resumen = {
        consultas_aisladas: aislados.length, dialogos: dialogos.length, turnos: resultados.length,
        aprobados: aprobadas, fallidos: resultados.length - aprobadas,
        dialogos_aprobados: dialogos.filter((_, i) => resultados.filter((r) => r.grupo === "dialogo-" + (i + 1)).every((r) => r.aprobado)).length,
        turnos_con_texto_de_entrenamiento: resultados.filter((r) => r.conocido_en_entrenamiento).length
    };
    await mkdir(salida, { recursive: true });
    await writeFile(path.join(salida, "lia-recepcion.json"), JSON.stringify({ resumen, resultados }, null, 2) + "\n");
    const columnas = Object.keys(resultados[0]);
    const csv = (fila) => fila.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(",");
    await writeFile(path.join(salida, "lia-recepcion.csv"), [csv(columnas), ...resultados.map((r) => csv(columnas.map((c) => r[c])))].join("\n") + "\n");
    console.log(JSON.stringify(resumen));
    if (resumen.fallidos || resumen.consultas_aisladas < 100) process.exitCode = 1;
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
