const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { randomBytes, randomUUID } = require("node:crypto");
const express = require("express");
const { sql, poolPromise } = require("../src/config/database");
const { crearToken } = require("../src/utils/auth");
const { crearRepositorioTienda } = require("../src/repositories/tienda.repository");
const { crearRutasPedidos } = require("../src/routes/tienda-pedidos.routes");
const { router: catalogo } = require("../src/routes/tienda.routes");
const { crearArchivosTienda } = require("../src/utils/tienda-archivos");

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jO2QAAAAASUVORK5CYII=", "base64");
const secreto = () => randomBytes(32).toString("hex");
const marca = "QA TIENDA " + randomBytes(4).toString("hex");

async function main() {
    assert.equal(process.env.DB_PORT, "14330", "Solo se permiten pruebas en el contenedor aislado.");
    const pool = await poolPromise;
    const { recordset: [base] } = await pool.request().query(`
        SELECT DB_NAME() AS nombre,
            CASE WHEN EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
                AND EXISTS (SELECT 1 FROM dbo.clientes WHERE email = 'clienta@example.test' AND dni = '00000002')
            THEN 1 ELSE 0 END AS demo;
    `);
    assert.equal(base.nombre, "YulisaSpaDB");
    assert.equal(base.demo, 1, "La prueba requiere los registros de la base de demostración.");
    const sesiones = (await pool.request().query(`
        SELECT u.id_usuario,u.id_rol FROM dbo.usuarios u
        LEFT JOIN dbo.trabajadores t ON t.id_usuario=u.id_usuario
        WHERE u.estado=1 AND (u.id_rol=1 OR (u.id_rol=2 AND t.estado=1));
    `)).recordset;
    const admin = "Bearer " + crearToken(sesiones.find((u) => u.id_rol === 1));
    const staff = "Bearer " + crearToken(sesiones.find((u) => u.id_rol === 2));
    const reservasSQL = `SELECT (SELECT COUNT(*) FROM dbo.tienda_pedidos) pedidos,
        (SELECT COUNT(*) FROM dbo.tienda_pagos) pagos,(SELECT COUNT(*) FROM dbo.tienda_boletas) boletas,
        (SELECT COUNT(*) FROM dbo.clientes) clientes,(SELECT COUNT(*) FROM dbo.productos) productos,
        (SELECT COUNT(*) FROM dbo.producto_categorias) categorias,(SELECT COUNT(*) FROM dbo.movimientos_inventario) movimientos;`;
    const antes = (await pool.request().query(reservasSQL)).recordset[0];

    const carpeta = await fs.mkdtemp(path.join(os.tmpdir(), "yulisa-tienda-qa-"));
    const tx = new sql.Transaction(pool);
    await tx.begin();
    const sqlPrueba = (instruccion) => tx.request().query(instruccion);
    const repositorio = crearRepositorioTienda({
        base: async () => tx,
        transaccion: async (conexion, op) => {
            await conexion.request().query("SAVE TRANSACTION tienda_paso;");
            try { return await op(conexion); }
            catch (error) {
                await conexion.request().query("ROLLBACK TRANSACTION tienda_paso;");
                throw error;
            }
        }
    });
    const app = express();
    app.use(express.json());
    app.use("/api/tienda", catalogo, crearRutasPedidos(repositorio, crearArchivosTienda(carpeta)));
    const server = await new Promise((resolve) => {
        const instancia = app.listen(0, "127.0.0.1", () => resolve(instancia));
    });
    const url = "http://127.0.0.1:" + server.address().port + "/api/tienda/";
    let producto;
    try {
        const ventasBase = await repositorio.indicadores();
        const recomendaciones = await (await fetch(url + "recomendaciones?presupuesto=15")).json();
        assert(recomendaciones.ok && recomendaciones.datos.every((p) => p.precio <= 15 && p.disponible && !("stock" in p)));
        producto = (await tx.request().input("nombre", sql.VarChar(150), marca).query(`
            INSERT dbo.productos(nombre,descripcion,precio,stock,estado,fecha_registro)
            OUTPUT INSERTED.id_producto VALUES(@nombre,'Muestra temporal de QA',12.5,4,1,SYSDATETIME());
        `)).recordset[0].id_producto;
        const dni = String(90000000 + randomBytes(3).readUIntBE(0, 3) % 10000000);
        const contacto = { dni, nombres: marca, apellidos: "TEMPORAL", telefono: "900000000", email: "tienda-qa@example.test" };
        const nuevo = () => ({
            clave: secreto(), idempotencia: randomUUID(),
            datos: { consentimiento: true, contacto, productos: [{ id_producto: producto, cantidad: 1 }], total: 12.5 }
        });
        const pedir = async (ruta, esperado, { metodo = "GET", token, clave, id, datos, multipart } = {}) => {
            const headers = {};
            if (token) headers.Authorization = token;
            if (clave) headers["X-Tienda-Clave"] = clave;
            if (id) headers["Idempotency-Key"] = id;
            if (datos) headers["Content-Type"] = "application/json";
            const res = await fetch(url + ruta, {
                method: metodo, headers, body: datos ? JSON.stringify(datos) : multipart
            });
            const contenido = (res.headers.get("content-type") || "").includes("application/json") ?
                await res.json() : Buffer.from(await res.arrayBuffer());
            assert.equal(res.status, esperado, metodo + " " + ruta + " " + (contenido.mensaje || ""));
            return contenido.datos ?? contenido;
        };
        const comprar = (intento, status) => pedir("pedidos", status, {
            metodo: "POST", clave: intento.clave, id: intento.idempotencia, datos: intento.datos
        });
        const inventario = async () => (await tx.request().input("id", sql.Int, producto).query(
            "SELECT stock FROM dbo.productos WHERE id_producto=@id;"
        )).recordset[0].stock;
        const accion = (num, sufijo, status, datos, token = admin) =>
            pedir("gestion/pedidos/" + num + "/" + sufijo, status, { metodo: "PATCH", token, datos });
        const detalle = (num) => pedir("gestion/pedidos/" + num, 200, { token: admin });
        const foto = (campo, bytes = png) => {
            const form = new FormData();
            form.append(campo, new Blob([bytes], { type: "image/png" }), "QA-transitorio.png");
            return form;
        };
        const enviar = (num, intento, status, archivo = png, id = randomUUID()) =>
            pedir("pedidos/" + num + "/comprobante", status, {
                metodo: "POST", clave: intento.clave, id, multipart: foto("comprobante", archivo)
            });
        const movimientos = (num) => tx.request().input("numero", sql.VarChar(30), num).query(`
            SELECT m.tipo_movimiento tipo,COUNT(*) cantidad FROM dbo.movimientos_inventario m
            JOIN dbo.tienda_pedidos p ON p.id_pedido=m.id_pedido WHERE p.numero=@numero GROUP BY m.tipo_movimiento ORDER BY tipo;
        `).then((r) => r.recordset);

        assert.equal((await pedir("yape", 200)).habilitado, false);
        await comprar(nuevo(), 409);
        await pedir("gestion/pedidos", 401);
        await pedir("gestion/pedidos", 403, { token: staff });
        await pedir("gestion/indicadores", 403, { token: staff });
        const qr = foto("qr");
        qr.append("numero", "900000000");
        qr.append("titular", "Cuenta temporal de QA");
        await pedir("gestion/yape", 403, { token: staff, metodo: "PUT", multipart: qr });
        await pedir("gestion/yape", 200, { token: admin, metodo: "PUT", multipart: qr });
        assert.equal((await pedir("yape", 200)).habilitado, true);
        assert.deepEqual(await pedir("yape/qr", 200), png);

        const c = await pedir("gestion/categorias", 201, { token: admin, metodo: "POST", datos: { nombre: marca, activa: true } });
        await pedir("gestion/categorias/" + c.id_categoria, 200, { token: admin, metodo: "PUT", datos: { nombre: marca, activa: false } });
        assert.equal((await pedir("gestion/categorias", 200, { token: admin })).find((cat) => cat.id_categoria === c.id_categoria).activa, false);

        const manipulado = nuevo();
        manipulado.datos.total = 0.01;
        await comprar(manipulado, 409);
        const agotado = nuevo();
        agotado.datos.productos[0].cantidad = 5;
        agotado.datos.total = 62.5;
        await comprar(agotado, 409);
        assert.equal(await inventario(), 4);

        const uno = nuevo();
        const primera = await comprar(uno, 201);
        assert.equal(primera.total, 12.5);
        assert.deepEqual(await comprar(uno, 200), primera);
        assert.equal(await inventario(), 3);
        await pedir("pedidos/" + primera.numero, 404, { clave: secreto() });
        const rastreo = await pedir("pedidos/" + primera.numero, 200, { clave: uno.clave });
        assert.equal(rastreo.numero, primera.numero);
        assert(!("contacto" in rastreo) && !("pagos" in rastreo));
        await accion(primera.numero, "estado", 403, { estado: "CANCELADO", motivo: "QA" }, staff);
        await accion(primera.numero, "estado", 409, { estado: "ENTREGADO" });
        await enviar(primera.numero, uno, 415, Buffer.from("archivo no valido"));

        const envio = randomUUID();
        assert.equal((await enviar(primera.numero, uno, 200, png, envio)).estado, "PENDIENTE_VALIDACION");
        assert.equal((await enviar(primera.numero, uno, 200, png, envio)).estado, "PENDIENTE_VALIDACION");
        await enviar(primera.numero, uno, 409);
        assert.equal((await detalle(primera.numero)).pagos.length, 1);
        const pago1 = (await detalle(primera.numero)).pagos[0].id_pago;
        const comprobante = "gestion/pedidos/" + primera.numero + "/pagos/" + pago1 + "/comprobante";
        await pedir(comprobante, 401);
        await pedir(comprobante, 403, { token: staff });
        assert.deepEqual(await pedir(comprobante, 200, { token: admin }), png);
        assert.equal((await accion(primera.numero, "pagos/" + pago1, 200, { aprobar: true, referencia: "QA-OPERACION-123" })).boleta.estado, "EMITIDA");
        await accion(primera.numero, "pagos/" + pago1, 409, { aprobar: true, referencia: "QA-OPERACION-123" });

        const dos = nuevo();
        const segunda = await comprar(dos, 201);
        await enviar(segunda.numero, dos, 409, png);
        const otroPNG = Buffer.concat([png, Buffer.from("QA 2")]);
        await enviar(segunda.numero, dos, 200, otroPNG);
        const pago2 = (await detalle(segunda.numero)).pagos[0].id_pago;
        await accion(segunda.numero, "pagos/" + pago2, 409, { aprobar: true, referencia: "QA-OPERACION-123" });
        assert.equal((await detalle(segunda.numero)).estado, "PENDIENTE_VALIDACION");
        assert.equal((await accion(segunda.numero, "pagos/" + pago2, 200, { aprobar: false, observacion: "QA sin transferencia" })).estado, "PENDIENTE_PAGO");
        const antesCancelar = await inventario();
        await accion(segunda.numero, "estado", 200, { estado: "CANCELADO", motivo: "QA sin transferencia" });
        await accion(segunda.numero, "estado", 200, { estado: "CANCELADO", motivo: "QA repetir" });
        assert.equal(await inventario(), antesCancelar + 1);
        assert.deepEqual(await movimientos(segunda.numero), [{ tipo: "ENTRADA", cantidad: 1 }, { tipo: "SALIDA", cantidad: 1 }]);

        const ventas = await pedir("gestion/indicadores", 200, { token: admin });
        assert.equal(ventas.ventas_mes, ventasBase.ventas_mes + 12.5);
        assert.equal(ventas.boletas_mes, ventasBase.boletas_mes + 1);
        await accion(primera.numero, "estado", 409, { estado: "CANCELADO", motivo: "QA falta devolución" });
        const cancelado = await accion(primera.numero, "estado", 200, { estado: "CANCELADO", motivo: "QA devolución", reembolso: "QA-DEVOLUCION" });
        assert.equal(cancelado.boleta.estado, "ANULADA");
        assert.equal(await inventario(), 4);
        assert.equal((await pedir("gestion/indicadores", 200, { token: admin })).ventas_mes, ventasBase.ventas_mes);

        const tres = nuevo();
        const tercera = await comprar(tres, 201);
        await enviar(tercera.numero, tres, 200, Buffer.concat([png, Buffer.from("QA 3")]));
        const pago3 = (await detalle(tercera.numero)).pagos[0].id_pago;
        await accion(tercera.numero, "pagos/" + pago3, 200, { aprobar: true, referencia: "QA-OPERACION-345" });
        assert.equal((await accion(tercera.numero, "estado", 200, { estado: "PREPARACION" })).estado, "PREPARACION");
        assert.equal((await accion(tercera.numero, "estado", 200, { estado: "LISTO_RECOJO" })).estado, "LISTO_RECOJO");
        assert.equal((await accion(tercera.numero, "estado", 200, { estado: "ENTREGADO" })).estado, "ENTREGADO");
        await accion(tercera.numero, "estado", 409, { estado: "CANCELADO", motivo: "QA ya entregado", reembolso: "QA-DEVOLUCION" });

        const cuatro = nuevo();
        const cuarta = await comprar(cuatro, 201);
        await tx.request().input("numero", sql.VarChar(30), cuarta.numero).query(`
            UPDATE dbo.tienda_pedidos SET vence_pago_utc=DATEADD(MINUTE,-1,SYSUTCDATETIME()) WHERE numero=@numero;
        `);
        assert.equal((await pedir("pedidos/" + cuarta.numero, 200, { clave: cuatro.clave })).estado, "CANCELADO");
        assert.equal(await inventario(), 3);
        assert.deepEqual(await movimientos(cuarta.numero), [{ tipo: "ENTRADA", cantidad: 1 }, { tipo: "SALIDA", cantidad: 1 }]);
        await pedir("gestion/yape", 200, { token: admin, metodo: "DELETE" });
        await pedir("yape/qr", 404);
        await comprar(nuevo(), 409);
        const practica = nuevo();
        practica.datos.modo = "demo";
        practica.datos.productos[0].cantidad = 20;
        practica.datos.total = 250;
        const pedidoDemo = await comprar(practica, 201);
        assert.equal(pedidoDemo.modo, "demo");
        assert.match(pedidoDemo.numero, /^D-/);
        assert.equal(await inventario(), 3);
        const otraPractica = nuevo();
        otraPractica.datos.modo = "demo";
        await comprar(otraPractica, 409);
        const rutaDemo = "pedidos/" + pedidoDemo.numero + "/comprobante-demo";
        await pedir(rutaDemo, 200, { metodo: "POST", clave: practica.clave, id: randomUUID() });
        let idDemo = (await detalle(pedidoDemo.numero)).pagos[0].id_pago;
        await accion(pedidoDemo.numero, "pagos/" + idDemo, 200, { aprobar: false, observacion: "QA: muestra rechazada" });
        const rechazo = await pedir("pedidos/" + pedidoDemo.numero, 200, { clave: practica.clave });
        assert.equal(rechazo.rechazo, "QA: muestra rechazada");
        assert(rechazo.historial.some((e) => e.estado === "PAGO_RECHAZADO"));
        await pedir(rutaDemo, 200, { metodo: "POST", clave: practica.clave, id: randomUUID() });
        idDemo = (await detalle(pedidoDemo.numero)).pagos[0].id_pago;
        const demoAprobado = await accion(pedidoDemo.numero, "pagos/" + idDemo, 200, { aprobar: true });
        assert.match(demoAprobado.boleta.numero_boleta, /^BD-/);
        assert.equal((await pedir("gestion/indicadores", 200, { token: admin })).ventas_mes, ventasBase.ventas_mes + 12.5);
        assert.ok((await pedir("gestion/pedidos?modo=demo&estado=PAGADO&q="+pedidoDemo.numero, 200, { token: admin })).some((p) => p.numero === pedidoDemo.numero));
        assert(!(await pedir("gestion/pedidos?modo=real", 200, { token: admin })).some((p) => p.numero === pedidoDemo.numero));
        assert.equal((await accion(pedidoDemo.numero, "estado", 200, { estado: "CANCELADO", motivo: "QA" })).estado, "CANCELADO");
        assert.deepEqual(await movimientos(pedidoDemo.numero), []);
        assert.equal(await inventario(), 3);
        assert.equal((await sqlPrueba("SELECT COUNT(*) total FROM dbo.tienda_pedidos;")).recordset[0].total, antes.pedidos + 5);
        console.log("API y SQL: roles, Yape, stock, precios, idempotencia, rechazo, aprobación, reembolso, vencimiento e indicadores verificados.");
    } finally {
        server.closeAllConnections();
        server.close();
        await tx.rollback();
        const despues = (await pool.request().query(reservasSQL)).recordset[0];
        assert.deepEqual(despues, antes, "Los conteos deben volver al estado previo.");
        if (producto) {
            const { recordset } = await pool.request().input("id", sql.Int, producto).query("SELECT id_producto FROM dbo.productos WHERE id_producto=@id;");
            assert.equal(recordset.length, 0);
        }
        const medios = path.join(carpeta, "comprobantes");
        const temporales = await fs.readdir(medios).catch(() => []);
        for (const archivo of temporales) await fs.unlink(path.join(medios, archivo));
        if (temporales.length) await fs.rmdir(medios);
        await fs.unlink(path.join(carpeta, "yape.json")).catch(() => {});
        await fs.rmdir(carpeta);
        await pool.close();
        console.log("Rollback verificado. Sin pedidos, pagos ni archivos de prueba persistentes.");
    }
}

main().catch((error) => { console.error(error.message); process.exit(1); });
