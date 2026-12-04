const assert = require("node:assert/strict");
const { randomInt, randomUUID, createHash } = require("node:crypto");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { poolPromise, sql } = require("../../backend/src/config/database");
const { conChrome, base } = require("../e2e/chrome.cjs");

async function pedir(ruta, cuerpo, { method, sesion, cliente, reserva } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (sesion) headers.Authorization = `Bearer ${sesion}`;
    if (cliente) headers["X-Cliente-Token"] = cliente;
    if (reserva) headers["X-Reserva-Token"] = reserva;
    const res = await fetch(base + "/api/" + ruta, { method: method || (cuerpo ? "POST" : "GET"), headers,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(12000) });
    return { status: res.status, datos: await res.json() };
}

async function main() {
    assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
    assert.equal(process.env.DB_PORT, "14330");
    const pool = await poolPromise;
    const { recordsets } = await pool.request().query(`SELECT DB_NAME() AS base, descripcion_hero FROM dbo.configuracion;
        SELECT TOP (1) id_servicio FROM dbo.servicios WHERE nombre=N'Manicure clásica' AND estado=1;`);
    assert.deepEqual(recordsets[0][0], { base: "YulisaSpaDB", descripcion_hero: "Entorno de desarrollo" });
    const idServicio = recordsets[1][0].id_servicio;
    const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
    assert(password);
    const admin = (await pedir("usuarios/login", { email: (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), password })).datos.token;
    const trabajadora = (await pedir("usuarios/login", { email: (process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test"),
        password: process.env.YULISA_DEMO_WORKER_PASSWORD || password })).datos.token;
    assert(admin && trabajadora);
    const identificadores = [];
    const datosCliente = () => ({ dni: String(randomInt(96000000, 97000000)), nombres: "Prueba", apellidos: "Portal",
        email: `qa-portal-${randomUUID()}@example.test`, telefono: "000000012" });
    async function alta(persona, hora) {
        const cliente = await pedir("clientes", persona);
        assert.equal(cliente.status, 201);
        identificadores.push(cliente.datos.datos.id_cliente);
        const repetido = await pedir("clientes", persona);
        assert.equal(repetido.status, 200);
        assert.equal(repetido.datos.datos.id_cliente, cliente.datos.datos.id_cliente);
        const cita = await pedir("citas", { id_cliente: cliente.datos.datos.id_cliente, fecha: "2031-01-07", hora_inicio: hora,
            servicios: [{ id_servicio: idServicio, cantidad: 1 }], observaciones: "QA portal" }, { reserva: cliente.datos.datos.token_reserva });
        assert.equal(cita.status, 201);
        return { id: cliente.datos.datos.id_cliente, cita: cita.datos.datos.id_cita };
    }
    const emitir = (id, sesion = admin, presencial = true) => pedir("portal-cliente/codigos", { id_cliente: id, verificacion_presencial: presencial }, { sesion });
    const canje = (codigo, contacto) => pedir("portal-cliente/sesion", { codigo, contacto });
    try {
        const ana = datosCliente();
        const otra = datosCliente();
        const a = await alta(ana, "10:00");
        const b = await alta(otra, "11:00");
        assert.equal((await emitir(a.id, trabajadora)).status, 403);
        assert.equal((await emitir(a.id, admin, false)).status, 400);
        const code = await emitir(a.id);
        assert.equal(code.status, 201);
        const codigo = code.datos.codigo;
        const incorrecto = await canje(codigo, otra.email);
        const inexistente = await canje("A".repeat(22), otra.email);
        assert.deepEqual(incorrecto, inexistente);
        assert.equal(inexistente.status, 401);
        const intentos = await Promise.all([canje(codigo, ana.email), canje(codigo, ana.email)]);
        assert.deepEqual(intentos.map(r => r.status).sort(), [200, 401]);
        const token = intentos.find(r => r.status === 200).datos.token;
        const jwt = JSON.parse(Buffer.from(token.split(".")[1], "base64url"));
        assert.equal(jwt.exp - jwt.iat, 900);
        const consultadas = await pedir("portal-cliente/citas", null, { cliente: token });
        assert.deepEqual(consultadas.datos.datos.map(c => c.id_cita), [a.cita]);
        assert.deepEqual(Object.keys(consultadas.datos.datos[0]).sort(), ["estado", "fecha", "hora", "id_cita"]);
        assert.equal((await pedir("portal-cliente/citas", null, { cliente: "credencial-no-valida" })).status, 401);
        const cambio = (id, body) => pedir(`portal-cliente/citas/${id}`, body, { method: "PATCH", cliente: token });
        assert.equal((await cambio(b.cita, { accion: "cancelar" })).status, 404);
        assert.equal((await cambio(a.cita, { accion: "reprogramar", fecha: "2031-01-07", hora_inicio: "11:10" })).status, 409);
        assert.equal((await cambio(a.cita, { accion: "reprogramar", fecha: "2031-01-07", hora_inicio: "13:30" })).status, 200);
        const pregunta = { mensaje: "Quisiera ver mis citas", sesion: randomUUID() };
        const guiado = await pedir("lia/chat", pregunta);
        assert.match(guiado.datos.respuesta, /código/);
        assert.equal(guiado.datos.enlace.ruta, "mis-citas.html");
        assert.match((await pedir("lia/chat", pregunta, { cliente: token })).datos.respuesta, /acceso está verificado/);
        const expirado = await emitir(a.id);
        await pool.request().input("hash", sql.Binary(32), createHash("sha256").update(expirado.datos.codigo).digest())
            .query("UPDATE dbo.cliente_accesos SET vence_utc=DATEADD(SECOND,-1,SYSUTCDATETIME()) WHERE codigo_hash=@hash;");
        assert.deepEqual(await canje(expirado.datos.codigo, ana.email), inexistente);

        const telefono = (await emitir(a.id)).datos.codigo;
        await conChrome(async ({ ir, llenar, click, hasta, aceptarDialogos }) => {
            await ir("/mis-citas.html");
            await llenar("[name=contacto]", "+51 000 000 012");
            await llenar("[name=codigo]", telefono);
            await click("#verificar-cliente button");
            await hasta("document.querySelector('#portal-citas').textContent.includes('13:30')");
            assert.equal((await pedir("portal-cliente/citas", null, { cliente: token })).datos.datos[0].hora, "13:30");
            aceptarDialogos();
            await click('#portal-citas button[value="cancelar"]');
            await hasta("document.querySelector('#portal-citas').textContent.includes('CANCELADA')");
            await click("#salir-cliente");
            await hasta("document.querySelector('#portal-citas').children.length === 0");
        });
        if (process.argv.includes("--auditoria")) {
            const { datos } = await pedir(`citas/${a.cita}/auditoria`, null, { sesion: admin });
            assert.deepEqual(datos.datos.map(e => e.operacion), ["cancelacion", "reprogramacion", "creacion"]);
            assert.deepEqual(datos.datos.map(e => e.estado_posterior), ["CANCELADA", "PENDIENTE", "PENDIENTE"]);
            assert(datos.datos.every(e => e.id_actor === a.id && e.tipo_actor === "cliente"));
            assert.equal((await pedir(`citas/${a.cita}/auditoria`, null, { sesion: trabajadora })).status, 403);
            const permiso = await pool.request().input("actor", sql.Int, a.id).query(`
                SELECT operacion,origen FROM dbo.auditoria_citas WHERE id_actor=@actor AND tipo_actor='cliente'
                    AND operacion IN ('consulta_citas','acceso_citas');
                EXECUTE AS USER='yulisa_legacy';
                SELECT HAS_PERMS_BY_NAME('dbo.auditoria_citas','OBJECT','INSERT') escribir,
                    HAS_PERMS_BY_NAME('dbo.auditoria_citas','OBJECT','UPDATE') actualizar,
                    HAS_PERMS_BY_NAME('dbo.auditoria_citas','OBJECT','DELETE') borrar;
                REVERT;`);
            assert(permiso.recordsets[0].some(e => e.origen === "lia" && e.operacion === "acceso_citas"));
            assert(permiso.recordsets[0].some(e => e.origen === "portal" && e.operacion === "consulta_citas"));
            assert.deepEqual(permiso.recordsets[1][0], { escribir: 1, actualizar: 0, borrar: 0 });
            const salida = path.resolve(process.env.YULISA_QA_DIR || ".qa-local");
            await mkdir(salida, { recursive: true });
            await writeFile(path.join(salida, "auditoria-cita.json"), JSON.stringify({ idCita: a.cita, eventos: datos.datos }, null, 2));
            console.log("Auditoría: tres cambios persistidos, acceso de LÍA y portal, lectura solo por administración e inserción sin permiso de edición o borrado.");
        }
        console.log("Portal: alta idempotente, contacto por correo/teléfono, código vencido o reutilizado, permisos, citas propias, reprogramación, cancelación y LÍA verificados.");
    } finally {
        for (const id of identificadores) {
            await pool.request().input("id", sql.Int, id).query(`
                IF EXISTS (SELECT 1 FROM dbo.clientes WHERE id_cliente=@id AND email LIKE 'qa-portal-%@example.test') BEGIN
                    SET XACT_ABORT ON; BEGIN TRANSACTION;
                    DELETE FROM dbo.cliente_accesos WHERE id_cliente=@id;
                    DELETE d FROM dbo.cita_detalle d JOIN dbo.citas c ON c.id_cita=d.id_cita WHERE c.id_cliente=@id;
                    DELETE FROM dbo.citas WHERE id_cliente=@id AND observaciones='QA portal';
                    DELETE FROM dbo.clientes WHERE id_cliente=@id;
                    COMMIT;
                END;`);
        }
    }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => sql.close());
