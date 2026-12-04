const { createHash, randomBytes, timingSafeEqual } = require("node:crypto");
const { sql, poolPromise } = require("../config/database");

const texto = (n) => sql.NVarChar(n);
const codigo = (n) => sql.VarChar(n);
const plazoPago = 30;
const unidadesDemo = 20;
const esDemo = (numero) => numero.startsWith("D-");
const clienteDemo = { dni: "00000000", nombres: "Clienta", apellidos: "Demostración", telefono: "000000000", email: null };
const huella = (valor) => createHash("sha256").update(valor).digest();
const centavos = (valor) => Math.round(Number(valor) * 100);
const estadoError = (mensaje, status = 409) => Object.assign(new Error(mensaje), { status });

async function consulta(base, instruccion, parametros = {}) {
    const peticion = base.request();
    for (const [nombre, [tipo, valor]] of Object.entries(parametros)) peticion.input(nombre, tipo, valor);
    return (await peticion.query(instruccion)).recordset;
}

async function ejecutarTransaccion(base, operacion) {
    for (let intento = 1; ; intento++) {
        const tx = new sql.Transaction(base);
        await tx.begin();
        try {
            const resultado = await operacion(tx);
            await tx.commit();
            return resultado;
        } catch (error) {
            await tx.rollback().catch(() => {});
            if (error.number !== 1205 || intento >= 3) throw error;
        }
    }
}

function autorizado(pedido, clave) {
    if (!pedido || !timingSafeEqual(pedido.huella_seguimiento, huella(clave))) {
        throw estadoError("No encontramos el pedido con esas credenciales.", 404);
    }
}

function crearRepositorioTienda({ base = () => poolPromise, transaccion = ejecutarTransaccion } = {}) {
    const mutar = async (operacion) => transaccion(await base(), operacion);

    async function pedidoPorNumero(conexion, numero, bloquear = false) {
        const [pedido] = await consulta(conexion, `
            SELECT p.*, CASE WHEN p.vence_pago_utc <= SYSUTCDATETIME() THEN 1 ELSE 0 END vencido
            FROM dbo.tienda_pedidos p ${bloquear ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
            WHERE p.numero = @numero;`, { numero: [codigo(30), numero] });
        return pedido;
    }

    async function detalle(conexion, pedido, admin = false) {
        const id = { pedido: [sql.BigInt, pedido.id_pedido] };
        const productos = await consulta(conexion, `
            SELECT d.id_producto,d.nombre_producto,d.cantidad,d.precio_unitario,d.importe,
                CASE WHEN p.imagen_url LIKE '/uploads/productos/%' THEN p.imagen_url END AS imagen_url
            FROM dbo.tienda_pedido_detalles d JOIN dbo.productos p ON p.id_producto=d.id_producto
            WHERE d.id_pedido=@pedido ORDER BY d.id_producto;`, id);
        const [boleta] = await consulta(conexion, `
            SELECT numero_boleta,estado,total,emitida_utc FROM dbo.tienda_boletas WHERE id_pedido=@pedido;`, id);
        const historial = await consulta(conexion, `
            SELECT estado, motivo, creado_utc FROM dbo.tienda_pedido_eventos WHERE id_pedido=@pedido ORDER BY id_evento;`, id);
        const eventos = historial.map(({ estado, motivo, creado_utc }) => ({
            estado: motivo === "INICIO_PREPARACION" ? "PREPARACION" : motivo === "PAGO_RECHAZADO" ? "PAGO_RECHAZADO" : estado,
            creado_utc, ...(admin && motivo ? { motivo } : {})
        }));
        const preparacion = pedido.estado === "PAGADO" && eventos.some((e) => e.estado === "PREPARACION");
        const [ultimoPago] = await consulta(conexion, `
            SELECT TOP(1) estado, observacion FROM dbo.tienda_pagos WHERE id_pedido=@pedido ORDER BY id_pago DESC;`, id);
        const respuesta = {
            numero: pedido.numero, modo: esDemo(pedido.numero) ? "demo" : "real", estado: preparacion ? "PREPARACION" : pedido.estado,
            total: pedido.total, modalidad: pedido.modalidad, historial: eventos,
            creado_utc: pedido.creado_utc, vence_pago_utc: pedido.vence_pago_utc, productos, boleta: boleta || null,
            rechazo: ultimoPago?.estado === "RECHAZADO" ? ultimoPago.observacion : null
        };
        if (admin) {
            respuesta.contacto = { nombre: pedido.nombre_contacto, telefono: pedido.telefono_contacto, email: pedido.email_contacto };
            respuesta.pagos = await consulta(conexion, `
                SELECT id_pago,estado,monto,referencia_yape,enviado_utc,validado_utc,observacion,reembolso_referencia
                FROM dbo.tienda_pagos WHERE id_pedido=@pedido ORDER BY id_pago DESC;`, id);
        }
        return respuesta;
    }

    async function cambiarEstado(tx, pedido, estado, usuario = null, motivo = null, renovar = false) {
        const [actual] = await consulta(tx, `
            UPDATE dbo.tienda_pedidos SET estado=@estado, actualizado_utc=SYSUTCDATETIME(),
                vence_pago_utc=CASE WHEN @renovar=1 THEN DATEADD(MINUTE,@plazo,SYSUTCDATETIME()) ELSE vence_pago_utc END
            OUTPUT INSERTED.*
            WHERE id_pedido=@pedido;
            INSERT dbo.tienda_pedido_eventos(id_pedido,estado,usuario_responsable,motivo)
            VALUES (@pedido,@estado,@usuario,@motivo);`, {
            pedido: [sql.BigInt, pedido.id_pedido], estado: [codigo(25), estado], usuario: [sql.Int, usuario],
            motivo: [texto(300), motivo], renovar: [sql.Bit, renovar], plazo: [sql.Int, plazoPago]
        });
        return actual;
    }

    async function movimiento(tx, pedido, id, cantidad, entrada, usuario) {
        const [cambio] = await consulta(tx, `
            UPDATE dbo.productos SET stock=stock+@variacion
            OUTPUT DELETED.stock anterior, INSERTED.stock nuevo
            WHERE id_producto=@id AND (@variacion>0 OR (estado=1 AND stock>=@cantidad));
        `, { id: [sql.Int, id], variacion: [sql.Int, entrada ? cantidad : -cantidad], cantidad: [sql.Int, cantidad] });
        if (!cambio) throw estadoError("La disponibilidad cambió. Vuelve a revisar tu bolsa.");
        await consulta(tx, `
            INSERT dbo.movimientos_inventario(id_producto,tipo_movimiento,cantidad,stock_anterior,stock_nuevo,
                motivo,id_pedido,fecha_movimiento,usuario_responsable)
            VALUES (@id,@tipo,@cantidad,@anterior,@nuevo,@motivo,@pedido,SYSDATETIME(),@usuario);
        `, {
            id: [sql.Int, id], tipo: [codigo(20), entrada ? "ENTRADA" : "SALIDA"], cantidad: [sql.Int, cantidad],
            anterior: [sql.Int, cambio.anterior], nuevo: [sql.Int, cambio.nuevo], usuario: [sql.Int, usuario],
            motivo: [codigo(200), (entrada ? "Reposición " : "Reserva ") + pedido.numero], pedido: [sql.BigInt, pedido.id_pedido]
        });
    }

    async function crearPedido(datos, clave) {
        const demo = datos.modo === "demo";
        const solicitud = huella(JSON.stringify(demo ? ["demo", datos.productos, datos.total] : [datos.contacto, datos.productos, datos.total]));
        const seguimiento = huella(clave);
        return mutar(async (tx) => {
            const [anterior] = await consulta(tx, `
                SELECT * FROM dbo.tienda_pedidos WITH (UPDLOCK, HOLDLOCK) WHERE clave_idempotencia=@clave;
            `, { clave: [sql.UniqueIdentifier, datos.idempotencia] });
            if (anterior) {
                autorizado(anterior, clave);
                if (!timingSafeEqual(anterior.huella_solicitud, solicitud)) throw estadoError("La clave de compra ya se usó con otros datos.");
                return { nuevo: false, pedido: await detalle(tx, anterior) };
            }

            const seleccion = [];
            for (const linea of datos.productos) {
                const [producto] = await consulta(tx, `
                    SELECT nombre,precio,estado,CASE WHEN @demo=0 THEN stock ELSE @limite - COALESCE((
                        SELECT SUM(CONVERT(bigint,d.cantidad)) FROM dbo.tienda_pedido_detalles d
                        JOIN dbo.tienda_pedidos t ON t.id_pedido=d.id_pedido
                        WHERE d.id_producto=@id AND t.numero LIKE 'D-%' AND t.estado<>'CANCELADO'
                    ),0) END stock FROM dbo.productos WITH (UPDLOCK) WHERE id_producto=@id;
                `, { id: [sql.Int, linea.id_producto], demo: [sql.Bit, demo], limite: [sql.Int, unidadesDemo] });
                if (!producto?.estado || producto.stock < linea.cantidad || centavos(producto.precio) <= 0) {
                    throw estadoError("La disponibilidad cambió. Vuelve a revisar tu bolsa.");
                }
                seleccion.push({ ...linea, ...producto });
            }
            const total = seleccion.reduce((suma, p) => suma + centavos(p.precio) * p.cantidad, 0);
            if (total !== centavos(datos.total)) throw estadoError("El precio cambió. Verifica el total antes de continuar.");

            const c = demo ? clienteDemo : datos.contacto;
            const [cliente] = await consulta(tx, `
                DECLARE @id_cliente int;
                SELECT @id_cliente=id_cliente FROM dbo.clientes WITH (UPDLOCK, HOLDLOCK) WHERE dni=@dni;
                IF @dni='00000000' AND @id_cliente IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM dbo.clientes WHERE id_cliente=@id_cliente AND nombres=@nombres AND apellidos=@apellidos AND id_usuario IS NULL)
                    THROW 51021, N'El identificador reservado para demostración está en uso.', 1;
                IF @id_cliente IS NULL
                BEGIN
                    INSERT dbo.clientes(dni,nombres,apellidos,telefono,email,fecha_registro)
                    VALUES (@dni,@nombres,@apellidos,@telefono,@email,SYSDATETIME());
                    SET @id_cliente=CONVERT(int,SCOPE_IDENTITY());
                END;
                SELECT @id_cliente id_cliente;`, {
                dni: [sql.Char(8), c.dni], nombres: [codigo(100), c.nombres], apellidos: [codigo(100), c.apellidos],
                telefono: [codigo(20), c.telefono], email: [codigo(150), c.email]
            });
            const [pedido] = await consulta(tx, `
                INSERT dbo.tienda_pedidos(numero,id_cliente,nombre_contacto,telefono_contacto,email_contacto,
                    clave_idempotencia,huella_solicitud,huella_seguimiento,total,vence_pago_utc)
                OUTPUT INSERTED.*
                VALUES (@numero,@cliente,@nombre,@telefono,@email,@clave,@solicitud,@seguimiento,@total,
                    DATEADD(MINUTE,@plazo,SYSUTCDATETIME()));`, {
                numero: [codigo(30), (demo ? "D-" : "T-") + randomBytes(8).toString("hex").toUpperCase()], cliente: [sql.Int, cliente.id_cliente],
                nombre: [texto(200), (c.nombres + " " + c.apellidos).slice(0, 200)], telefono: [codigo(20), c.telefono],
                email: [codigo(150), c.email], clave: [sql.UniqueIdentifier, datos.idempotencia], solicitud: [sql.Binary(32), solicitud],
                seguimiento: [sql.Binary(32), seguimiento], total: [sql.Decimal(16, 2), total / 100], plazo: [sql.Int, plazoPago]
            });
            for (const p of seleccion) {
                await consulta(tx, `
                    INSERT dbo.tienda_pedido_detalles(id_pedido,id_producto,nombre_producto,cantidad,precio_unitario)
                    VALUES (@pedido,@producto,@nombre,@cantidad,@precio);
                `, {
                    pedido: [sql.BigInt, pedido.id_pedido], producto: [sql.Int, p.id_producto],
                    nombre: [texto(150), p.nombre], cantidad: [sql.Int, p.cantidad], precio: [sql.Decimal(10, 2), p.precio]
                });
                if (!demo) await movimiento(tx, pedido, p.id_producto, p.cantidad, false, null);
            }
            await cambiarEstado(tx, pedido, "PENDIENTE_PAGO");
            return { nuevo: true, pedido: await detalle(tx, pedido) };
        });
    }

    async function seguimiento(numero, clave) {
        const conexion = await base();
        const pedido = await pedidoPorNumero(conexion, numero);
        autorizado(pedido, clave);
        return detalle(conexion, pedido);
    }

    async function registrarComprobante(numero, clave, envio, archivo, guardar) {
        return mutar(async (tx) => {
            const pedido = await pedidoPorNumero(tx, numero, true);
            autorizado(pedido, clave);
            const [anterior] = await consulta(tx, `
                SELECT id_pedido, comprobante_clave FROM dbo.tienda_pagos WHERE clave_envio=@envio;
            `, { envio: [sql.UniqueIdentifier, envio] });
            if (anterior) {
                if (anterior.id_pedido !== pedido.id_pedido || anterior.comprobante_clave !== archivo) {
                    throw estadoError("La clave de envío ya se usó para otro comprobante.");
                }
                return detalle(tx, pedido);
            }
            if (pedido.estado !== "PENDIENTE_PAGO" || pedido.vencido) {
                throw estadoError("El pedido no admite un nuevo comprobante en su estado actual.");
            }
            await consulta(tx, `
                INSERT dbo.tienda_pagos(id_pedido,clave_envio,monto,comprobante_clave)
                VALUES (@pedido,@envio,@monto,@archivo);`, {
                pedido: [sql.BigInt, pedido.id_pedido], envio: [sql.UniqueIdentifier, envio],
                monto: [sql.Decimal(16, 2), pedido.total], archivo: [codigo(80), archivo]
            });
            await guardar();
            return detalle(tx, await cambiarEstado(tx, pedido, "PENDIENTE_VALIDACION"));
        });
    }

    async function validarPago(numero, pago, { aprobar, referencia, observacion }, usuario) {
        return mutar(async (tx) => {
            const pedido = await pedidoPorNumero(tx, numero, true);
            if (!pedido) throw estadoError("Pedido no encontrado.", 404);
            if (pedido.estado !== "PENDIENTE_VALIDACION") throw estadoError("El pedido no tiene un pago pendiente de validación.");
            const [actualizado] = await consulta(tx, `
                UPDATE dbo.tienda_pagos SET estado=@estado, referencia_yape=@referencia, observacion=@observacion,
                    validado_utc=SYSUTCDATETIME(), usuario_validador=@usuario
                OUTPUT INSERTED.id_pago
                WHERE id_pedido=@pedido AND id_pago=@pago AND estado='PENDIENTE';`, {
                pedido: [sql.BigInt, pedido.id_pedido], pago: [sql.BigInt, pago],
                estado: [codigo(12), aprobar ? "APROBADO" : "RECHAZADO"], referencia: [codigo(80), referencia],
                observacion: [texto(500), observacion], usuario: [sql.Int, usuario]
            });
            if (!actualizado) throw estadoError("El comprobante ya fue revisado o no pertenece al pedido.");
            if (aprobar) {
                await consulta(tx, `
                    INSERT dbo.tienda_boletas(id_pedido,numero_boleta,total) VALUES (@pedido,@numero,@total);
                `, { pedido: [sql.BigInt, pedido.id_pedido], numero: [codigo(30), (esDemo(numero) ? "BD-" : "BT-") + pedido.numero.slice(2)], total: [sql.Decimal(16, 2), pedido.total] });
            }
            return detalle(tx, await cambiarEstado(tx, pedido, aprobar ? "PAGADO" : "PENDIENTE_PAGO", usuario, aprobar ? null : "PAGO_RECHAZADO", !aprobar), true);
        });
    }

    async function cancelar(tx, pedido, usuario, motivo, reembolso) {
        const id = { pedido: [sql.BigInt, pedido.id_pedido] };
        if (pedido.estado === "CANCELADO") return pedido;
        if (!["PENDIENTE_PAGO", "PAGADO", "LISTO_RECOJO"].includes(pedido.estado)) {
            throw estadoError("Resuelve la validación del pago antes de cancelar. Un pedido entregado no se puede cancelar.");
        }
        if (pedido.estado !== "PENDIENTE_PAGO") {
            if (!reembolso) throw estadoError("Registra la referencia del reembolso ya efectuado.");
            await consulta(tx, `
                IF EXISTS (SELECT 1 FROM dbo.tienda_pagos WITH (UPDLOCK, HOLDLOCK)
                    WHERE reembolso_referencia=@reembolso AND id_pedido<>@pedido)
                    THROW 51020, N'La referencia del reembolso ya pertenece a otro pedido.', 1;
                UPDATE dbo.tienda_pagos SET reembolso_utc=SYSUTCDATETIME(), reembolso_referencia=@reembolso
                WHERE id_pedido=@pedido AND estado='APROBADO';
                UPDATE dbo.tienda_boletas SET estado='ANULADA', anulada_utc=SYSUTCDATETIME()
                WHERE id_pedido=@pedido AND estado='EMITIDA';`, { ...id, reembolso: [codigo(80), reembolso] });
        }
        const lineas = await consulta(tx, `
            SELECT id_producto,cantidad FROM dbo.tienda_pedido_detalles WHERE id_pedido=@pedido ORDER BY id_producto;
        `, id);
        if (!esDemo(pedido.numero)) for (const p of lineas) await movimiento(tx, pedido, p.id_producto, p.cantidad, true, usuario);
        return cambiarEstado(tx, pedido, "CANCELADO", usuario, motivo);
    }

    async function actualizarEstado(numero, estado, usuario, motivo, reembolso) {
        return mutar(async (tx) => {
            const pedido = await pedidoPorNumero(tx, numero, true);
            if (!pedido) throw estadoError("Pedido no encontrado.", 404);
            if (estado === "CANCELADO") return detalle(tx, await cancelar(tx, pedido, usuario, motivo, reembolso), true);
            if (estado === "PREPARACION") {
                if (pedido.estado !== "PAGADO") throw estadoError("Confirma el pago antes de preparar el pedido.");
                const actual = await detalle(tx, pedido, true);
                if (actual.estado === "PREPARACION") return actual;
                return detalle(tx, await cambiarEstado(tx, pedido, "PAGADO", usuario, "INICIO_PREPARACION"), true);
            }
            if (estado === pedido.estado) return detalle(tx, pedido, true);
            const anterior = { LISTO_RECOJO: "PAGADO", ENTREGADO: "LISTO_RECOJO" };
            if (pedido.estado !== anterior[estado]) throw estadoError("El estado actual no permite esa transición.");
            return detalle(tx, await cambiarEstado(tx, pedido, estado, usuario, motivo), true);
        });
    }

    async function vencerPedidos(modo = null) {
        const vencidos = await consulta(await base(), `
            SELECT TOP(40) numero FROM dbo.tienda_pedidos
            WHERE (@patron IS NULL OR numero LIKE @patron) AND estado='PENDIENTE_PAGO'
                AND vence_pago_utc <= SYSUTCDATETIME() ORDER BY vence_pago_utc;
        `, { patron: [codigo(3), modo === null ? null : modo === "demo" ? "D-%" : "T-%"] });
        for (const { numero } of vencidos) {
            await mutar(async (tx) => {
                const pedido = await pedidoPorNumero(tx, numero, true);
                if (pedido?.estado === "PENDIENTE_PAGO" && pedido.vencido) {
                    await cancelar(tx, pedido, null, "Vencimiento del plazo de pago", null);
                }
            });
        }
    }

    async function listado(estado, { modo = "real", q = "", desde = null, hasta = null } = {}) {
        return consulta(await base(), `
            SELECT TOP(100) p.numero,e.estado,p.total,p.nombre_contacto,p.creado_utc,b.numero_boleta,b.estado AS estado_boleta
            FROM dbo.tienda_pedidos p LEFT JOIN dbo.tienda_boletas b ON b.id_pedido=p.id_pedido
            CROSS APPLY (SELECT CASE WHEN p.estado='PAGADO' AND EXISTS (
                SELECT 1 FROM dbo.tienda_pedido_eventos h WHERE h.id_pedido=p.id_pedido AND h.motivo=N'INICIO_PREPARACION')
                THEN 'PREPARACION' ELSE p.estado END estado) e
            WHERE p.numero LIKE @patron AND (@estado IS NULL OR e.estado=@estado)
            AND (@q=N'' OR CHARINDEX(@q,p.nombre_contacto COLLATE Latin1_General_100_CI_AI)>0 OR CHARINDEX(@q,p.numero)>0)
            AND (@desde IS NULL OR p.creado_utc>=DATEADD(HOUR,5,CONVERT(datetime2,@desde)))
            AND (@hasta IS NULL OR p.creado_utc<DATEADD(HOUR,29,CONVERT(datetime2,@hasta)))
            ORDER BY p.creado_utc DESC,p.id_pedido DESC;
        `, { estado: [codigo(25), estado], patron: [codigo(3), modo === "demo" ? "D-%" : "T-%"], q: [texto(120), q],
            desde: [sql.Date, desde], hasta: [sql.Date, hasta] });
    }

    async function detalleGestion(numero) {
        const conexion = await base();
        const pedido = await pedidoPorNumero(conexion, numero);
        if (!pedido) throw estadoError("Pedido no encontrado.", 404);
        return detalle(conexion, pedido, true);
    }

    async function archivoPago(numero, pago) {
        const [fila] = await consulta(await base(), `
            SELECT v.comprobante_clave FROM dbo.tienda_pagos v JOIN dbo.tienda_pedidos p ON p.id_pedido=v.id_pedido
            WHERE p.numero=@numero AND v.id_pago=@pago;`, { numero: [codigo(30), numero], pago: [sql.BigInt, pago] });
        if (!fila) throw estadoError("Comprobante no encontrado.", 404);
        return fila.comprobante_clave;
    }

    async function indicadores(modo = "real") {
        const [fila] = await consulta(await base(), `
            DECLARE @local date=CONVERT(date,SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SA Pacific Standard Time');
            DECLARE @inicio datetime2=DATEADD(HOUR,5,CONVERT(datetime2,DATEFROMPARTS(YEAR(@local),MONTH(@local),1)));
            DECLARE @fin datetime2=DATEADD(MONTH,1,@inicio);
            SELECT
                (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE @patron AND estado='PENDIENTE_PAGO') pendientes,
                (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE @patron AND estado='PENDIENTE_VALIDACION') por_validar,
                (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE @patron AND estado='PAGADO') pagados,
                (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE @patron AND estado='LISTO_RECOJO') listos,
                (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE @patron AND estado='ENTREGADO') entregados,
                (SELECT TOP(1) numero FROM dbo.tienda_pedidos WHERE numero LIKE @patron ORDER BY id_pedido DESC) ultimo_pedido,
                COUNT(*) boletas_mes,COALESCE(SUM(total),0) ventas_mes
            FROM dbo.tienda_boletas
            WHERE numero_boleta LIKE @boleta AND estado='EMITIDA' AND emitida_utc>=@inicio AND emitida_utc<@fin;
        `, { patron: [codigo(3), modo === "demo" ? "D-%" : "T-%"], boleta: [codigo(4), modo === "demo" ? "BD-%" : "BT-%"] });
        return fila;
    }

    async function categorias() {
        return consulta(await base(), `SELECT id_categoria,nombre,slug,activa FROM dbo.producto_categorias ORDER BY nombre;`);
    }

    async function guardarCategoria(id, nombre, slug, activa) {
        const [fila] = await consulta(await base(), id === null ? `
            INSERT dbo.producto_categorias(nombre,slug,activa) OUTPUT INSERTED.* VALUES (@nombre,@slug,@activa);
        ` : `
            UPDATE dbo.producto_categorias SET nombre=@nombre,slug=@slug,activa=@activa OUTPUT INSERTED.* WHERE id_categoria=@id;
        `, { id: [sql.Int, id], nombre: [texto(100), nombre], slug: [codigo(100), slug], activa: [sql.Bit, activa] });
        if (!fila) throw estadoError("Categoría no encontrada.", 404);
        return fila;
    }

    return { crearPedido, seguimiento, registrarComprobante, validarPago, actualizarEstado, vencerPedidos,
        listado, detalleGestion, archivoPago, indicadores, categorias, guardarCategoria };
}

module.exports = { crearRepositorioTienda, unidadesDemo };
