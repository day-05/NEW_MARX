"""Evalúa el V3 persistido en frases nuevas. No escribe datasets ni ajusta modelos."""
import hashlib
import json
from difflib import SequenceMatcher
from pathlib import Path
from time import perf_counter

import joblib
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

from nlp import normalizar

RAIZ = Path(__file__).resolve().parent


def leer(nombre):
    return json.loads((RAIZ / nombre).read_text(encoding="utf-8"))


def canon(mensaje):
    return normalizar(mensaje).strip(" ¿?¡!.,")


def main():
    base = leer("intenciones.json")
    v2 = leer("intenciones-v2.json")
    v3 = leer("intenciones-v3.json")
    nuevas = leer("evaluacion-catalogo-v3.json")
    distribucion = {etiqueta: {"base": len(base[etiqueta]["entrenamiento"]), "v2": len(v2[etiqueta]["entrenamiento"]),
                               "v3": len(v3.get(etiqueta, [])), "historica": len(base[etiqueta]["prueba"]),
                               "independiente_v3": len(v2[etiqueta]["independiente"])} for etiqueta in sorted(base)}
    historicos = [canon(t) for fuente in (base, v2) for grupo in fuente.values() for parte in grupo.values() for t in parte]
    historicos.extend(canon(t) for textos in v3.values() for t in textos)
    casos = [(t, i) for i, textos in nuevas.items() for t in textos]
    etiquetas = sorted(nuevas)
    assert etiquetas == sorted(base)
    todos = [canon(t) for t, _ in casos]
    assert len(set(todos)) == len(todos) and not set(todos).intersection(historicos)
    maximos = [max(SequenceMatcher(None, t, previo).ratio() for previo in historicos) for t in todos]
    assert max(maximos) < .90, "Evaluación demasiado próxima a un registro histórico"
    ruta = RAIZ / "modelo.joblib"
    modelo = joblib.load(ruta)
    x, y = zip(*casos)
    comienzo = perf_counter()
    prob = modelo.predict_proba(x)
    media = (perf_counter() - comienzo) * 1000 / len(x)
    pred = modelo.classes_[prob.argmax(axis=1)]
    informe = classification_report(y, pred, labels=etiquetas, output_dict=True, zero_division=0)
    print(json.dumps({"modelo_sha256": hashlib.sha256(ruta.read_bytes()).hexdigest(),
        "distribucion": distribucion, "n": len(y), "similitud_maxima_secuencias": max(maximos),
        "accuracy": accuracy_score(y, pred), "macro": informe["macro avg"], "por_clase": informe,
        "inferencia_ms_por_mensaje": media, "matriz": confusion_matrix(y, pred, labels=etiquetas).tolist(),
        "etiquetas": etiquetas, "predicciones": [{"mensaje": t, "esperada": e, "predicha": str(p),
        "confianza": float(c)} for t, e, p, c in zip(x, y, pred, prob.max(axis=1))]}, ensure_ascii=True, indent=2))


if __name__ == "__main__":
    main()
