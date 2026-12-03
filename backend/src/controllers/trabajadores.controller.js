const trabajadoresRepository =
    require("../repositories/trabajadores.repository");

const bcrypt = require("bcryptjs");


/*
====================================================
OBTENER TRABAJADORES
====================================================
*/

async function obtenerTrabajadores(req, res) {

    try {

        const trabajadores =
            await trabajadoresRepository.obtenerTrabajadores();

        res.json({
            ok: true,
            datos: trabajadores
        });

    } catch (error) {

        console.error(
            "Error al obtener trabajadores:",
            error
        );

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener trabajadores"
        });
    }
}


/*
====================================================
OBTENER TRABAJADOR POR ID
====================================================
*/

async function obtenerTrabajadorPorId(req, res) {

    try {

        const idTrabajador =
            Number(req.params.id);

        if (!Number.isInteger(idTrabajador)) {

            return res.status(400).json({
                ok: false,
                mensaje: "ID de trabajador inválido"
            });
        }


        const trabajador =
            await trabajadoresRepository
                .obtenerTrabajadorPorId(idTrabajador);


        if (!trabajador) {

            return res.status(404).json({
                ok: false,
                mensaje: "Trabajador no encontrado"
            });
        }


        res.json({
            ok: true,
            datos: trabajador
        });

    } catch (error) {

        console.error(
            "Error al obtener trabajador:",
            error
        );

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener trabajador"
        });
    }
}


/*
====================================================
CREAR TRABAJADOR
====================================================
*/

async function crearTrabajador(req, res) {

    try {

        let {
            dni,
            nombres,
            apellidos,
            telefono,
            especialidad,
            email,
            password
        } = req.body;


        /*
        Validaciones
        */

        if (
            !dni ||
            !nombres ||
            !apellidos ||
            !email ||
            !password
        ) {

            return res.status(400).json({
                ok: false,
                mensaje:
                    "DNI, nombres, apellidos, email y contraseña son obligatorios"
            });
        }


        dni = String(dni).trim();

        nombres = String(nombres)
            .trim()
            .toUpperCase();

        apellidos = String(apellidos)
            .trim()
            .toUpperCase();

        email = String(email)
            .trim()
            .toLowerCase();

        telefono = telefono
            ? String(telefono).trim()
            : null;

        especialidad = especialidad
            ? String(especialidad).trim()
            : null;


        /*
        Validar DNI
        */

        if (!/^\d{8}$/.test(dni)) {

            return res.status(400).json({
                ok: false,
                mensaje: "El DNI debe tener exactamente 8 números"
            });
        }


        /*
        Validar contraseña
        */

        if (password.length < 6) {

            return res.status(400).json({
                ok: false,
                mensaje:
                    "La contraseña debe tener al menos 6 caracteres"
            });
        }


        /*
        Generar hash
        */

        const password_hash =
            await bcrypt.hash(password, 10);


        const resultado =
            await trabajadoresRepository.crearTrabajador({
                dni,
                nombres,
                apellidos,
                telefono,
                especialidad,
                email,
                password_hash
            });


        res.status(201).json({
            ok: true,
            mensaje: "Trabajador creado correctamente",
            datos: resultado
        });

    } catch (error) {

        console.error(
            "Error al crear trabajador:",
            error
        );


        /*
        DNI o email duplicado
        */

        if (
            error.number === 2627 ||
            error.number === 2601
        ) {

            return res.status(409).json({
                ok: false,
                mensaje:
                    "El DNI o correo electrónico ya está registrado"
            });
        }


        res.status(500).json({
            ok: false,
            mensaje: "Error al crear trabajador"
        });
    }
}


/*
====================================================
ACTUALIZAR TRABAJADOR
====================================================
*/

async function actualizarTrabajador(req, res) {

    try {

        const idTrabajador =
            Number(req.params.id);

        if (!Number.isInteger(idTrabajador)) {

            return res.status(400).json({
                ok: false,
                mensaje: "ID de trabajador inválido"
            });
        }


        let {
            dni,
            nombres,
            apellidos,
            telefono,
            especialidad
        } = req.body;


        if (!dni || !nombres || !apellidos) {

            return res.status(400).json({
                ok: false,
                mensaje:
                    "DNI, nombres y apellidos son obligatorios"
            });
        }


        dni = String(dni).trim();

        nombres = String(nombres)
            .trim()
            .toUpperCase();

        apellidos = String(apellidos)
            .trim()
            .toUpperCase();

        telefono = telefono
            ? String(telefono).trim()
            : null;

        especialidad = especialidad
            ? String(especialidad).trim()
            : null;


        if (!/^\d{8}$/.test(dni)) {

            return res.status(400).json({
                ok: false,
                mensaje:
                    "El DNI debe tener exactamente 8 números"
            });
        }


        const trabajador =
            await trabajadoresRepository.actualizarTrabajador(
                idTrabajador,
                {
                    dni,
                    nombres,
                    apellidos,
                    telefono,
                    especialidad
                }
            );


        if (!trabajador) {

            return res.status(404).json({
                ok: false,
                mensaje: "Trabajador no encontrado"
            });
        }


        res.json({
            ok: true,
            mensaje: "Trabajador actualizado correctamente",
            datos: trabajador
        });

    } catch (error) {

        console.error(
            "Error al actualizar trabajador:",
            error
        );


        if (
            error.number === 2627 ||
            error.number === 2601
        ) {

            return res.status(409).json({
                ok: false,
                mensaje: "El DNI ya está registrado"
            });
        }


        res.status(500).json({
            ok: false,
            mensaje: "Error al actualizar trabajador"
        });
    }
}


/*
====================================================
CONCEDER ACCESO
====================================================
*/

async function concederAcceso(req, res) {

    try {

        const idTrabajador =
            Number(req.params.id);

        if (!Number.isInteger(idTrabajador)) {

            return res.status(400).json({
                ok: false,
                mensaje: "ID de trabajador inválido"
            });
        }


        await trabajadoresRepository
            .concederAcceso(idTrabajador);


        res.json({
            ok: true,
            mensaje: "Acceso concedido correctamente"
        });

    } catch (error) {

        console.error(
            "Error al conceder acceso:",
            error
        );

        res.status(500).json({
            ok: false,
            mensaje: "Error al conceder acceso"
        });
    }
}


/*
====================================================
DENEGAR ACCESO
====================================================
*/

async function denegarAcceso(req, res) {

    try {

        const idTrabajador =
            Number(req.params.id);

        if (!Number.isInteger(idTrabajador)) {

            return res.status(400).json({
                ok: false,
                mensaje: "ID de trabajador inválido"
            });
        }


        await trabajadoresRepository
            .denegarAcceso(idTrabajador);


        res.json({
            ok: true,
            mensaje: "Acceso revocado correctamente"
        });

    } catch (error) {

        console.error(
            "Error al denegar acceso:",
            error
        );

        res.status(500).json({
            ok: false,
            mensaje: "Error al denegar acceso"
        });
    }
}


module.exports = {

    obtenerTrabajadores,
    obtenerTrabajadorPorId,
    crearTrabajador,
    actualizarTrabajador,
    concederAcceso,
    denegarAcceso

};