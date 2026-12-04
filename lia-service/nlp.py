import re
import unicodedata
from datetime import date, timedelta

TIPO_PRODUCTO = re.compile(r"\b(shampoo|mascarilla|acondicionador|aceite|esmalte|crema|gel|serum|locion|cepillo|rizador|exfoliante|lima|kit)(?:s|es)?\b")


def tipos_producto(texto):
    return list(dict.fromkeys(coincidencia[1] for coincidencia in TIPO_PRODUCTO.finditer(re.sub(r"\bsoft gel\b", "", texto))))


def normalizar(texto):
    texto = unicodedata.normalize("NFD", texto.casefold())
    texto = "".join(letra for letra in texto if not unicodedata.combining(letra))
    for original, correccion in {"grasias": "gracias", "prezio": "precio", "serbisios": "servicios",
                                 "shampu": "shampoo", "manicura": "manicure",
                                 "pedicura": "pedicure", "pediquiur": "pedicure", "pedikiur": "pedicure",
                                 "melena": "cabello", "balayagee": "balayage"}.items():
        texto = re.sub(rf"\b{original}\b", correccion, texto)
    return " ".join(texto.split())


def entidades(texto, hoy):
    datos = {}
    monto = r"(\d{1,7}(?:[.,]\d{1,2})?)(?!\d|[.,:]\d)"
    presupuesto = re.search(
        rf"(?:s/\.?|presupuesto(?: (?:de|es|ahora))?|hasta|maximo(?: de)?)\s*{monto}|{monto}\s*(?:soles?|so)\b",
        texto,
    )
    if presupuesto:
        datos["presupuesto"] = int(round(float((presupuesto[1] or presupuesto[2]).replace(",", ".")) * 100))
    tiempo = re.search(r"\b(\d{1,3})\s*(minutos?|min\b|horas?)", texto)
    if tiempo:
        datos["minutos"] = int(tiempo[1]) * (60 if tiempo[2].startswith("hora") else 1)
    fecha = re.search(r"\b(\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}(?:/\d{4})?)\b", texto)
    if fecha:
        valor = fecha[0]
        if "/" in valor:
            partes = [int(p) for p in valor.split("/")]
            valor = f"{partes[2] if len(partes) == 3 else hoy.year:04}-{partes[1]:02}-{partes[0]:02}"
        try:
            datos["fecha"] = date.fromisoformat(valor).isoformat()
        except ValueError:
            datos["fecha"] = None
    else:
        for palabra, delta in (("pasado manana", 2), ("manana", 1), ("hoy", 0)):
            if re.search(rf"\b{palabra}\b", texto) and not re.search(r"\b(?:la|de) manana\b", texto):
                datos["fecha"] = (hoy + timedelta(days=delta)).isoformat()
                break
        if "fecha" not in datos:
            for numero, dia in enumerate(("lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo")):
                if re.search(rf"\b{dia}\b", texto):
                    datos["fecha"] = (hoy + timedelta(days=(numero - hoy.weekday()) % 7 or 7)).isoformat()
                    break
    numeros = {"una": 1, "dos": 2, "tres": 3, "cuatro": 4, "cinco": 5, "seis": 6,
               "siete": 7, "ocho": 8, "nueve": 9, "diez": 10, "once": 11, "doce": 12}
    coloquial = re.search(r"\b(1[0-2]|[1-9]|" + "|".join(numeros) + r") de la (manana|tarde|noche)\b", texto)
    if coloquial:
        valor = numeros.get(coloquial[1]) or int(coloquial[1])
        datos["hora"] = f"{valor % 12 + (12 if coloquial[2] != 'manana' else 0):02}:00"
    hora = re.search(r"\b([01]?\d|2[0-3]):([0-5]\d)\s*(am|pm)?\b|\b(1[0-2]|[1-9])\s*(am|pm)\b", texto)
    if hora:
        numero, minutos = int(hora[1] or hora[4]), int(hora[2] or 0)
        meridiano = hora[3] or hora[5]
        if meridiano and 1 <= numero <= 12:
            numero = numero % 12 + (12 if meridiano == "pm" else 0)
        if not meridiano or int(hora[1] or hora[4]) in range(1, 13):
            datos["hora"] = f"{numero:02}:{minutos:02}"
    cantidad = re.search(r"\b(\d{1,7}|dos|tres|un par de)\s+(?:unidades|frascos|shampoos|mascarillas)", texto)
    if cantidad:
        datos["cantidad"] = {"dos": 2, "tres": 3, "un par de": 2}.get(cantidad[1], cantidad[1])
        datos["cantidad"] = int(datos["cantidad"])
    tipos = tipos_producto(texto)
    if tipos:
        datos["tipos_producto"] = tipos
        unidades = {}
        for tipo in tipos:
            coincidencia = re.search(rf"\b(\d{{1,7}}|{('|').join(numeros)}|un[ao]?|un par de)\s+{tipo}(?:s|es)?\b", texto)
            if coincidencia:
                valor = coincidencia[1]
                unidades[tipo] = int(valor) if valor.isdigit() else numeros.get(valor, 2 if valor == "un par de" else 1)
        if unidades:
            datos["cantidades_producto"] = unidades
    preferencias = categorias_de(texto)
    if preferencias:
        datos["preferencias"] = preferencias
    if re.search(r"\b(?:seco|seca|reseco|reseca|danado|maltratado)\b", texto):
        datos["estado_capilar"] = "seco"
    if re.search(r"\b(?:lacio|alisar|sin frizz|alisado)\b", texto):
        datos["objetivo_estetico"] = "alisar"
    if re.search(r"\b(?:rapido|rapida|apurada|poco tiempo)\b", texto):
        datos["rapidez"] = True
    if re.search(r"\b(?:dos|combinar|combinacion|ambos|par de)\b", texto):
        datos["combinar"] = True
    if re.search(r"\b(?:sin (?:limite de )?presupuesto|sin tope)\b", texto):
        datos["presupuesto"] = None
    return datos


def categorias_de(texto):
    categorias = {
        "cabello": r"cabello|pelo|capilar|alisado|corte|balayage|tinte|shampoos?|acondicionador(?:es)?",
        "unas": r"unas|manicure|pedicure|esmalte|cuticulas",
        "rostro": r"facial|faciales|rostro|cara",
        "cejas": r"ceja|cejas|laminado|microblading|micropigmentacion|brows",
        "pestanas": r"pestanas|lifting|extensiones",
        "bienestar": r"bienestar|masaje|corporal",
        "maquillaje": r"maquillaje|novias?",
    }
    return [nombre for nombre, palabras in categorias.items() if re.search(rf"\b(?:{palabras})\b", texto)]
