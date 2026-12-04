"""Datos observados del clasificador operativo para la interfaz de sustentación."""
import re
from collections import Counter
from math import exp, isclose, log1p, sqrt


def inspeccionar_modelo(modelo, texto, probabilidades, documentos=None):
    union, estimador = (paso for _, paso in modelo.steps)
    matriz = union.transform([texto])
    puntuaciones = estimador.decision_function(matriz)[0]
    clase = int(probabilidades.argmax())
    nombres = union.get_feature_names_out()
    pesos = estimador.coef_[clase]
    origen = {}
    for rama, vectorizador in union.transformer_list:
        conteo = Counter(vectorizador.build_analyzer()(texto))
        activos = [(termino, n, float(vectorizador.idf_[vectorizador.vocabulary_[termino]]))
                   for termino, n in conteo.items() if termino in vectorizador.vocabulary_]
        norma = sqrt(sum((n * idf) ** 2 for _, n, idf in activos))
        for termino, n, idf in activos:
            df = round((1 + documentos) / exp(idf - 1) - 1) if documentos else None
            if df is not None and (not 1 <= df <= documentos or not isclose(log1p((documentos - df) / (1 + df)) + 1, idf)):
                df = None
            origen[f"{rama}__{termino}"] = {"tf": n, "idf": idf, "norma": norma, "df": df}
    caracteristicas = [{"termino": str(nombres[i]), "tfidf": float(v), "coeficiente": float(pesos[i]),
                        "aporte": float(v * pesos[i]), **origen[nombres[i]]} for i, v in zip(matriz.indices, matriz.data)]
    return {"tokens": re.findall(r"\w+", texto), "documentos_idf": documentos, "intercepto": float(estimador.intercept_[clase]),
            "activas": len(caracteristicas), "suma_aportes": sum(c["aporte"] for c in caracteristicas),
            "caracteristicas": sorted(caracteristicas, key=lambda c: abs(c["aporte"]), reverse=True)[:16],
            "clases": [{"intencion": str(i), "puntuacion": float(z), "probabilidad": float(p)}
                       for i, z, p in zip(modelo.classes_, puntuaciones, probabilidades)]}


def describir_objetivo(objetivo, memoria, traza, salida):
    precondiciones = []
    if objetivo in {"reserva", "disponibilidad"}:
        deseado = "Consultar un turno para los servicios elegidos con fecha y hora válidas."
        turno = next((h for h in reversed(traza["herramientas"]) if h["herramienta"] == "agenda"), {})
        for nombre, valor in (("Servicio elegido", memoria.get("ids")), ("Fecha", memoria.get("fecha")),
                              ("Hora", memoria.get("hora"))):
            precondiciones.append({"condicion": nombre, "estado": "cumplida" if valor else "pendiente", "valor": valor})
        disponibilidad = turno.get("disponible")
        precondiciones.append({"condicion": "Agenda sin cruce", "estado": "sin consultar" if disponibilidad is None else
                              "cumplida" if disponibilidad else "incumplida", "valor": disponibilidad})
        logrado = (salida.get("enlace") or {}).get("ruta", "").startswith("reservar.html?")
    elif objetivo in {"recomendar_servicio", "productos"} and "Maximizar utilidad" in traza["plan"]:
        deseado = "Seleccionar una alternativa factible de mayor utilidad para la intención actual."
        evaluadas = traza.get("alternativas", [])
        precondiciones.append({"condicion": "Catálogo consultado", "estado": "cumplida" if any(
            h["herramienta"] in {"servicios", "productos"} and h["estado"] == "ok" for h in traza["herramientas"]) else "sin confirmar"})
        precondiciones.append({"condicion": "Alternativa factible", "estado": "cumplida" if traza.get("seleccion") else
                              "incumplida" if evaluadas else "sin evaluar", "valor": sum(a["factible"] for a in evaluadas)})
        logrado = bool(traza.get("seleccion"))
    else:
        deseado = "Responder la consulta o solicitar el dato que falte."
        logrado = None
    return {"deseado": deseado, "precondiciones": precondiciones, "logrado": logrado}
