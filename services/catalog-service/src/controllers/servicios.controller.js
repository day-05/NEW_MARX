const serviciosRepository = require("../repositories/servicios.repository");
async function listarServicios(res, incluirInactivos) {
    try {
        const servicios =
            await serviciosRepository.obtenerServicios(incluirInactivos);
        res.json({
            ok: true,
            total: servicios.length,
            datos: servicios
        });
    } catch (error) {
        console.error(
            "Error al obtener servicios:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "Error al obtener los servicios"
        });
    }
}
const obtenerServicios = (_req, res) => listarServicios(res, false);
const obtenerServiciosGestion = (_req, res) => listarServicios(res, true);
async function crearServicio(req, res) {

    try {

        const {
            nombre,
            descripcion,
            precio,
            duracion_minutos,
            imagen_url
        } = req.body;


        // =========================
        // VALIDACIONES
        // =========================

        if (!nombre) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "El nombre del servicio es obligatorio."

            });

        }


        if (
            precio === undefined ||
            precio === null ||
            Number(precio) < 0
        ) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "El precio del servicio no es válido."

            });

        }


        if (
            !duracion_minutos ||
            Number(duracion_minutos) <= 0
        ) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "La duración debe ser mayor que 0."

            });

        }


        // =========================
        // CREAR SERVICIO
        // =========================

        const servicio =
            await serviciosRepository.crearServicio({

                nombre:
                    nombre.trim(),

                descripcion:
                    descripcion
                        ? descripcion.trim()
                        : null,

                precio:
                    Number(precio),

                duracion_minutos:
                    Number(duracion_minutos),

                imagen_url:
                    imagen_url
                        ? imagen_url.trim()
                        : null

            });


        // =========================
        // RESPUESTA
        // =========================

        res.status(201).json({

            ok: true,

            mensaje:
                "Servicio creado correctamente.",

            datos:
                servicio

        });


    } catch (error) {

        console.error(
            "Error al crear servicio:",
            error
        );


        res.status(500).json({

            ok: false,

            mensaje:
                "Error al crear el servicio."

        });

    }

}
async function actualizarServicio(req, res) {

    try {

        const id_servicio =
            Number(req.params.id);

        const {
            nombre,
            descripcion,
            precio,
            duracion_minutos,
            imagen_url
        } = req.body;


        // =========================
        // VALIDAR ID
        // =========================

        if (
            !Number.isInteger(id_servicio) ||
            id_servicio <= 0
        ) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "El ID del servicio no es válido."

            });

        }


        // =========================
        // VALIDACIONES
        // =========================

        if (!nombre || !nombre.trim()) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "El nombre del servicio es obligatorio."

            });

        }


        if (
            precio === undefined ||
            precio === null ||
            Number(precio) < 0
        ) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "El precio del servicio no es válido."

            });

        }


        if (
            !duracion_minutos ||
            Number(duracion_minutos) <= 0
        ) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "La duración debe ser mayor que 0."

            });

        }


        // =========================
        // ACTUALIZAR
        // =========================

        const servicio =
            await serviciosRepository.actualizarServicio(
                id_servicio,
                {

                    nombre:
                        nombre.trim(),

                    descripcion:
                        descripcion
                            ? descripcion.trim()
                            : null,

                    precio:
                        Number(precio),

                    duracion_minutos:
                        Number(duracion_minutos),

                    imagen_url:
                        imagen_url
                            ? imagen_url.trim()
                            : null

                }
            );


        if (!servicio) {

            return res.status(404).json({

                ok: false,

                mensaje:
                    "El servicio no existe."

            });

        }


        res.json({

            ok: true,

            mensaje:
                "Servicio actualizado correctamente.",

            datos:
                servicio

        });


    } catch (error) {

        console.error(
            "Error al actualizar servicio:",
            error
        );


        res.status(500).json({

            ok: false,

            mensaje:
                "Error al actualizar el servicio."

        });

    }

}
async function desactivarServicio(req, res) {

    try {

        const id_servicio =
            Number(req.params.id);


        if (
            !Number.isInteger(id_servicio) ||
            id_servicio <= 0
        ) {

            return res.status(400).json({

                ok: false,

                mensaje:
                    "El ID del servicio no es válido."

            });

        }


        const servicio =
            await serviciosRepository.desactivarServicio(
                id_servicio
            );


        if (!servicio) {

            return res.status(404).json({

                ok: false,

                mensaje:
                    "El servicio no existe."

            });

        }


        res.json({

            ok: true,

            mensaje:
                "Servicio desactivado correctamente.",

            datos:
                servicio

        });


    } catch (error) {

        console.error(
            "Error al desactivar servicio:",
            error
        );


        res.status(500).json({

            ok: false,

            mensaje:
                "Error al desactivar el servicio."

        });

    }

}
// El stock pertenece a productos.controller; aqui se retiro una copia rota sin uso.
module.exports = {
    obtenerServiciosGestion,
    obtenerServicios,
    crearServicio,
    actualizarServicio,
    desactivarServicio
};
