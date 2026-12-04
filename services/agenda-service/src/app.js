const { servir } = require("./servicio-http");
const citas = require("../routes/citas.routes");
const agendaCliente = require("../routes/portal-agenda.routes");

servir({ nombre: "agenda-service", puerto: 3003,
    montajes: [["/api/citas", citas], ["/api/portal-cliente/citas", agendaCliente]],
    comprobar: (pool) => pool.request().query("SELECT TOP (0) id_cita FROM dbo.citas; SELECT TOP (0) id_evento FROM dbo.auditoria_citas;") });
