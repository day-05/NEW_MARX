import re
from datetime import datetime, time
from time import perf_counter
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from decision import PESOS, evaluar, recomendar
from herramientas import Negocio
from nlp import entidades, normalizar
from dialogo import ambigua_manos_pies, categoria, categoria_item, presentar

UMBRAL = .20
SALUDO = re.compile(r"\b(?:hola|holaa+|hey|que tal|buen dia|buenos dias|buenas tardes|buenas noches)\b")
AGENDA = {"reserva", "disponibilidad"}
RECUPERAR_CATALOGO = {"servicios", "precio", "duracion", "recomendar_servicio", "productos"} | AGENDA
ALTERNATIVA = re.compile(r"\b(?:alternativa|otra opcion|no quiero es[ea]|mas barat[oa]|mas economic[oa])\b")
TIPO_PRODUCTO = re.compile(r"\b(shampoo|mascarilla|acondicionador|aceite|esmalte|crema|gel)(?:s|es)?\b")
PEDIDO_ABIERTO = re.compile(r"\b(?:quiero|quisiera|necesito|busco|dame|vendeme)\s+(?:(?:un[ao]?s?|el|la|los|las)\s+)?[a-z]{3,}\b")
REFERENCIA_NEGOCIO = re.compile(r"\b(?:tratamientos?|servicios?|productos?|estudio|citas?|turnos?|reserv\w+|agenda\w*|horarios?|cupos?|pedidos?|pagos?|precios?|contacto|direccion|promociones?)\b")
CANCELAR_OBJETIVO = re.compile(r"^(?:mejor\s+)?(?:cancela(?:lo|la|r)?|olvidalo|dejalo|ya no quiero|ya no deseo|no sigamos|no quiero continuar)(?:\s+(?:esto|eso|lo anterior|(?:agendar|reservar)(?: (?:una|la) cita)?))?(?:\s+por favor)?$")
VARIANTES = {"kiero": "quiero", "aserme": "hacerme", "sejas": "cejas", "solcitos": "soles",
             "pa mi": "para mi", "cuanto sta": "cuanto cuesta", "juntar": "combinar"}


def importe(centimos):
    return f"S/ {centimos / 100:.2f}"


def saludo_hora(ahora):
    if 5 <= ahora.hour < 12:
        return "Buenos días"
    if 12 <= ahora.hour < 19:
        return "Buenas tardes"
    return "Buenas noches"


def menciones(texto, catalogo, *, recomendar_categoria=False):
    singular = re.sub(r"\b(shampoo|mascarilla|acondicionador)s\b", r"\1", texto)
    singular = re.sub(r"\b(shampoo) suaves\b", r"\1 suave", singular)
    coincidencias = []
    for item in catalogo:
        nombre = re.sub(r"\s+\d{3,}$", "", normalizar(item.nombre))
        if recomendar_categoria and nombre == "cejas":
            continue
        coincidencia = re.search(rf"(?<!\w){re.escape(nombre)}(?!\w)", singular)
        if coincidencia:
            coincidencias.append((coincidencia.start(), coincidencia.end(), item))
    if coincidencias:
        return [item for inicio, fin, item in sorted(coincidencias, key=lambda c: (c[0], -c[1])) if not any(
            otro_inicio <= inicio and otro_fin >= fin and (otro_inicio, otro_fin) != (inicio, fin)
            for otro_inicio, otro_fin, _ in coincidencias)]
    palabras = set(re.findall(r"\w+", singular))
    for rubro in ("manicure", "pedicure", "shampoo", "corte", "tinte", "laminado", "alisado", "balayage"):
        if rubro in palabras:
            opciones = [item for item in catalogo if re.search(rf"\b{rubro}\b", normalizar(item.nombre))]
            if len(opciones) == 1:
                return opciones
    return []


def objetivo_para(prediccion, confianza, texto, datos, estado):
    anterior = estado.get("objetivo")
    if re.search(r"\b(?:olvida todo|reiniciar|nueva conversacion|empezar de nuevo)\b", texto):
        return "reiniciar"
    if CANCELAR_OBJETIVO.fullmatch(texto.strip(" .!?¡¿,")):
        return "cancelar_objetivo"
    if re.search(r"\b(?:pronostico|clima|llovera|tiempo hara|temperatura exterior|gasolina)\b", texto):
        return "fuera_dominio"
    if re.search(r"\b(?:carrito|(?:mi|la) bolsa|bolsa de compras)\b", texto):
        return "bolsa"
    if re.search(r"\b(?:recuerdas|que me recomendaste|que me sugeriste)\b", texto):
        return "recordar"
    if re.search(r"\btrabajadoras?\b", texto) and re.search(r"\b(?:disponible|disponibilidad|atiende)n?s?\b", texto):
        return "equipo"
    if ALTERNATIVA.search(texto):
        if anterior in {"productos", "recomendar_servicio"}:
            return anterior
        return "aclarar_alternativa"
    if re.search(r"\b(?:cancel|reprogram|cambiar|anular|mover|aplazar)\w*\b", texto) and re.search(r"\b(?:cita|reserva|turno)\b", texto):
        return "gestionar_cita"
    if re.search(r"\b(?:cita|reserva|turno)\b", texto) and re.search(r"\b(?:confirmad[oa]|estado|validacion)\b", texto):
        return "estado_cita"
    if re.search(r"\b(?:productos?|cosmeticos?)\b", texto) or TIPO_PRODUCTO.search(texto) and not re.search(r"\bsoft gel\b", texto):
        return "productos"
    if re.search(r"\b(?:reservar|agendar|agenda|agendame|aparta|separa)\b", texto):
        return "reserva"
    if re.search(r"\b(?:separo|separar|sacar)\b.*\bcita\b", texto):
        return "reserva"
    if re.search(r"\b(?:quiero|quisiera|necesito|empezar|intentemos|ayudame|para)\b.*\b(?:cita|reserva|turno)\b", texto):
        return "reserva"
    if re.search(r"\b(?:hueco|turno)\b", texto) or ("hora" in datos and re.search(r"\bhorario\b", texto)):
        return "disponibilidad"
    if "hora" in datos and re.search(r"\b(?:libre|disponible)\b", texto):
        return "disponibilidad"
    if re.search(r"\bmas (?:car[oa]|barat[oa]|rapid[oa])\b", texto) and estado.get("mostrados"):
        return "productos" if estado.get("dominio") == "productos" else "servicios"
    consulta_categoria = categoria(texto)
    if consulta_categoria and re.search(r"\btienda\b", texto):
        return "productos"
    if re.search(r"\b(?:precio[s]?|cuesta|cuanto sale|tarifa[s]?|cotizame)\b", texto) and (
            not TIPO_PRODUCTO.search(texto) or re.search(r"\bsoft gel\b", texto)):
        return "precio"
    if consulta_categoria and not ({"presupuesto", "minutos", "estado_capilar", "combinar"} & datos.keys()) and not re.search(
            r"\b(?:recomienda\w*|sugiere\w*|descuento|promocion|cuanto|tiempo|minutos|tarda|toma|cuesta|precio|demora|dura|comprar|producto\w*|mascarilla|acondicionador|shampoo|aceite|crema|esmalte)\b", texto):
        if anterior in AGENDA and estado.get("faltante") in {"servicio", "hora", "fecha"}:
            return anterior
        return "productos" if estado.get("dominio") == "productos" else "servicios"
    if re.search(r"\b(?:cupo|disponibilidad|ocupad[oa]|turno libre)\b", texto):
        return "disponibilidad"
    if anterior == "productos" and "cantidad" in datos:
        return "productos"
    if prediccion == "fuera_dominio" and confianza >= UMBRAL and not datos.get("preferencias"):
        return "fuera_dominio"
    if (PEDIDO_ABIERTO.search(texto) and not REFERENCIA_NEGOCIO.search(texto) and not consulta_categoria
            and not ({"presupuesto", "minutos", "estado_capilar", "rapidez"} & datos.keys())):
        return "validar_solicitud"
    if anterior in AGENDA and {"fecha", "hora"} & datos.keys():
        return anterior
    if anterior == "recomendar_servicio" and estado.get("recomendados") and {"fecha", "hora"} & datos.keys():
        return "disponibilidad"
    if re.search(r"\b(?:dura|demora|duracion|tarda)\b", texto) and "minutos" not in datos:
        return "duracion"
    if re.search(r"\b(?:pedido|seguimiento|recojo)\b", texto):
        return "pedido"
    if re.search(r"\b(?:comprar|venden)\b", texto):
        return "productos"
    if re.search(r"\b(?:precio[s]?|cuesta|cuanto sale|tarifa[s]?)\b", texto):
        return "precio"
    if {"presupuesto", "minutos", "combinar", "estado_capilar", "rapidez"} & datos.keys() or re.search(
            r"\b(?:recomienda[s]?|recomiendame|sugiere[s]?|que me conviene)\b", texto):
        return "productos" if anterior == "productos" and not re.search(r"\b(?:servicio[s]?|tratamiento[s]?)\b", texto) else "recomendar_servicio"
    if anterior in {"recomendar_servicio", "productos"} and datos.get("preferencias") and len(texto.split()) <= 5:
        return anterior
    if prediccion in AGENDA:
        return "disponibilidad" if {"fecha", "hora"} & datos.keys() else "desconocido"
    if not datos and not REFERENCIA_NEGOCIO.search(texto) and re.fullmatch(r"\W*\w{1,3}\W*", texto) and not SALUDO.search(texto):
        return "desconocido"
    return prediccion if confianza >= UMBRAL else "desconocido"


def registrar_seleccion(traza, seleccion, alternativas, busquedas=()):
    traza.update(pesos=PESOS, alternativas=alternativas, seleccion=seleccion, busquedas=busquedas)


def formato_catalogo(items):
    return "\n".join(f"• {i.nombre} · {i.precio_visible()} · {i.minutos} min" for i in items[:10])


def respuesta(texto, enlace=None):
    return {"respuesta": texto, "enlace": enlace}


async def reservar(negocio, estado, elegidos, ahora, traza, opciones=()):
    plan = traza["plan"]
    plan.extend(["Identificar servicios", "Obtener fecha y hora", "Consultar agenda", "Ofrecer formulario"])
    if estado.get("hora"):
        config = await negocio.configuracion()
        intervalo = re.fullmatch(r"\s*(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})\s*", config.get("horario") or "")
        if intervalo and not intervalo[1] <= estado["hora"] < intervalo[2]:
            estado.pop("hora", None)
            estado["faltante"] = "hora"
            return respuesta(f"Esa hora queda fuera del horario publicado ({config['horario']}). ¿Qué otra hora prefieres?")
    if not elegidos:
        estado["faltante"] = "servicio"
        conocidos = " ".join(str(estado[campo]) for campo in ("fecha", "hora") if estado.get(campo))
        detalle = f" Ya tengo {conocidos}." if conocidos else ""
        if opciones:
            return respuesta("Elige el tratamiento para revisar la agenda. Después puedes registrar tus datos y el adelanto en el formulario."
                             + detalle + "\n\n" + presentar(opciones))
        return respuesta("Para separar una cita, elige el servicio, revisamos la agenda y continúas al formulario para registrar tus datos y el adelanto. La confirmación requiere validar el pago."
                         + detalle + " ¿Qué tratamiento quieres consultar?")
    if len(elegidos) > 4:
        return respuesta("Puedo consultar hasta cuatro tratamientos a la vez. Indica cuáles prefieres.")
    seleccion = evaluar(elegidos, estado)
    if not seleccion["factible"]:
        registrar_seleccion(traza, None, [seleccion])
        return respuesta(motivos_sin_opcion([seleccion]))
    faltantes = [campo for campo in ("fecha", "hora") if not estado.get(campo)]
    if faltantes:
        estado["faltante"] = faltantes[0]
        nombres = ", ".join(i.nombre for i in elegidos)
        # Si vuelve a faltar el mismo dato, se reconoce lo ya elegido en vez de repetir la pregunta.
        clave = (faltantes[0], tuple(i.id for i in elegidos))
        repetida = estado.get("_pregunta") == clave
        if faltantes[0] == "fecha":
            pregunta = (f"Sigo con {nombres}. ¿Para qué día la quieres? Por ejemplo, mañana o 21/12."
                        if repetida else f"¿Para qué fecha quieres consultar {nombres}? Por ejemplo, mañana o 21/12.")
        else:
            pregunta = (f"Sigo con {nombres}. ¿A qué hora te gustaría? Por ejemplo, 15:30 o 3 pm."
                        if repetida else "¿A qué hora? Por ejemplo, 15:30 o 3 pm.")
        estado["_pregunta"] = clave
        return respuesta(pregunta)
    fecha, hora = estado["fecha"], estado["hora"]
    inicio = datetime.combine(datetime.fromisoformat(fecha).date(), time.fromisoformat(hora), ahora.tzinfo)
    if inicio <= ahora:
        estado["faltante"] = "fecha"
        estado.pop("fecha")
        estado.pop("hora")
        return respuesta("Esa fecha y hora ya pasaron. ¿Qué otro día y hora te convienen?")
    minutos = inicio.hour * 60 + inicio.minute
    config = await negocio.configuracion()
    intervalo = re.fullmatch(r"\s*(\d{2}):(\d{2})\s*[-–]\s*(\d{2}):(\d{2})\s*", config.get("horario") or "")
    if intervalo:
        apertura, min_apertura, cierre, min_cierre = map(int, intervalo.groups())
        if minutos < apertura * 60 + min_apertura or minutos + seleccion["minutos"] > cierre * 60 + min_cierre:
            estado["faltante"] = "hora"
            estado.pop("hora")
            return respuesta(f"El tratamiento no cabe dentro del horario publicado ({config['horario']}). ¿Qué otra hora prefieres?")
    if minutos + seleccion["minutos"] >= 1440:
        estado["faltante"] = "hora"
        estado.pop("hora")
        return respuesta("El tratamiento terminaría al día siguiente. ¿Puedes indicar una hora más temprana?")
    disponible = await negocio.disponibilidad(elegidos, fecha, hora)
    evaluada = evaluar(elegidos, estado, disponible=disponible)
    registrar_seleccion(traza, evaluada if disponible else None, [evaluada])
    if not disponible:
        estado["faltante"] = "hora"
        estado.pop("hora")
        return respuesta(f"La agenda indica un cruce el {fecha} a las {hora}. ¿Consultamos otra hora?")
    estado.pop("faltante", None)
    parametros = urlencode({"fecha": fecha, "hora": hora, "servicios": ",".join(map(str, evaluada["ids"]))})
    return respuesta(f"La agenda indica disponibilidad el {fecha} a las {hora} para {', '.join(evaluada['nombres'])}. "
                     f"Total estimado: {importe(evaluada['costo_centimos'])}, {evaluada['minutos']} min. "
                     "Puedes continuar al formulario para enviar la solicitud y el adelanto. La confirmación llega después de validar el pago.",
                     {"ruta": "reservar.html?" + parametros, "etiqueta": "Continuar a la reserva"})


def motivos_sin_opcion(alternativas):
    reglas = {regla for alternativa in alternativas for regla in alternativa["reglas"]}
    motivos = [frase for regla, frase in (("R1", "el presupuesto"), ("R4", "el tiempo indicado"),
               ("R2", "las existencias")) if regla in reglas]
    if "R3" in reglas:
        return "Para combinar alisado con coloración, el equipo debe evaluar los tratamientos antes de agendarlos."
    if "R7" in reglas:
        estimadas = [a for a in alternativas if a["reglas"] == ["R7"] or set(a["reglas"]) == {"R5", "R7"}]
        lineas = [f"• {', '.join(a['nombres'])} · {' + '.join(a['precios'])}" for a in estimadas[:3]]
        detalle = "\n" + "\n".join(lineas) if lineas else ""
        limite = " que cumpla con " + " y ".join(motivos) if motivos else " para lo solicitado"
        return ("No encontré una opción con importe definitivo" + limite +
                ". Los tratamientos de importe variable requieren evaluación antes de confirmar precio o reserva." + detalle)
    if reglas == {"R2"}:
        return "La tienda no tiene existencias suficientes para lo que pediste."
    return ("No encontré una alternativa que cumpla con " + " y ".join(motivos) + ".") if motivos else (
        "No encontré una opción en el catálogo para esa selección. Puedes probar otra categoría o tratamiento.")


async def responder(mensaje, estado, modelo, cliente, ahora=None):
    inicio = perf_counter()
    ahora = ahora or datetime.now(ZoneInfo("America/Lima"))
    primer_turno = not estado.get("objetivo")
    texto = normalizar(mensaje)
    for variante, correccion in VARIANTES.items():
        texto = re.sub(rf"\b{variante}\b", correccion, texto)
    prob = modelo.predict_proba([texto])[0]
    indice = prob.argmax()
    prediccion, confianza = str(modelo.classes_[indice]), float(prob[indice])
    datos = entidades(texto, ahora.date())
    objetivo = objetivo_para(prediccion, confianza, texto, datos, estado)
    anterior = estado.get("objetivo")
    herramientas = []
    negocio = Negocio(cliente, herramientas)
    catalogo = None
    if objetivo == "validar_solicitud" or (objetivo == "desconocido" and anterior in AGENDA
            and estado.get("faltante") == "servicio" and re.search(r"\b[a-z]{4,}\b", texto)):
        try:
            catalogo = await negocio.catalogo()
            hallados = menciones(texto, catalogo)
            if hallados:
                objetivo = anterior if anterior in AGENDA else "precio"
            elif objetivo == "validar_solicitud":
                objetivo = "fuera_dominio"
        except RuntimeError:
            objetivo = "catalogo_no_disponible"
    if objetivo in {"reiniciar", "cancelar_objetivo", "gestionar_cita", "fuera_dominio", "despedida"}:
        anterior_respuesta = estado.get("_respuesta")
        estado.clear()
        if anterior_respuesta:
            estado["_respuesta"] = anterior_respuesta
    if objetivo != anterior and objetivo in RECUPERAR_CATALOGO:
        for campo in ("faltante", "_pregunta", "_aclarando"):
            estado.pop(campo, None)
        if objetivo not in AGENDA:
            for campo in ("fecha", "hora", "combinar"):
                estado.pop(campo, None)
        if (objetivo == "productos") != (anterior == "productos"):
            for campo in ("ids", "preferencias", "cantidad", "presupuesto", "minutos", "estado_capilar",
                          "objetivo_estetico", "tipo_producto", "rechazados", "ultima_recomendacion",
                          "dominio", "mostrados", "categoria", "recomendados", "rapidez"):
                estado.pop(campo, None)
    if datos.get("preferencias") and objetivo in {"recomendar_servicio", "productos"} and datos["preferencias"] != estado.get("preferencias"):
        for campo in ("ids", "combinar", "estado_capilar", "rechazados"):
            estado.pop(campo, None)
    if objetivo in RECUPERAR_CATALOGO:
        estado.update(datos, objetivo=objetivo)
    traza = {"mensaje": mensaje, "normalizado": texto, "intencion": prediccion, "confianza": confianza,
             "objetivo": objetivo, "entidades": dict(datos), "plan": [], "herramientas": herramientas}
    try:
        salida = await resolver(objetivo, texto, estado, negocio, ahora, traza, catalogo)
    except RuntimeError:
        salida = respuesta("No pude consultar el sistema del estudio en este momento. Inténtalo de nuevo en unos minutos.")
    if (primer_turno and objetivo not in {"saludo", "reiniciar", "despedida"}
            and SALUDO.search(texto) and not SALUDO.search(salida["respuesta"])):
        salida["respuesta"] = f"¡{saludo_hora(ahora)}! " + salida["respuesta"]
    if objetivo in AGENDA | {"desconocido", "fuera_dominio"} and estado.get("_respuesta") == salida["respuesta"] and not salida.get("enlace"):
        salida = respuesta("Puedes decirme qué tratamiento, producto o dato del estudio buscas. Por ejemplo: «¿Cuánto cuesta el manicure?»")
    estado["_respuesta"] = salida["respuesta"]
    traza["memoria"] = {k: v for k, v in estado.items() if k != "_respuesta"}
    traza["tiempo_ms"] = round((perf_counter() - inicio) * 1000, 2)
    return salida, traza


async def resolver(objetivo, texto, estado, negocio, ahora, traza, catalogo=None):
    if objetivo == "bolsa":
        return respuesta("Puedes ver tu carrito en Mi bolsa.", {"ruta": "tienda.html?bolsa=1", "etiqueta": "Abrir mi bolsa"})
    if objetivo == "equipo":
        return respuesta("Puedo consultar la agenda del estudio para un tratamiento. La asignación de trabajadora la coordina el equipo.")
    if objetivo == "recordar":
        previa = estado.get("ultima_recomendacion")
        if previa:
            return respuesta(f"Te recomendé {', '.join(previa['nombres'])} por {importe(previa['costo_centimos'])}.")
        return respuesta("Todavía no tengo una recomendación en esta conversación. ¿Qué quieres consultar?")
    if objetivo == "aclarar_alternativa":
        return respuesta("¿Buscas otra opción de producto o tratamiento? También puedes indicar tu presupuesto.")
    if objetivo in RECUPERAR_CATALOGO:
        producto = objetivo == "productos"
        traza["plan"].append("Consultar catálogo del negocio")
        if catalogo is None or producto:
            catalogo = await negocio.catalogo(producto)
        estado["dominio"] = "productos" if producto else "servicios"
        categoria_actual = categoria(texto)
        navegar = objetivo == "servicios" or producto and not TIPO_PRODUCTO.search(texto) and not re.search(r"\b(?:recomienda\w*|sugiere\w*|comprar|cuesta|precio)\b", texto) and not ({"presupuesto", "cantidad", "estado_capilar"} & traza["entidades"].keys()) and (categoria_actual or "todo" in texto)
        if navegar:
            if objetivo == "servicios" and ambigua_manos_pies(texto):
                opciones = [i for i in catalogo if categoria_item(i) in
                            ("Manicure y uñas", "Pedicure y cuidado de pies")]
                estado["mostrados"] = [i.id for i in opciones]
                estado.pop("categoria", None)
                if estado.get("_aclarando") == "manos_pies":
                    inicio = "Estas son las opciones de manicure y pedicure."
                else:
                    estado["_aclarando"] = "manos_pies"
                    inicio = ("Tenemos servicios de manicure y pedicure. "
                              "¿Buscas un tratamiento para las manos o para los pies?")
                return respuesta(inicio + ("\n\n" + presentar(opciones) if opciones else ""),
                                 {"ruta": "index.html#servicios", "etiqueta": "Ver catálogo"})
            if categoria_actual:
                if categoria_actual != estado.get("categoria"):
                    estado.pop("ids", None)
                estado["categoria"] = categoria_actual
                estado.pop("_aclarando", None)
            elif re.search(r"\bservicios\b", texto):
                estado.pop("categoria", None)
            candidatos = [i for i in catalogo if not estado.get("categoria") or categoria_item(i) == estado["categoria"]]
            if re.search(r"\bmas (?:car[oa]|barat[oa]|rapid[oa])\b", texto) and candidatos:
                rapidez = "rapid" in texto
                comparables = candidatos if rapidez else [i for i in candidatos if i.modalidad_precio == "FIJO"]
                if not comparables:
                    return respuesta("No hay importes definitivos para comparar en esa categoría. Estas opciones requieren evaluación.\n" + presentar(candidatos))
                clave = (lambda i: i.minutos) if rapidez else (lambda i: i.costo)
                candidatos = [sorted(comparables, key=clave, reverse="car" in texto)[0]]
                estado["ids"] = [candidatos[0].id]
            estado["mostrados"] = [i.id for i in candidatos]
            return respuesta(presentar(candidatos, producto), {"ruta": "tienda.html" if producto else "index.html#servicios", "etiqueta": "Ver catálogo"})
        hallados = menciones(texto, catalogo, recomendar_categoria=objetivo == "recomendar_servicio")
        if producto and re.search(r"\bagotad[oa]s?\b|\bsin stock\b", texto):
            agotados = [i.nombre for i in catalogo if i.stock is False]
            return respuesta("Actualmente agotados: " + ", ".join(agotados) + "." if agotados
                             else "Actualmente no aparecen productos agotados en el catálogo.",
                             {"ruta": "tienda.html", "etiqueta": "Abrir la tienda"})
        if producto:
            tipo = TIPO_PRODUCTO.search(texto)
            if not tipo and ALTERNATIVA.search(texto):
                estado.pop("tipo_producto", None)
            if tipo:
                estado["tipo_producto"] = tipo[1]
                if not hallados and not ALTERNATIVA.search(texto):
                    estado.pop("ids", None)
            if estado.get("tipo_producto"):
                catalogo = [i for i in catalogo if re.search(rf"\b{estado['tipo_producto']}\b", normalizar(i.nombre))]
        if hallados:
            estado["ids"] = [i.id for i in hallados]
            traza["entidades"]["productos" if producto else "servicios"] = [i.nombre for i in hallados]
        elif ALTERNATIVA.search(texto):
            anteriores = estado.get("ultima_recomendacion")
            if anteriores and re.search(r"\bmas (?:barat[oa]|economic[oa])\b", texto):
                limite = max(0, anteriores["costo_centimos"] - 1)
                estado["presupuesto"] = min(estado["presupuesto"], limite) if estado.get("presupuesto") is not None else limite
            estado["rechazados"] = list(set(estado.get("rechazados", [])) | set(estado.pop("ids", []))
                                         | set(anteriores["ids"] if anteriores else []))
        if not hallados and estado.get("rechazados"):
            catalogo = [i for i in catalogo if i.id not in estado["rechazados"]]
        elegidos = hallados or [i for i in catalogo if i.id in estado.get("ids", [])]
        if objetivo in AGENDA:
            opciones = []
            if categoria_actual:
                estado["categoria"] = categoria_actual
            if not elegidos and estado.get("categoria"):
                opciones = [i for i in catalogo if categoria_item(i) == estado["categoria"]]
                if len(opciones) == 1:
                    elegidos = opciones
                    estado["ids"] = [i.id for i in opciones]
            return await reservar(negocio, estado, elegidos, ahora, traza, opciones)
        if objetivo in {"productos", "recomendar_servicio"}:
            traza["plan"].extend(["Aplicar restricciones y reglas", "Maximizar utilidad", "Explicar la selección"])
            cantidad = estado.get("cantidad", 1)
            if producto and not 1 <= cantidad <= 99:
                return respuesta("Indica cuántas unidades quieres comprar, entre 1 y 99.")
            if "presupuesto" in traza["entidades"] and not hallados:
                elegidos = []
            if producto and cantidad > 1:
                catalogo = await negocio.cotizar(elegidos or catalogo, cantidad)
                elegidos = [item for item in catalogo if any(i.id == item.id for i in elegidos)]
            seleccion, alternativas, busquedas = recomendar(catalogo, estado, producto=producto, elegidos=elegidos)
            registrar_seleccion(traza, seleccion, alternativas, busquedas)
            if not seleccion:
                estado.pop("recomendados", None)
                return respuesta(motivos_sin_opcion(alternativas))
            estado["recomendados"] = seleccion["ids"]
            estado["ultima_recomendacion"] = {k: seleccion[k] for k in ("ids", "nombres", "costo_centimos")}
            if not producto:
                estado["ids"] = seleccion["ids"]
            detalle = f"Te sugiero {', '.join(seleccion['nombres'])} por {importe(seleccion['costo_centimos'])}"
            detalle += f" ({cantidad} unidades)." if producto and cantidad > 1 else "."
            if not producto:
                detalle += f" Duración estimada: {seleccion['minutos']} min."
            if "R5" in seleccion["reglas"]:
                detalle += " Priorizo la hidratación por lo que comentas sobre tu cabello."
            if estado.get("presupuesto") is not None:
                detalle += f" Entra en tu presupuesto de {importe(estado['presupuesto'])}."
            if producto:
                return respuesta(detalle + " La tienda vuelve a validar el stock al comprar.",
                                 {"ruta": "tienda.html", "etiqueta": "Abrir la tienda"})
            return respuesta(detalle + " Si quieres revisar la agenda, dime la fecha y la hora.")
        if objetivo == "duracion" and not elegidos:
            return respuesta("¿De qué servicio quieres saber la duración?")
        candidatos = (elegidos or catalogo) if objetivo != "servicios" else catalogo
        return respuesta(formato_catalogo(candidatos) or "Por ahora no hay servicios activos en el catálogo.",
                         {"ruta": "index.html#servicios", "etiqueta": "Ver todos los servicios"})
    if objetivo in {"horarios", "ubicacion", "humano"}:
        config = await negocio.configuracion()
        if objetivo == "horarios":
            horario = config.get("horario")
            return respuesta(f"Horario publicado por el estudio: {horario}." if horario else "El estudio todavía no publicó su horario.")
        if objetivo == "ubicacion":
            direccion = config.get("direccion")
            return respuesta(f"Dirección publicada: {direccion}." if direccion else "La dirección exacta todavía no está publicada en la configuración.")
        contacto = " · ".join(str(config[c]) for c in ("telefono", "email") if config.get(c))
        return respuesta(f"Puedes contactar al estudio por {contacto}." if contacto else "El estudio todavía no publicó un contacto.")
    mensajes = {
        "saludo": "¡Hola! Soy LÍA. Puedo consultar tratamientos, recomendar según tu presupuesto y revisar la agenda.",
        "reiniciar": "¡Hola de nuevo! Empezamos desde cero. ¿Qué te gustaría consultar del estudio?",
        "cancelar_objetivo": "Dejé de seguir la consulta anterior. Las citas y pedidos registrados se mantienen. ¿En qué te ayudo ahora?",
        "fuera_dominio": "Esa solicitud queda fuera de lo que puedo gestionar. Puedo orientarte sobre tratamientos, productos y horarios del estudio.",
        "desconocido": "¿Puedes darme un poco más de detalle? Puedo ayudarte con tratamientos, productos, precios y horarios del estudio.",
        "catalogo_no_disponible": "Ahora no pude verificar si esa opción está en el catálogo del estudio. Inténtalo en unos minutos.",
        "despedida": "¡Hasta luego! Aquí estaré si quieres preparar otra visita.",
        "pedido": "Consulta tu pedido con el número y la clave privada en Seguimiento. Escribe la clave solo en esa página.",
        "gestionar_cita": "Para cambiar o cancelar una cita registrada, contacta al estudio. Puedo consultar otro horario para orientarte.",
        "estado_cita": "La disponibilidad no confirma una cita. El equipo valida el adelanto de una solicitud registrada antes de confirmarla. Si ya la enviaste, contacta al estudio para consultar su estado.",
        "pagos": "La reserva explica el flujo del adelanto y del comprobante. En la tienda, revisa los medios que aparezcan en tu checkout.",
        "promociones": "No hay una fuente de promociones en el sistema del estudio. Puedo mostrarte los precios publicados.",
    }
    if objetivo == "pedido":
        return respuesta(mensajes[objetivo], {"ruta": "seguimiento.html", "etiqueta": "Consultar mi pedido"})
    return respuesta(mensajes.get(objetivo, "Puedo ayudarte con tratamientos, productos, precios y citas del estudio. ¿Qué quieres consultar?"))
