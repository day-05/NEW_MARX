const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { sql, poolPromise } = require("../src/config/database");
const limpiarVoucherDemo = require("./limpiar-voucher-demo.cjs");

const base = process.env.YULISA_QA_URL || "http://127.0.0.1:3000";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jO2QAAAAASUVORK5CYII=", "base64");
const marca = "QA reserva " + randomUUID();
const resultados = [];

async function pedir(ruta, cuerpo, token, archivo, { method, sesion } = {}) {
    const headers = token ? { "X-Reserva-Token": token } : {};
    if (sesion) headers.Authorization = `Bearer ${sesion}`;
    let body;
    if (archivo) {
        body = new FormData();
        for (const [k, v] of Object.entries(cuerpo)) body.append(k, v);
        body.append("voucher", archivo, "sintetico.png");
    } else if (cuerpo) {
        body = JSON.stringify(cuerpo);
        headers["Content-Type"] = "application/json";
    }
    const r = await fetch(base + ruta, { method: method || (cuerpo ? "POST" : "GET"), headers, body });
    return { http: r.status, cuerpo: await r.json() };
}

function probar(nombre, obtenido, esperado) {
    assert.deepEqual(obtenido, esperado, nombre);
    resultados.push({ nombre, esperado, obtenido, aprobado: true });
    console.log("OK", nombre);
}

async function main() {
    assert.equal(process.env.DB_PORT, "14330", "Solo se permiten pruebas en el contenedor aislado.");
    const pool = await poolPromise;
    const datosDemo = await pool.request().query(`SELECT DB_NAME() AS base,
        (SELECT TOP 1 id_cliente FROM clientes WHERE dni='00000002' AND email='clienta@example.test') AS id,
        (SELECT TOP 1 id_servicio FROM servicios WHERE nombre=N'Manicure clásica' AND estado=1) AS servicio,
        (SELECT TOP 1 descripcion_hero FROM configuracion) AS marca;`);
    const demo = datosDemo.recordset[0];
    assert.equal(demo.base, "YulisaSpaDB");
    assert.equal(demo.marca, "Entorno de desarrollo");
    assert.ok(demo.id && demo.servicio);
    try {
        probar("DNI privado para visitantes", (await pedir("/api/clientes/dni/00000002")).http, 401);
        const datosCliente = { dni: "00000002", nombres: "Clienta", apellidos: "Demo", email: "clienta@example.test" };
        probar("Datos de cliente discordantes", (await pedir("/api/clientes", { ...datosCliente, email: "equivocado@example.test" })).http, 409);
        const cliente = await pedir("/api/clientes", datosCliente);
        probar("Validación de cliente existente", cliente.http, 200);
        probar("Respuesta de cliente limitada al enlace de reserva", Object.keys(cliente.cuerpo.datos).sort(), ["id_cliente", "token_reserva"]);
        const acceso = cliente.cuerpo.datos.token_reserva;
        const reserva = { id_cliente: demo.id, fecha: "2030-01-12", hora_inicio: "14:00",
            observaciones: marca, servicios: [{ id_servicio: demo.servicio, cantidad: 1 }] };
        probar("Cita sin autorización de cliente", (await pedir("/api/citas", reserva)).http, 403);
        probar("Cantidad cero rechazada", (await pedir("/api/citas/verificar-reserva", {
            ...reserva, servicios: [{ id_servicio: demo.servicio, cantidad: 0 }]
        })).http, 400);
        const peticiones = await Promise.all([
            pedir("/api/citas", reserva, acceso), pedir("/api/citas", reserva, acceso)
        ]);
        probar("Solo se registra una cita concurrente", peticiones.map((r) => r.http).sort(), [201, 409]);
        const creada = peticiones.find((r) => r.http === 201).cuerpo.datos;
        const fila = await pool.request().input("cita", sql.Int, creada.id_cita).query(`SELECT
            CONVERT(varchar(8), c.hora_fin) AS fin, d.precio_unitario
            FROM citas c JOIN cita_detalle d ON d.id_cita=c.id_cita WHERE c.id_cita=@cita;`);
        probar("Precio leído del catálogo y hora final persistida", fila.recordset[0], { fin: "14:35:00", precio_unitario: 30 });
        probar("Agenda ocupada después de guardar", (await pedir("/api/citas/verificar-reserva", reserva)).cuerpo.disponible, false);
        const pago = { id_cita: creada.id_cita, metodo_pago: "YAPE", monto: "20.00" };
        const imagen = new Blob([png], { type: "image/png" });
        probar("Adelanto sin autorización", (await pedir("/api/pagos", pago, null, imagen)).http, 403);
        probar("Adjunto inválido rechazado", (await pedir("/api/pagos", pago, creada.token_pago,
            new Blob(["texto ficticio"], { type: "text/plain" }))).http, 415);
        const comprobantes = await Promise.all([
            pedir("/api/pagos", pago, creada.token_pago, imagen), pedir("/api/pagos", pago, creada.token_pago, imagen)
        ]);
        probar("Solo se registra un adelanto concurrente", comprobantes.map((r) => r.http).sort(), [201, 409]);
        const idPago = comprobantes.find(r => r.http === 201).cuerpo.datos.id_pago;
        const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
        const admin = (await pedir("/api/usuarios/login", { email: (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), password })).cuerpo.token;
        const trabajadora = (await pedir("/api/usuarios/login", { email: (process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test"),
            password: process.env.YULISA_DEMO_WORKER_PASSWORD || password })).cuerpo.token;
        assert.ok(admin && trabajadora && idPago);
        const ruta = `/api/citas/${creada.id_cita}/agenda`;
        const mover = { accion: "reprogramar", fecha: "2030-01-10", hora_inicio: "11:10" };
        const patch = (datos, sesion) => pedir(ruta, datos, null, null, { method: "PATCH", sesion });
        probar("Detalle ajeno requiere sesión", (await pedir(`/api/citas/${creada.id_cita}/detalle`)).http, 401);
        probar("Una trabajadora no puede cambiar la cita ajena", (await patch(mover, trabajadora)).http, 403);
        probar("La clienta sin sesión de equipo no puede cancelar por identificador", (await patch({ accion: "cancelar" })).http, 401);
        probar("Reprogramación detecta el cruce", (await patch(mover, admin)).http, 409);
        probar("Reprogramación al turno disponible", (await patch({ ...mover, hora_inicio: "15:30" }, admin)).http, 200);
        const nuevoTurno = { ...reserva, fecha: mover.fecha, hora_inicio: "15:30" };
        const { recordset: [personal] } = await pool.request()
            .input("email", sql.VarChar(150), process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test")
            .query(`SELECT TOP (1) t.id_trabajador FROM dbo.trabajadores t
                JOIN dbo.usuarios u ON u.id_usuario=t.id_usuario WHERE u.email=@email;`);
        probar("Consulta por servicio y colaboradora activa", (await pedir("/api/citas/verificar-reserva", { ...nuevoTurno,
            id_trabajador: personal.id_trabajador })).cuerpo.disponible, false);
        probar("Colaborador inexistente no tiene disponibilidad", (await pedir("/api/citas/verificar-reserva", { ...nuevoTurno,
            id_trabajador: 2147483647 })).http, 400);
        probar("Turno anterior liberado", (await pedir("/api/citas/verificar-reserva", reserva)).cuerpo.disponible, true);
        probar("Turno nuevo ocupado", (await pedir("/api/citas/verificar-reserva", nuevoTurno)).cuerpo.disponible, false);
        probar("Cancelación administrativa", (await patch({ accion: "cancelar" }, admin)).cuerpo.datos.estado, "CANCELADA");
        probar("Cancelación libera la agenda", (await pedir("/api/citas/verificar-reserva", nuevoTurno)).cuerpo.disponible, true);
        probar("Aprobar un adelanto no reactiva una cita cancelada", (await pedir(`/api/pagos/${idPago}/aprobar`, {}, null, null, { method: "PUT", sesion: admin })).http, 404);
    } finally {
        const limpieza = await pool.request().input("marca", sql.VarChar(500), marca).query(`
            SET XACT_ABORT ON;
            BEGIN TRAN;
            DELETE p OUTPUT DELETED.voucher_url FROM pagos p JOIN citas c ON c.id_cita=p.id_cita WHERE c.observaciones=@marca;
            DELETE d FROM cita_detalle d JOIN citas c ON c.id_cita=d.id_cita WHERE c.observaciones=@marca;
            DELETE FROM citas WHERE observaciones=@marca;
            COMMIT;`);
        for (const { voucher_url } of limpieza.recordset || []) await limpiarVoucherDemo(voucher_url);
    }
    const salida = path.resolve(process.env.YULISA_QA_DIR || path.join(__dirname, "../../.qa-local"));
    const evidencia = path.join(salida, "reservas-api.json");
    await fs.mkdir(salida, { recursive: true });
    await fs.writeFile(evidencia, JSON.stringify(resultados, null, 2) + "\n");
    console.log(`${resultados.length} comprobaciones de reservas y adelantos. Datos y archivos de prueba retirados.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => sql.close());
