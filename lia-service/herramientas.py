from dataclasses import replace

import httpx

from decision import Item


class Negocio:
    def __init__(self, cliente, traza):
        self.cliente = cliente
        self.traza = traza

    async def llamar(self, nombre, ruta, datos=None):
        evento = {"herramienta": nombre, "estado": "error"}
        self.traza.append(evento)
        try:
            respuesta = await (self.cliente.get(ruta) if datos is None else self.cliente.post(ruta, json=datos))
            evento["http"] = respuesta.status_code
            respuesta.raise_for_status()
            contenido = respuesta.json()
            if not isinstance(contenido, dict) or contenido.get("ok") is False:
                raise ValueError("Respuesta incompatible")
            evento["estado"] = "ok"
            return contenido
        except (httpx.HTTPError, ValueError) as error:
            raise RuntimeError(nombre) from error

    async def catalogo(self, producto=False):
        ruta = "/api/tienda/productos" if producto else "/api/servicios"
        respuesta = await self.llamar("productos" if producto else "servicios", ruta)
        registros = respuesta.get("datos")
        if not isinstance(registros, list):
            raise RuntimeError("catalogo")
        resultado = []
        for fila in registros:
            try:
                if producto and not isinstance(fila["disponible"], bool):
                    raise ValueError("Estado de stock desconocido")
                modo = "FIJO" if producto else fila.get("modalidad_precio", "FIJO")
                if modo not in ("FIJO", "DESDE", "COTIZACION"):
                    raise ValueError("Modalidad de precio desconocida")
                costo = round(float(fila["precio"]) * 100) if modo == "FIJO" else None
                desde = round(float(fila["precio_desde"]) * 100) if modo == "DESDE" else None
                hasta = round(float(fila["precio_hasta"]) * 100) if modo == "DESDE" and fila.get("precio_hasta") is not None else None
                minutos = 0 if producto else int(fila["duracion_minutos"])
                identificador = int(fila["id_producto" if producto else "id_servicio"])
                if (costo is not None and costo < 0) or (desde is not None and (desde <= 0 or (hasta is not None and hasta < desde))) or identificador <= 0 or (not producto and minutos <= 0):
                    raise ValueError("Valores incompatibles")
                resultado.append(Item(identificador, fila["nombre"], costo, minutos,
                                     fila.get("descripcion") or "", fila["disponible"] if producto else None,
                                     modo, desde, hasta, fila.get("categoria")))
            except (KeyError, TypeError, ValueError, OverflowError) as error:
                raise RuntimeError("catalogo") from error
        return resultado

    async def cotizar(self, items, cantidades):
        resultado = []
        for inicio in range(0, len(items), 30):
            lote = items[inicio:inicio + 30]
            respuesta = await self.llamar("cotizar_stock", "/api/tienda/cotizacion",
                {"productos": [{"id_producto": i.id, "cantidad": cantidades[i.id]} for i in lote]})
            try:
                filas = {fila["id_producto"]: fila for fila in respuesta["datos"]}
                for item in lote:
                    fila = filas[item.id]
                    if not isinstance(fila["disponible"], bool):
                        raise ValueError("Estado de stock desconocido")
                    precio = round(float(fila["precio"]) * 100) if fila["disponible"] else item.costo
                    resultado.append(replace(item, costo=precio, stock=fila["disponible"]))
            except (KeyError, TypeError, ValueError, OverflowError) as error:
                raise RuntimeError("cotizar_stock") from error
        return resultado

    async def disponibilidad(self, items, fecha, hora):
        respuesta = await self.llamar("agenda", "/api/citas/verificar-reserva", {
            "fecha": fecha, "hora_inicio": hora,
            "servicios": [{"id_servicio": i.id, "cantidad": 1} for i in items],
        })
        if not isinstance(respuesta.get("disponible"), bool):
            raise RuntimeError("agenda")
        self.traza[-1]["disponible"] = respuesta["disponible"]
        return respuesta["disponible"]

    async def configuracion(self):
        return await self.llamar("configuracion", "/api/configuracion")
