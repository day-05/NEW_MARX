const { servir } = require("./servicio-http");
const clientes = require("../routes/clientes.routes");
const accesos = require("../routes/portal-cliente.routes");

servir({ nombre: "clientes-service", puerto: 3004,
    montajes: [["/api/clientes", clientes], ["/api/portal-cliente", accesos]],
    comprobar: (pool) => pool.request().query("SELECT TOP (0) id_cliente FROM dbo.cliente_accesos;") });
