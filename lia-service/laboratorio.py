"""Datos observados del clasificador operativo para la interfaz de sustentación."""
import re
from collections import Counter
from math import sqrt


def inspeccionar_modelo(modelo, texto, probabilidades):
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
        origen.update({f"{rama}__{termino}": {"tf": n, "idf": idf, "norma": norma} for termino, n, idf in activos})
    caracteristicas = [{"termino": str(nombres[i]), "tfidf": float(v), "coeficiente": float(pesos[i]),
                        "aporte": float(v * pesos[i]), **origen[nombres[i]]} for i, v in zip(matriz.indices, matriz.data)]
    return {"tokens": re.findall(r"\w+", texto), "intercepto": float(estimador.intercept_[clase]),
            "activas": len(caracteristicas), "suma_aportes": sum(c["aporte"] for c in caracteristicas),
            "caracteristicas": sorted(caracteristicas, key=lambda c: abs(c["aporte"]), reverse=True)[:16],
            "clases": [{"intencion": str(i), "puntuacion": float(z), "probabilidad": float(p)}
                       for i, z, p in zip(modelo.classes_, puntuaciones, probabilidades)]}
