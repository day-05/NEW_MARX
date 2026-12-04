const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

const base = process.env.YULISA_QA_URL || "http://127.0.0.1:3090";
const evidencia = [];

async function pedir(ruta, body) {
    const r = await fetch(base + ruta, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10000) });
    const servicio = r.headers.get("x-yulisa-servicio");
    evidencia.push({ ruta, estado: r.status, servicio });
    return { estado: r.status, servicio, datos: await r.json() };
}

async function main() {
    assert(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
    assert.equal((await pedir("/api/configuracion")).datos.descripcion_hero, "Entorno de desarrollo");
    const alta = await pedir("/api/clientes", {});
    assert.equal(alta.estado, 400);
    assert.equal(alta.servicio, "clientes-service");
    const acceso = await pedir("/api/portal-cliente/sesion", {});
    assert.equal(acceso.estado, 401);
    assert.equal(acceso.servicio, "clientes-service");
    if (!process.argv.includes("--solo-clientes")) {
        const portal = await pedir("/api/portal-cliente/citas");
        assert.equal(portal.estado, 401);
        assert.equal(portal.servicio, "agenda-service");
        const catalogo = await pedir("/api/servicios");
        const servicio = catalogo.datos.datos.find(s => s.nombre === "Manicure clásica");
        assert(servicio?.id_servicio);
        const turno = { fecha: "2030-01-10", hora_inicio: "11:00", servicios: [{ id_servicio: servicio.id_servicio, cantidad: 1 }] };
        const ocupado = await pedir("/api/citas/verificar-reserva", turno);
        const libre = await pedir("/api/citas/verificar-reserva", { ...turno, hora_inicio: "13:30" });
        assert.equal(ocupado.servicio, "agenda-service");
        assert.equal(libre.servicio, "agenda-service");
        assert.equal(ocupado.datos.disponible, false);
        assert.equal(libre.datos.disponible, true);
        const chat = await pedir("/api/lia/chat", { mensaje: "Quiero reservar manicure clásica el 10/01/2030 a las 13:30", sesion: randomUUID() });
        assert.equal(chat.estado, 200);
        assert.match(chat.datos.enlace?.ruta || "", /^reservar\.html\?fecha=2030-01-10&hora=13%3A30&servicios=/);
    }
    const carpeta = path.resolve(process.env.YULISA_QA_DIR || ".qa-local");
    await mkdir(carpeta, { recursive: true });
    const archivo = process.argv.includes("--solo-clientes") ? "servicio-clientes.json" : "servicios-clientes-agenda.json";
    await writeFile(path.join(carpeta, archivo), JSON.stringify(evidencia, null, 2) + "\n");
    console.log(`${evidencia.length} respuestas de enrutamiento verificadas en la demostración.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
