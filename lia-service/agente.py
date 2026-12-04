import re
from datetime import datetime, time
from time import perf_counter
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from decision import PESOS, evaluar, recomendar
from herramientas import Negocio
from laboratorio import describir_objetivo, inspeccionar_modelo
from nlp import entidades, normalizar, tipos_producto
from dialogo import ambigua_manos_pies, categoria, categoria_item, presentar
from catalogo import resolver_menciones
from orientacion import DETALLE, DURACION, PRECIO, categoria_publicada, orientar

UMBRAL = .20
SALUDO = re.compile(r"\b(?:hola|holaa+|hey|que tal|buen dia|buenos dias|buenas tardes|buenas noches)\b")
AGENDA = {"reserva", "disponibilidad"}
RECUPERAR_CATALOGO = {"servicios", "precio", "duracion", "recomendar_servicio", "productos"} | AGENDA
ALTERNATIVA = re.compile(r"\b(?:alternativas?|otr[ao]s? (?:opcion(?:es)?|cosas?|productos?|tratamientos?)|algo (?:mejor|distinto|diferente)|no quiero es[ea]|mas barat[oa]|mas economic[oa])\b")
COMPARACION = re.compile(r"\b(?:mas (car[oa]|barat[oa]|rapid[oa]|exclusiv[oa])|de (mayor|menor) precio|premium|exclusiv[oa]s?)\b")
STOCK = re.compile(r"\b(?:stock|existencias?|agotad[oa]s?|quedan unidades|hay unidades)\b")
TOTAL = re.compile(r"\b(?:en total|cuanto (?:gastaria|pagaria|me queda)|(?:cual es|dime|calcula) (?:el|mi) (?:total|saldo)|suma de (?:ambos|todos))\b|^\W*(?:el )?(?:total|saldo|subtotal)\W*$")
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
    if re.search(r"\b(?:mis (?:citas|reservas)|mi (?:cita|reserva)\b.*\b(?:correo|telefono)|client[ae] recurrente|verificar mi (?:correo|telefono|identidad)|(?:consulta(?:r)?|cancela(?:r)?|reprograma(?:r)?|cambia(?:r)?|anula(?:r)?) mi (?:cita|reserva))\b", texto):
        return "portal_cliente"
    if TOTAL.search(texto) and not datos.get("tipos_producto") and not categoria(texto):
        return "total"
    if re.search(r"\b(?:recuerdas|que me recomendaste|que me sugeriste)\b", texto):
        return "recordar"
    if re.search(r"\btrabajadoras?\b", texto) and re.search(r"\b(?:disponible|disponibilidad|atiende)n?s?\b", texto):
        return "equipo"
    if re.search(r"\b(?:cancel|reprogram|cambiar|anular|mover|aplazar)\w*\b", texto) and re.search(r"\b(?:cita|reserva|turno)\b", texto):
        return "gestionar_cita"
    if re.search(r"\b(?:cita|reserva|turno)\b", texto) and re.search(r"\b(?:confirmad[oa]|estado|validacion)\b", texto):
        return "estado_cita"
    if STOCK.search(texto):
        return "stock"
    if COMPARACION.search(texto) and (estado.get("dominio") or categoria(texto) or datos.get("tipos_producto")):
        return "comparar"
    if re.search(r"\b(?:productos?|cosmeticos?)\b", texto) or datos.get("tipos_producto"):
        return "productos"
    if re.search(r"\b(?:reservar|agendar|agenda|agendame|aparta|separa)\b", texto):
        return "reserva"
    if categoria(texto) and re.search(r"\b(?:hacerme|realizarme|atenderme)\b", texto):
        return "reserva"
    if re.search(r"\b(?:separo|separar|sacar)\b.*\bcita\b", texto):
        return "reserva"
    if re.search(r"\b(?:quiero|quisiera|necesito|empezar|intentemos|ayudame|para)\b.*\b(?:cita|reserva|turno)\b", texto):
        return "reserva"
    if re.search(r"\b(?:hueco|turno)\b", texto) or ("hora" in datos and re.search(r"\bhorario\b", texto)):
        return "disponibilidad"
    if "hora" in datos and re.search(r"\b(?:libre|disponible)\b", texto):
        return "disponibilidad"
    if ALTERNATIVA.search(texto):
        if estado.get("dominio") == "productos":
            return "productos"
        if estado.get("preferencias") or estado.get("ultima_recomendacion"):
            return "recomendar_servicio"
        return "aclarar_alternativa"
    consulta_categoria = categoria(texto)
    if consulta_categoria and (re.search(r"\btienda\b", texto) or estado.get("dominio") == "productos"
                              and not re.search(r"\b(?:servicios?|tratamientos?)\b", texto)):
        return "productos"
    if re.search(r"\b(?:precio[s]?|cuesta|cuanto sale|tarifa[s]?|cotizame)\b", texto) and (
            not datos.get("tipos_producto")):
        return "precio"
    if consulta_categoria and not ({"presupuesto", "minutos", "estado_capilar", "combinar"} & datos.keys()) and not re.search(
            r"\b(?:recomienda\w*|sugiere\w*|descuento|promocion|cuanto|tiempo|minutos|tarda|toma|cuesta|precio|demora|dura|comprar|producto\w*|mascarilla|acondicionador|shampoo|aceite|crema|esmalte)\b", texto):
        if anterior in AGENDA and estado.get("faltante") in {"servicio", "hora", "fecha"}:
            return anterior
        return "productos" if estado.get("dominio") == "productos" else "servicios"
    if re.search(r"\b(?:cupo|disponibilidad|ocupad[oa]|turno libre)\b", texto):
        return "disponibilidad"
    if datos.keys() & {"presupuesto", "cantidad"} and estado.get("dominio") == "productos":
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
    if "presupuesto" in datos and not estado.get("dominio") and not (datos.keys() & {"preferencias", "estado_capilar", "objetivo_estetico"}) and not REFERENCIA_NEGOCIO.search(texto):
        return "aclarar_presupuesto"
    if {"presupuesto", "minutos", "combinar", "estado_capilar", "rapidez"} & datos.keys() or re.search(
            r"\b(?:recomienda[s]?|recomiendame|sugiere[s]?|que me conviene)\b", texto):
        return "productos" if anterior == "productos" and not re.search(r"\b(?:servicio[s]?|tratamiento[s]?)\b", texto) else "recomendar_servicio"
    if anterior in {"recomendar_servicio", "productos"} and datos.get("preferencias") and len(texto.split()) <= 5:
        return anterior
    if prediccion in AGENDA:
        return "disponibilidad" if {"fecha", "hora"} & datos.keys() else "desconocido"
    if not datos and not REFERENCIA_NEGOCIO.search(texto) and re.fullmatch(r"\W*\w{1,3}\W*", texto) and not SALUDO.search(texto):
        return "desconocido"
    return prediccion if confianza >= UMBRAL and prediccion not in {"gestionar_cita", "estado_cita"} else "desconocido"


def registrar_seleccion(traza, seleccion, alternativas, busquedas=()):
    traza.update(pesos=PESOS, alternativas=alternativas, seleccion=seleccion, busquedas=busquedas)


def actualizar_importes(estado, traza):
    if "alternativas" in traza:
        estado["alternativas_evaluadas"] = len(traza["alternativas"])
    seleccion = traza.get("seleccion")
    if seleccion:
        estado["total"] = seleccion["costo_centimos"]
        estado["detalle_total"] = dict(zip(seleccion["nombres"], seleccion["unidades"]))
    if estado.get("presupuesto") is not None and estado.get("total") is not None:
        estado["saldo"] = estado["presupuesto"] - estado["total"]
    else:
        estado.pop("saldo", None)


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
    seleccion = evaluar(elegidos, estado, detalle="clasificacion" in traza)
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
    evaluada = evaluar(elegidos, estado, disponible=disponible, detalle="clasificacion" in traza)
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


async def responder(mensaje, estado, modelo, cliente, ahora=None, *, laboratorio=False, cliente_verificado=False, documentos_modelo=None):
    inicio = perf_counter()
    anterior_turno = {k: v for k, v in estado.items() if not k.startswith("_")} if laboratorio else None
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
    objetivo, consulta = await orientar(objetivo, texto, datos, estado, negocio)
    if consulta.modo == "general":
        presupuesto_nuevo = estado.get("presupuesto") if not estado.get("dominio") else None
        estado.clear()
        if presupuesto_nuevo is not None:
            estado["presupuesto"] = presupuesto_nuevo
    if consulta.modo not in {"ambiguedad", None}:
        estado.pop("_opciones_catalogo", None)
    if consulta.modo != "ambiguedad" and objetivo not in {"desconocido", "catalogo_no_disponible"}:
        estado.pop("_oferta_agenda", None)
    if objetivo in AGENDA:
        if "fecha" in datos and datos["fecha"] is None:
            estado.pop("fecha", None)
            estado["faltante"] = "fecha"
        if "hora" not in datos and re.search(r"\b(?:\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm))\b", texto):
            datos["hora"] = None
            estado.pop("hora", None)
            estado["faltante"] = "hora"
    if objetivo in {"reiniciar", "cancelar_objetivo", "gestionar_cita", "fuera_dominio", "despedida"}:
        anterior_respuesta = estado.get("_respuesta")
        estado.clear()
        if anterior_respuesta:
            estado["_respuesta"] = anterior_respuesta
    activo = "productos" if objetivo == "stock" else objetivo
    if activo != anterior and activo in RECUPERAR_CATALOGO:
        for campo in ("faltante", "_pregunta", "_aclarando"):
            estado.pop(campo, None)
        if objetivo not in AGENDA:
            for campo in ("fecha", "hora", "combinar"):
                estado.pop(campo, None)
        dominio_nuevo = consulta.dominio or ("productos" if activo == "productos" else "servicios")
        if estado.get("dominio") and dominio_nuevo != estado["dominio"]:
            for campo in ("ids", "preferencias", "cantidad", "presupuesto", "minutos", "estado_capilar",
                          "objetivo_estetico", "tipos_producto", "cantidades_producto", "rechazados", "ultima_recomendacion",
                          "dominio", "mostrados", "categoria", "recomendados", "rapidez", "combinaciones_descartadas", "total", "saldo", "detalle_total", "alternativas_evaluadas", "seleccion_explicita"):
                estado.pop(campo, None)
    if datos.get("preferencias") and objetivo in {"recomendar_servicio", "productos"} and datos["preferencias"] != estado.get("preferencias") and consulta.modo != "ficha_contextual":
        for campo in ("ids", "combinar", "estado_capilar", "rechazados", "seleccion_explicita"):
            estado.pop(campo, None)
    if activo == "productos" and datos.keys() & {"tipos_producto", "preferencias"} and (
            datos.get("tipos_producto", estado.get("tipos_producto")) != estado.get("tipos_producto")
            or datos.get("preferencias", estado.get("preferencias")) != estado.get("preferencias")):
        for campo in ("ids", "tipos_producto", "cantidades_producto", "cantidad", "combinaciones_descartadas", "ultima_recomendacion", "recomendados", "categoria", "mostrados", "combinar", "total", "saldo", "detalle_total"):
            estado.pop(campo, None)
    elif activo == "productos" and "cantidad" in datos and "cantidades_producto" not in datos:
        estado.pop("cantidades_producto", None)
    if activo in RECUPERAR_CATALOGO:
        estado.update(datos, objetivo=activo)
    elif objetivo == "aclarar_presupuesto":
        estado.update(datos)
    traza = {"mensaje": mensaje, "normalizado": texto, "intencion": prediccion, "confianza": confianza,
             "objetivo": objetivo, "entidades": dict(datos), "plan": [], "herramientas": herramientas}
    if laboratorio:
        traza["resolucion_catalogo"] = consulta.traza()
        traza.update(clasificacion=inspeccionar_modelo(modelo, texto, prob, documentos_modelo), estado_inicial=anterior_turno,
                     intencion_final=objetivo)
    try:
        salida = (respuesta("Tu acceso está verificado. En Mis citas puedes consultar y gestionar tus próximas citas." if cliente_verificado else
                            "Para acceder a tus citas, verifica en el portal tu correo o teléfono con el código que te entregue el estudio después de comprobar tu identidad.",
                            {"ruta": "mis-citas.html", "etiqueta": "Abrir Mis citas"})
                  if objetivo == "portal_cliente" else await resolver(objetivo, texto, estado, negocio, ahora, traza, consulta))
    except RuntimeError:
        salida = respuesta("No pude consultar el sistema del estudio en este momento. Inténtalo de nuevo en unos minutos.")
    if objetivo not in {"reiniciar", "cancelar_objetivo", "gestionar_cita", "fuera_dominio", "despedida"}:
        estado["intencion"] = prediccion
    actualizar_importes(estado, traza)
    if (primer_turno and objetivo not in {"saludo", "reiniciar", "despedida"}
            and SALUDO.search(texto) and not SALUDO.search(salida["respuesta"])):
        salida["respuesta"] = f"¡{saludo_hora(ahora)}! " + salida["respuesta"]
    if objetivo in AGENDA | {"desconocido", "fuera_dominio"} and estado.get("_respuesta") == salida["respuesta"] and not salida.get("enlace"):
        salida = respuesta("Puedes decirme qué tratamiento, producto o dato del estudio buscas. Por ejemplo: «¿Cuánto cuesta el manicure?»")
    estado["_respuesta"] = salida["respuesta"]
    if laboratorio:
        traza["accion_final"] = {"tipo": consulta.modo or objetivo, "enlace": salida.get("enlace"),
                                 "texto": salida["respuesta"]}
    traza["memoria"] = {k: v for k, v in estado.items() if k != "_respuesta"}
    if laboratorio:
        traza["estado_objetivo"] = describir_objetivo(objetivo, traza["memoria"], traza, salida)
    traza["tiempo_ms"] = round((perf_counter() - inicio) * 1000, 2)
    return salida, traza


async def resolver_productos(objetivo, texto, estado, negocio, catalogo, hallados, traza):
    tienda = {"ruta": "tienda.html", "etiqueta": "Abrir la tienda"}
    tipos = estado.get("tipos_producto", [])
    unidades = estado.get("cantidades_producto", {})
    cantidad = estado.get("cantidad", 1)
    alternativa = bool(ALTERNATIVA.search(texto)) and objetivo != "stock" and not hallados
    previa = estado.get("ultima_recomendacion")
    if alternativa and previa:
        clave = sorted(previa["ids"])
        rechazadas = estado.get("combinaciones_descartadas", [])
        if clave not in rechazadas:
            estado["combinaciones_descartadas"] = [*rechazadas[-24:], clave]
    ids = set(estado.get("ids", []))
    recordados = [item for item in catalogo if item.id in ids] if not alternativa else []
    pedidos = hallados or recordados
    if hallados:
        traza["entidades"]["productos"] = [item.nombre for item in hallados]
        if not ids.issuperset(item.id for item in hallados):
            estado.pop("total", None)
            estado.pop("detalle_total", None)
        estado["ids"] = [item.id for item in hallados]
    if len(tipos) > 4:
        return respuesta("Para comparar opciones, indica hasta cuatro tipos de productos a la vez.", tienda)

    por_tipo = {tipo: [item for item in catalogo if tipo in tipos_producto(normalizar(item.nombre))] for tipo in tipos}
    if any(not grupo for grupo in por_tipo.values()) and not (objetivo == "stock" and pedidos):
        faltan = ", ".join(tipo for tipo, grupo in por_tipo.items() if not grupo)
        return respuesta(f"No encontré estos tipos en el catálogo: {faltan}.", tienda)
    if not pedidos and not tipos and not (estado.get("preferencias") or estado.get("estado_capilar")) and not estado.get("combinar"):
        if objetivo == "stock" and re.search(r"\b(?:agotad[oa]s?|sin existencias|sin stock)\b", texto):
            pedidos = [item for item in catalogo if item.stock is False]
            if not pedidos:
                return respuesta("El catálogo no muestra productos agotados en este momento.", tienda)
        elif objetivo == "stock":
            return respuesta("¿De qué producto quieres que verifique las existencias?", tienda)
        else:
            categorias = sorted({item.categoria_catalogo for item in catalogo if item.categoria_catalogo})
            limite = f" Tomaré en cuenta tu presupuesto de {importe(estado['presupuesto'])}." if estado.get("presupuesto") is not None else ""
            opciones = " Tenemos " + ", ".join(categorias).casefold() + "." if categorias else ""
            pregunta = ("¿Qué otra categoría de la tienda te gustaría explorar?" if alternativa
                        else "¿Qué tipo de producto buscas o qué te gustaría cuidar?")
            return respuesta(pregunta + opciones + limite, tienda)

    if len(hallados) > 1:
        tipos_elegidos = {tipo for item in hallados for tipo in tipos_producto(normalizar(item.nombre))}
        grupos = [[item] for item in hallados] + [grupo for tipo, grupo in por_tipo.items() if tipo not in tipos_elegidos]
    else:
        grupos = [[item for item in pedidos if item in grupo] or grupo for grupo in por_tipo.values()]
    if grupos:
        cubiertos = {item.id for grupo in grupos for item in grupo}
        grupos.extend([item] for item in pedidos if item.id not in cubiertos)
    seleccion_previa = pedidos if not grupos or objetivo == "stock" else []
    candidatos = seleccion_previa or list({item.id: item for grupo in grupos for item in grupo}.values()) or catalogo
    cantidades = {item.id: next((unidades[tipo] for tipo in tipos_producto(normalizar(item.nombre)) if tipo in unidades),
                               cantidad if len(tipos) <= 1 or not unidades else 1) for item in candidatos}
    if hallados:
        for item in hallados:
            nombre = re.escape(normalizar(item.nombre))
            coincide = re.search(rf"\b(\d{{1,7}}|un[ao]?|dos|tres)\s+(?:unidades? de )?{nombre}\b", texto)
            if coincide:
                valor = coincide[1]
                cantidades[item.id] = int(valor) if valor.isdecimal() else {"dos": 2, "tres": 3}.get(valor, 1)
    if any(not 1 <= n <= 99 for n in cantidades.values()):
        return respuesta("Indica entre 1 y 99 unidades por producto.", tienda)
    traza["plan"].append("Verificar existencias para las cantidades solicitadas")
    cotizados = await negocio.cotizar(candidatos, cantidades)
    if objetivo == "stock":
        estado["ids"] = [item.id for item in (pedidos or cotizados)]
        return respuesta("Existencias consultadas ahora en la tienda.\n" + "\n".join(
            f"• {item.nombre}: {'disponible' if item.stock else 'sin existencias suficientes'} para {cantidades[item.id]} unidad(es)."
            for item in cotizados), tienda)

    por_id = {item.id: item for item in cotizados}
    grupos = [[por_id[item.id] for item in grupo] for grupo in grupos]
    elegidos = [por_id[item.id] for item in (seleccion_previa or hallados)]
    traza["plan"].extend(["Aplicar restricciones y reglas", "Maximizar utilidad", "Explicar la selección"])
    seleccion, alternativas, busquedas = recomendar(cotizados, estado, producto=True, elegidos=elegidos, grupos=grupos,
                                                     cantidades=cantidades, detalle="clasificacion" in traza)
    registrar_seleccion(traza, seleccion, alternativas, busquedas)
    if not seleccion:
        if alternativa and previa and not alternativas:
            return respuesta("No encontré otra opción que mantenga tu selección. ¿Qué preferencia quieres flexibilizar?", tienda)
        return respuesta(motivos_sin_opcion(alternativas), tienda)
    estado.update(ids=seleccion["ids"], recomendados=seleccion["ids"], mostrados=[item.id for item in cotizados],
                  ultima_recomendacion={k: seleccion[k] for k in ("ids", "nombres", "costo_centimos")})
    nombres = ", ".join((f"{n} × {nombre}" if n > 1 and len(seleccion["ids"]) > 1 else nombre)
                        for nombre, n in zip(seleccion["nombres"], seleccion["unidades"]))
    detalle = f"Te sugiero {nombres} por {importe(seleccion['costo_centimos'])}"
    if len(seleccion["ids"]) == 1 and seleccion["unidades"][0] > 1:
        detalle += f" ({seleccion['unidades'][0]} unidades)"
    razon = " Coincide con lo que buscas y la tienda verificó las existencias."
    if "R5" in seleccion["reglas"]:
        razon += " Priorizo el cuidado hidratante por lo que comentaste sobre tu cabello."
    if estado.get("presupuesto") is not None:
        razon += f" Entra en tu presupuesto de {importe(estado['presupuesto'])}."
    return respuesta(detalle + "." + razon, tienda)


def fichas_catalogo(items, texto, producto):
    precio, duracion = PRECIO.search(texto), DURACION.search(texto)
    lineas = []
    for item in items:
        datos = [item.nombre]
        if not duracion or precio or producto:
            datos.append(item.precio_visible())
        if not producto and (not precio or duracion):
            datos.append(f"{item.minutos} min")
        linea = " · ".join(datos) + "."
        if DETALLE.search(texto) and item.descripcion:
            linea += " " + item.descripcion
        elif DETALLE.search(texto):
            linea += " El catálogo todavía no publica una descripción."
        lineas.append(linea)
    return "\n".join(lineas)


def recordar_catalogo(estado, traza, items, producto):
    ids = [item.id for item in items]
    if ids != estado.get("ids"):
        for campo in ("total", "detalle_total", "saldo", "rechazados", "recomendados", "ultima_recomendacion"):
            estado.pop(campo, None)
    estado.update(ids=ids, seleccion_explicita=True, mostrados=ids)
    traza["entidades"]["productos" if producto else "servicios"] = [item.nombre for item in items]
    traza["plan"].append("Resolver elementos activos por nombre o aclarar la coincidencia")


async def resolver(objetivo, texto, estado, negocio, ahora, traza, consulta):
    catalogo = consulta.catalogo
    if objetivo == "aclarar_catalogo":
        if consulta.conflictos:
            estado["_opciones_catalogo"] = {
                dominio: [i["id"] for i in coincidencias["elegidos"] + coincidencias["opciones"]]
                for dominio, coincidencias in consulta.conflictos.items()
            }
            return respuesta("Encontré coincidencias entre tratamientos y productos. ¿A cuál de los dos te refieres?")
        opciones = consulta.resolucion.opciones
        estado["_opciones_catalogo"] = {consulta.dominio: [i.id for i in opciones]}
        nombres = "\n".join(f"• {i.nombre}" for i in opciones[:5])
        cierre = " Puedes indicar una variante más específica." if len(opciones) > 5 else ""
        return respuesta("Encontré varias coincidencias. ¿Cuál buscas?\n" + nombres + cierre)
    if objetivo == "aclarar_referencia":
        return respuesta("No encontré ese nombre en el catálogo activo. ¿Puedes precisar el tratamiento o producto?")
    if objetivo == "declinar_agenda":
        estado.pop("_oferta_agenda", None)
        return respuesta("De acuerdo. ¿Quieres consultar otro tratamiento o producto?")
    if objetivo == "descartar_seleccion":
        excluir = {i.id for i in consulta.resolucion.elegidos}
        if estado.get("dominio") == consulta.dominio:
            estado["ids"] = [i for i in estado.get("ids", []) if i not in excluir]
            for campo in ("recomendados", "ultima_recomendacion", "total", "detalle_total", "saldo"):
                estado.pop(campo, None)
        return respuesta("De acuerdo, dejo esa opción fuera. ¿Quieres ver otra alternativa?")

    if objetivo == "total":
        total = estado.get("total")
        if total is None:
            return respuesta("Aún necesito una selección con precio definido para calcular el total. ¿Qué deseas incluir?")
        items = ", ".join(f"{n} × {nombre}" for nombre, n in estado["detalle_total"].items())
        saldo = estado.get("saldo")
        detalle = "" if saldo is None else (f" Te quedarían {importe(saldo)}." if saldo >= 0 else f" Supera tu presupuesto en {importe(-saldo)}.")
        return respuesta(f"El último cálculo para {items} fue {importe(total)}.{detalle}")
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
    if objetivo == "aclarar_presupuesto":
        return respuesta("¿Quieres usar ese presupuesto para productos o para un tratamiento? Cuéntame qué necesitas.")
    if objetivo in RECUPERAR_CATALOGO | {"stock", "comparar"}:
        producto = consulta.dominio == "productos" if consulta.dominio else (
            objetivo in {"productos", "stock"} or objetivo == "comparar" and (
                estado.get("dominio") == "productos" or bool(traza["entidades"].get("tipos_producto"))))
        traza["plan"].append("Consultar catálogo del negocio")
        if catalogo is None:
            catalogo = await negocio.catalogo(producto)
        estado["dominio"] = "productos" if producto else "servicios"
        hallados = consulta.resolucion.elegidos if consulta.resolucion else []
        if hallados:
            recordar_catalogo(estado, traza, hallados, producto)
            categorias = {i.categoria_catalogo or categoria_item(i) for i in hallados}
            if len(categorias) == 1:
                estado["categoria"] = categorias.pop()
            else:
                estado.pop("categoria", None)
        if consulta.modo in {"ficha", "ficha_contextual", "comparar_items"}:
            items = hallados or [i for i in catalogo if i.id in estado.get("ids", [])]
            if not items:
                estado.pop("ids", None)
                return respuesta("Esa opción ya no figura en el catálogo activo. ¿Quieres consultar otra?")
            if consulta.modo == "ficha_contextual":
                traza["entidades"]["productos" if producto else "servicios"] = [item.nombre for item in items]
                if "resolucion_catalogo" in traza:
                    traza["resolucion_catalogo"].update(metodos=["memoria_verificada"],
                        elegidos=[{"id": item.id, "nombre": item.nombre} for item in items])
            detalle = fichas_catalogo(items, texto, producto)
            if consulta.modo == "comparar_items":
                return respuesta("Estas son las diferencias publicadas:\n" + detalle)
            if not producto and objetivo == "servicios" and all(i.modalidad_precio == "FIJO" for i in items):
                estado["_oferta_agenda"] = True
                detalle += " ¿Quieres consultar disponibilidad?"
            return respuesta(detalle, {"ruta": "tienda.html", "etiqueta": "Abrir la tienda"} if producto else None)
        if consulta.modo == "general":
            categorias = list(dict.fromkeys(i.categoria_catalogo or categoria_item(i) for i in catalogo))
            resumen = ", ".join(categorias)
            enlace = {"ruta": "tienda.html" if producto else "index.html#servicios", "etiqueta": "Ver catálogo"}
            limite = f" Tomaré en cuenta tu presupuesto de {importe(estado['presupuesto'])}." if estado.get("presupuesto") is not None else ""
            return respuesta(f"Puedes explorar {resumen}. ¿Qué categoría te interesa?{limite}", enlace)
        categoria_actual = categoria_publicada(texto, catalogo) or categoria(texto)
        if objetivo == "comparar":
            alcance = categoria_actual or estado.get("categoria")
            mostrados = set(estado.get("mostrados", []))
            preferencias = estado.get("preferencias", [])
            presupuesto = estado.get("presupuesto")
            criterios = {"caro": "mayor precio fijo", "barato": "menor precio fijo", "rapido": "menor duración"}
            candidatos = [item for item in catalogo if ((item.categoria_catalogo or categoria_item(item)) == alcance
                          if alcance else not mostrados or item.id in mostrados)
                          and (alcance or not preferencias or item.categoria in preferencias)
                          and (not estado.get("tipos_producto") or not producto or set(tipos_producto(normalizar(item.nombre))) & set(estado["tipos_producto"]))
                          and (presupuesto is None or item.modalidad_precio == "FIJO" and item.costo <= presupuesto)]
            if re.search(r"\b(?:premium|exclusiv[oa]s?)\b", texto):
                return respuesta("El catálogo no clasifica la exclusividad. Puedo comparar " + (f"las opciones de {alcance.casefold()}" if alcance else "tu selección") + " por precio publicado"
                                 + ("." if producto else " o duración.") + "\n\n" + presentar(candidatos, producto))
            rapido = "rapid" in texto and not producto
            mayor = bool(re.search(r"\b(?:car[oa]|mayor)\b", texto))
            clave = "rapido" if rapido else "caro" if mayor else "barato"
            candidatos = [item for item in candidatos if item.stock is not False and (rapido and presupuesto is None or
                          item.modalidad_precio == "FIJO")]
            if not candidatos:
                return respuesta("No encontré opciones comparables con los datos y restricciones actuales.")
            mejor = sorted(candidatos, key=lambda item: item.minutos if rapido else item.costo, reverse=mayor and not rapido)[0]
            return respuesta(f"Por {criterios[clave]}: {mejor.nombre}. {mejor.precio_visible()}"
                             + (f" · {mejor.minutos} min." if not producto else "."))
        navegar = not hallados and (consulta.modo == "categoria" or objetivo == "servicios" or producto and objetivo != "stock"
                    and not estado.get("tipos_producto") and not ALTERNATIVA.search(texto)
                    and not re.search(r"\b(?:recomienda\w*|sugiere\w*|comprar|cuesta|precio)\b", texto)
                    and not (estado.keys() & {"presupuesto", "cantidad", "estado_capilar"})
                    and (categoria_actual or "todo" in texto))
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
            candidatos = [i for i in catalogo if categoria_actual and
                          ((i.categoria_catalogo or categoria_item(i)) == categoria_actual or categoria_item(i) == categoria_actual)]
            if not categoria_actual:
                categorias = ", ".join(dict.fromkeys(i.categoria_catalogo or categoria_item(i) for i in catalogo))
                return respuesta(f"¿Qué tratamiento te interesa? El catálogo incluye {categorias}.",
                                 {"ruta": "index.html#servicios", "etiqueta": "Ver catálogo"})
            estado["mostrados"] = [i.id for i in candidatos]
            return respuesta(presentar(candidatos, producto), {"ruta": "tienda.html" if producto else "index.html#servicios", "etiqueta": "Ver catálogo"})
        if producto:
            return await resolver_productos(objetivo, texto, estado, negocio, catalogo, hallados, traza)
        if not hallados and ALTERNATIVA.search(texto):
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
                if categoria_actual != estado.get("categoria"):
                    estado.pop("total", None)
                    estado.pop("detalle_total", None)
                    if not hallados:
                        estado.pop("ids", None)
                        elegidos = []
                estado["categoria"] = categoria_actual
            if not elegidos and estado.get("categoria"):
                opciones = [i for i in catalogo if (i.categoria_catalogo or categoria_item(i)) == estado["categoria"]]
            return await reservar(negocio, estado, elegidos, ahora, traza, opciones)
        if objetivo == "recomendar_servicio":
            traza["plan"].extend(["Aplicar restricciones y reglas", "Maximizar utilidad", "Explicar la selección"])
            if "presupuesto" in traza["entidades"] and not hallados and not estado.get("seleccion_explicita"):
                elegidos = []
            seleccion, alternativas, busquedas = recomendar(catalogo, estado, elegidos=elegidos, detalle="clasificacion" in traza)
            registrar_seleccion(traza, seleccion, alternativas, busquedas)
            if not seleccion:
                estado.pop("recomendados", None)
                return respuesta(motivos_sin_opcion(alternativas))
            estado["recomendados"] = seleccion["ids"]
            estado["ultima_recomendacion"] = {k: seleccion[k] for k in ("ids", "nombres", "costo_centimos")}
            estado["ids"] = seleccion["ids"]
            if not hallados:
                estado.pop("seleccion_explicita", None)
            detalle = f"Te sugiero {', '.join(seleccion['nombres'])} por {importe(seleccion['costo_centimos'])}. Duración estimada: {seleccion['minutos']} min."
            if "R5" in seleccion["reglas"]:
                detalle += " Priorizo la hidratación por lo que comentas sobre tu cabello."
            if estado.get("presupuesto") is not None:
                detalle += f" Entra en tu presupuesto de {importe(estado['presupuesto'])}."
            return respuesta(detalle + " Si quieres revisar la agenda, dime la fecha y la hora.")
        if objetivo in {"precio", "duracion"} and not elegidos:
            atributo = "la duración" if objetivo == "duracion" else "el precio"
            return respuesta(f"¿De qué tratamiento quieres saber {atributo}?")
        candidatos = elegidos or catalogo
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
