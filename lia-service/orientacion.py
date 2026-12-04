"""Acota la entidad y la acción de catálogo antes de actualizar la memoria."""
import asyncio
import re
from dataclasses import dataclass

from catalogo import RUIDO, Resolucion, claves, resolver_menciones, significativas

PRECIO = re.compile(r"\b(?:precio[s]?|costos?|cuesta|cuanto (?:sale|vale)|tarifa[s]?|cotizame|a como)\b")
DURACION = re.compile(r"\b(?:dura|duracion|tarda|demora|cuanto (?:tiempo|toma|se demora))\b")
EXISTENCIAS = re.compile(r"\b(?:stock|existencias?|agotad[oa]s?|queda[n]?|sin stock)\b")
AGENDA_EXPLICITA = re.compile(r"\b(?:disponibilidad|(?:esta|hay|tiene[n]?) libre|cupo|turno libre|horas? libres?)\b")
RESERVAR = re.compile(r"\b(?:reservar|reservame|agendar|agendame|aparta|separa|hacerme|realizarme|atenderme)\b")
QUIERE = re.compile(r"\b(?:quiero|quisiera|me gustaria|elijo|me quedo con|separa)\b")
RECOMENDAR = re.compile(r"\b(?:recomienda\w*|sugiere\w*|que me conviene|combina\w*|junta\w*)\b")
COMPARAR = re.compile(r"\b(?:compara\w*|diferencia|cual (?:de (?:los|las) dos|conviene mas)|versus|vs|contra|mas (?:car[oa]|barat[oa]|rapid[oa]|exclusiv[oa]))\b")
DETALLE = re.compile(r"\b(?:caracteristicas|descripcion|para que sirve|de que trata|que incluye|que es)\b")
GENERAL = re.compile(r"(?:(?:ver|quiero ver|que|cuales son|todos los|todos|muestrame|mostrar|consultar|catalogo de)\s+)?(tratamientos|servicios|productos)(?:\s+(?:tiene[n]?|hay|ofrece[n]?|disponibles))?")
AFIRMACION = re.compile(r"(?:si(?: claro| por favor| quiero)?|claro|dale|de acuerdo|listo|ok|esta bien|por favor)")
RECHAZO = re.compile(r"(?:no(?: gracias| por ahora| quiero)?|mejor no)")
NEGACION = re.compile(r"\b(?:no (?:quiero|elijas|reserves|agendes|apartes)|descarta|ya no me interesa|en vez de)\b")
CAMBIO = re.compile(r"\b(?:mejor|sino|en cambio|cambio a|prefiero)\b")
SIN_CATALOGO = {
    "reiniciar", "cancelar_objetivo", "gestionar_cita", "portal_cliente", "estado_cita",
    "bolsa", "equipo", "total", "recordar", "aclarar_presupuesto", "aclarar_alternativa",
}


@dataclass
class Consulta:
    dominio: str | None = None
    catalogo: list | None = None
    resolucion: Resolucion | None = None
    modo: str | None = None
    conflictos: dict | None = None

    def traza(self):
        return {"dominio": self.dominio, "accion": self.modo, **(
            self.resolucion.traza() if self.resolucion else {"metodos": [], "elegidos": [], "opciones": []}),
            **({"conflictos": self.conflictos} if self.conflictos else {})}


def _fuerza(resolucion):
    return max(({"nombre_normalizado_o_alias": 3, "edicion_controlada": 2,
                 "fragmento_distintivo": 1, "fragmento_ambiguo": 1}[m] for m in resolucion.metodos), default=0)


def categoria_publicada(texto, catalogo):
    mensaje = claves(texto)
    for nombre in dict.fromkeys(item.categoria_catalogo for item in catalogo if item.categoria_catalogo):
        partes = claves(nombre)
        if any(mensaje[i:i + len(partes)] == partes for i in range(len(mensaje) - len(partes) + 1)):
            return nombre
    return None


async def orientar(objetivo, texto, datos, estado, negocio):
    breve = " ".join(claves(texto))
    general = GENERAL.fullmatch(breve)
    if general:
        producto = general[1] == "productos"
        return ("productos" if producto else "servicios"), Consulta(
            "productos" if producto else "servicios", modo="general")
    if estado.get("_oferta_agenda") and (AFIRMACION.fullmatch(breve) or datos.keys() & {"fecha", "hora"}):
        return "disponibilidad", Consulta("servicios", modo="seguir_agenda")
    if estado.get("_oferta_agenda") and RECHAZO.fullmatch(breve):
        return "declinar_agenda", Consulta("servicios", modo="declinar_agenda")
    if (objetivo in SIN_CATALOGO or not any(len(t) >= 4 for t in claves(texto))
            or re.fullmatch(r"(?:hola|hey|buenos dias|buenas tardes|buenas noches|buenas|hasta luego|adios|hasta pronto|nos vemos)(?: lia)?", breve)):
        return objetivo, Consulta()
    if re.search(r"\b(?:clima|llovera|pronostico|gasolina|temperatura exterior)\b", texto):
        return objetivo, Consulta()
    if re.search(r"\b(?:horarios?|direccion|ubicacion|gracias|promociones?|telefono|pago)\b", texto) and not (
            PRECIO.search(texto) or AGENDA_EXPLICITA.search(texto) or RESERVAR.search(texto)):
        return objetivo, Consulta()

    # Los catálogos se leen concurrentemente. Una caída nunca confirma existencia ni stock.
    recordadas = estado.get("_opciones_catalogo", {})
    resultados = await asyncio.gather(negocio.catalogo(), negocio.catalogo(True), return_exceptions=True)
    disponibles = {}
    recorte = CAMBIO.search(texto) if NEGACION.search(texto) else None
    consulta = texto[recorte.end():] if recorte else texto
    for dominio, catalogo in zip(("servicios", "productos"), resultados):
        if isinstance(catalogo, RuntimeError):
            continue
        if isinstance(catalogo, BaseException):
            raise catalogo
        resolucion = resolver_menciones(consulta, catalogo, contexto=recordadas.get(dominio, ()))
        disponibles[dominio] = (catalogo, resolucion)

    con_mencion = {k: v for k, v in disponibles.items() if _fuerza(v[1])}
    if con_mencion:
        maxima = max(_fuerza(v[1]) for v in con_mencion.values())
        dominios = [k for k, (_, r) in con_mencion.items() if _fuerza(r) == maxima]
        if len(dominios) > 1:
            pista = ("productos" if re.search(r"\b(?:tienda|productos?|comprar|stock)\b", texto) else
                     "servicios" if RESERVAR.search(texto) or re.search(r"\b(?:servicios?|tratamientos?)\b", texto) else None)
            if pista not in dominios:
                return "aclarar_catalogo", Consulta(modo="ambiguedad", conflictos={
                    k: con_mencion[k][1].traza() for k in dominios})
            dominios = [pista]
        dominio = dominios[0]
        catalogo, res = con_mencion[dominio]
        producto = dominio == "productos"
        if res.opciones:
            return "aclarar_catalogo", Consulta(dominio, catalogo, res, "ambiguedad")
        if NEGACION.search(texto) and not recorte:
            return "descartar_seleccion", Consulta(dominio, catalogo, res, "descartar")
        if COMPARAR.search(texto) and len(res.elegidos) >= 2:
            return "comparar", Consulta(dominio, catalogo, res, "comparar_items")
        if producto:
            if EXISTENCIAS.search(texto) or re.search(r"\bdisponibles?\b", texto):
                return "stock", Consulta(dominio, catalogo, res, "stock")
            if PRECIO.search(texto) or DETALLE.search(texto) or not (
                    QUIERE.search(texto) or RECOMENDAR.search(texto) or datos.keys() & {"presupuesto", "cantidad", "combinar"}):
                return "productos", Consulta(dominio, catalogo, res, "ficha")
            return "productos", Consulta(dominio, catalogo, res, "recomendar")
        if PRECIO.search(texto) or DURACION.search(texto) or DETALLE.search(texto):
            meta = "precio" if PRECIO.search(texto) else "duracion" if DURACION.search(texto) else "servicios"
            return meta, Consulta(dominio, catalogo, res, "ficha")
        if RESERVAR.search(texto) or QUIERE.search(texto) or (
                objetivo == "reserva" and (datos.keys() & {"fecha", "hora"} or estado.get("objetivo") == "reserva")):
            return "reserva", Consulta(dominio, catalogo, res, "agenda")
        if AGENDA_EXPLICITA.search(texto) or datos.keys() & {"fecha", "hora"} or estado.get("objetivo") in {"disponibilidad", "reserva"}:
            return "disponibilidad", Consulta(dominio, catalogo, res, "agenda")
        if RECOMENDAR.search(texto) or datos.keys() & {"presupuesto", "minutos", "combinar"}:
            return "recomendar_servicio", Consulta(dominio, catalogo, res, "recomendar")
        return "servicios", Consulta(dominio, catalogo, res, "ficha")

    if not (datos.keys() & {"presupuesto", "minutos", "cantidad"}) and (
            re.search(r"\b(?:opciones|ver|catalogo|categorias?|ofrecen)\b", texto)):
        preferido = "productos" if re.search(r"\b(?:productos?|tienda)\b", texto) else "servicios"
        if preferido in disponibles:
            catalogo = disponibles[preferido][0]
            if categoria_publicada(texto, catalogo):
                return preferido, Consulta(preferido, catalogo, modo="categoria")

    dominio = estado.get("dominio")
    referencial = all(t in RUIDO or t.isdecimal() for t in significativas(claves(texto)))
    if estado.get("ids") and dominio in disponibles and referencial and (
            PRECIO.search(texto) or DURACION.search(texto) or DETALLE.search(texto)):
        catalogo = disponibles[dominio][0]
        objetivo = ("productos" if dominio == "productos" else
                    "precio" if PRECIO.search(texto) else "duracion" if DURACION.search(texto) else "servicios")
        return objetivo, Consulta(dominio, catalogo, modo="ficha_contextual")
    if objetivo == "validar_solicitud":
        if not disponibles:
            return "catalogo_no_disponible", Consulta()
        return ("desconocido" if REF_CATALOGO.search(texto) or len(disponibles) != 2 else "fuera_dominio"), Consulta()
    if objetivo == "fuera_dominio" and len(disponibles) < 2 and (PRECIO.search(texto) or EXISTENCIAS.search(texto)):
        return "catalogo_no_disponible", Consulta()
    if objetivo in {"precio", "duracion", "servicios", "productos"} and not referencial and (
            PRECIO.search(texto) or DURACION.search(texto) or DETALLE.search(texto)):
        return "aclarar_referencia", Consulta(modo="sin_coincidencia")
    if objetivo in {"productos", "stock"} and "productos" in disponibles:
        catalogo = disponibles["productos"][0]
        return objetivo, Consulta("productos", catalogo)
    if objetivo in {"servicios", "precio", "duracion", "reserva", "disponibilidad", "recomendar_servicio"} and "servicios" in disponibles:
        return objetivo, Consulta("servicios", disponibles["servicios"][0])
    return objetivo, Consulta()


REF_CATALOGO = re.compile(r"\b(?:tratamientos?|productos?|servicios?|estudio|cita|turno|agenda)\b")
