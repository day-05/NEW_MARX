import hashlib
import json
import argparse
from pathlib import Path
from time import perf_counter

import joblib
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import FeatureUnion, make_pipeline
from sklearn.svm import LinearSVC

from nlp import normalizar

RAIZ = Path(__file__).resolve().parent
MODELO = RAIZ / "modelo.joblib"
EVIDENCIA = RAIZ.parent / "docs" / "evidencias-ia" / "metricas.json"
SEMILLA = 42


def evaluar(modelo, x, y, etiquetas):
    inicio = perf_counter()
    predicciones = modelo.predict(x)
    ms = (perf_counter() - inicio) * 1000 / len(x)
    resultados = classification_report(y, predicciones, labels=etiquetas, output_dict=True, zero_division=0)
    return {
        "accuracy": accuracy_score(y, predicciones), "f1_macro": resultados["macro avg"]["f1-score"],
        "precision_macro": resultados["macro avg"]["precision"], "recall_macro": resultados["macro avg"]["recall"],
        "por_clase": resultados, "matriz": confusion_matrix(y, predicciones, labels=etiquetas).tolist(),
        "inferencia_ms_por_mensaje": ms,
        "predicciones": [{"mensaje": mensaje, "esperada": real, "predicha": predicha}
                         for mensaje, real, predicha in zip(x, y, predicciones)],
    }


def entrenar(base=False):
    origen = (RAIZ / "intenciones.json").read_bytes()
    ampliacion = (RAIZ / "intenciones-v2.json").read_bytes()
    datos = json.loads(origen)
    nuevos = json.loads(ampliacion)
    grupos = {fase: [(texto, etiqueta) for etiqueta, ejemplos in datos.items() for texto in ejemplos[fase]]
              for fase in ("entrenamiento", "prueba")}
    grupos["independiente"] = [(texto, etiqueta) for etiqueta, ejemplos in nuevos.items() for texto in ejemplos["independiente"]]
    agregados = [(texto, etiqueta) for etiqueta, ejemplos in nuevos.items() for texto in ejemplos["entrenamiento"]]
    extension = json.loads((RAIZ / "intenciones-v3.json").read_text(encoding="utf-8"))
    if not base:
        agregados.extend((texto, etiqueta) for etiqueta, ejemplos in extension.items() for texto in ejemplos)
    normalizados = [normalizar(texto).strip("¡!¿?. ") for grupo in (*grupos.values(), agregados) for texto, _ in grupo]
    if len(set(normalizados)) != len(normalizados):
        raise ValueError("Hay mensajes duplicados después de normalizar.")
    x, y = map(list, zip(*(grupos["entrenamiento"] + ([] if base else agregados))))
    x_prueba, y_prueba = map(list, zip(*grupos["prueba"]))
    x_indep, y_indep = map(list, zip(*grupos["independiente"]))
    etiquetas = sorted(datos)
    modelos = {
        "Regresión logística": LogisticRegression(C=12, max_iter=500, random_state=SEMILLA),
        "Naive Bayes": MultinomialNB(alpha=0.2),
        "SVM lineal": LinearSVC(random_state=SEMILLA),
        "Random Forest": RandomForestClassifier(n_estimators=150, random_state=SEMILLA, n_jobs=1),
    }
    evidencia = {"dataset": "sintético en español peruano", "version": "v1" if base else "v3",
                 "sha256_extension": hashlib.sha256((RAIZ / "intenciones-v3.json").read_bytes()).hexdigest(),
                 "sha256_dataset": hashlib.sha256(origen).hexdigest(),
                 "sha256_ampliacion": hashlib.sha256(ampliacion).hexdigest(),
                 "sklearn": sklearn.__version__, "semilla": SEMILLA, "entrenamiento": len(x),
                 "prueba": len(x_prueba), "prueba_independiente": len(x_indep), "etiquetas": etiquetas, "modelos": {}}
    pliegues = StratifiedKFold(5, shuffle=True, random_state=SEMILLA)
    for nombre, estimador in modelos.items():
        modelo = make_pipeline(FeatureUnion([
            ("palabras", TfidfVectorizer(preprocessor=normalizar, ngram_range=(1, 2))),
            ("caracteres", TfidfVectorizer(preprocessor=normalizar, analyzer="char_wb", ngram_range=(3, 5))),
        ]), estimador)
        inicio = perf_counter()
        modelo.fit(x, y)
        ms_entrenar = (perf_counter() - inicio) * 1000
        evidencia["modelos"][nombre] = {
            **evaluar(modelo, x_prueba, y_prueba, etiquetas),
            "f1_macro_cv": cross_val_score(modelo, x, y, cv=pliegues, scoring="f1_macro").tolist(),
            "entrenamiento_ms": ms_entrenar,
            "independiente": evaluar(modelo, x_indep, y_indep, etiquetas),
        }
        if nombre == "Regresión logística" and not base:
            joblib.dump(modelo, MODELO, compress=3)
    destino = EVIDENCIA if not base else RAIZ.parent / "docs" / "qa" / "metricas-v1.json"
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(evidencia, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for nombre, resultado in evidencia["modelos"].items():
        independiente = resultado["independiente"]
        print(f"{nombre}: histórica {resultado['accuracy']:.3f}/{resultado['f1_macro']:.3f}, "
              f"independiente {independiente['accuracy']:.3f}/{independiente['f1_macro']:.3f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", action="store_true", help="Reproduce v1 sin reemplazar el modelo de ejecución.")
    entrenar(parser.parse_args().base)
