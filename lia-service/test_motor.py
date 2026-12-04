import unittest
from datetime import date
from itertools import product

from decision import Item, PESOS, buscar, evaluar, inferir
from nlp import entidades, normalizar


class MotorTest(unittest.TestCase):
    def test_entidades_y_normalizacion(self):
        texto = normalizar("¡Manicura MAÑANA 3 PM! S/ 52,50 y 40 minutos")
        datos = entidades(texto, date(2026, 12, 3))
        self.assertEqual(datos["fecha"], "2026-12-04")
        self.assertEqual(datos["hora"], "15:00")
        self.assertEqual(datos["presupuesto"], 5250)
        self.assertEqual(datos["minutos"], 40)
        self.assertEqual(datos["preferencias"], ["unas"])
        self.assertEqual(entidades("hasta s/ 85.", date(2026, 12, 3))["presupuesto"], 8500)

    def test_restricciones_acumuladas_y_compatibilidad(self):
        items = [Item(1, "Alisado", 2000, 20, "", None), Item(2, "Tinte", 4000, 50, "", None)]
        alternativa = evaluar(items, {"presupuesto": 5000, "minutos": 60})
        self.assertFalse(alternativa["factible"])
        self.assertEqual(alternativa["reglas"], ["R1", "R3", "R4"])
        self.assertIsNone(alternativa["utilidad"])
        self.assertTrue(evaluar(items[:1], {"presupuesto": 2000})["factible"])
        self.assertAlmostEqual(sum(PESOS.values()), 1)

    def test_a_estrella_frente_a_greedy(self):
        items = [
            Item(1, "Alisado", 1000, 30, "", None),
            Item(2, "Corte de cabello", 1200, 30, "", None),
            Item(3, "Tinte", 100, 20, "Tratamiento de cejas", None),
            Item(4, "Diseño de cejas", 2000, 20, "", None),
        ]
        # Para este escenario, asignar explícitamente rubros evita depender de los nombres.
        class ItemDeCategoria(Item):
            @property
            def categoria(self):
                return "cabello" if self.id < 3 else "cejas"

        rubros = [ItemDeCategoria(**vars(i)) for i in items]
        astar = buscar(rubros, ["cabello", "cejas"], {}, "A*")
        greedy = buscar(rubros, ["cabello", "cejas"], {}, "Greedy")
        self.assertEqual(astar["solucion"]["ids"], (2, 3))
        self.assertEqual(astar["solucion"]["costo_centimos"], 1300)
        self.assertEqual(greedy["solucion"]["costo_centimos"], 3000)

    def test_inferencia_difusa_diferente_y_acotada(self):
        datos = inferir(.17)
        self.assertNotAlmostEqual(datos["mamdani"], datos["sugeno"])
        for metodo in ("mamdani", "sugeno"):
            valores = [inferir(x)[metodo] for x in (0, .25, .5, .75, 1)]
            self.assertEqual(valores, sorted(valores))
            self.assertTrue(all(0 <= valor <= 1 for valor in valores))

    def test_precio_estimado_no_garantiza_un_presupuesto(self):
        desde = Item(1, "Balayage", None, 70, "", None, "DESDE", 18000, 24000)
        cotizado = Item(2, "Maquillaje de novia", None, 90, "", None, "COTIZACION")
        qa = evaluar((desde,), {"presupuesto": 20000})
        self.assertEqual(qa["estado_precio"], "estimada")
        self.assertFalse(qa["factible"])
        self.assertIsNone(qa["utilidad"])
        self.assertEqual(qa["precios"], ["S/ 180.00 a S/ 240.00 (rango referencial)"])
        qp = evaluar((cotizado,), {"presupuesto": 20000})
        self.assertIsNone(qp["costo_centimos"])
        self.assertEqual(qp["estado_precio"], "requiere_cotizacion")

    def test_a_estrella_coincide_con_enumeracion_bajo_restricciones(self):
        cabello = [Item(1, "Alisado capilar", 14000, 70, "", None),
                   Item(2, "Hidratación capilar", 11000, 40, "", None)]
        cejas = [Item(3, "Diseño de cejas", 4000, 20, "", None),
                 Item(4, "Laminado de cejas", 9000, 45, "", None)]
        for presupuesto, minutos in product((10000, 15000, 25000), (45, 60, 120)):
            estado = {"presupuesto": presupuesto, "minutos": minutos}
            factibles = [valor["costo_centimos"] for opciones in product(cabello, cejas)
                         if (valor := evaluar(opciones, estado))["factible"]]
            solucion = buscar(cabello + cejas, ["cabello", "cejas"], estado, "A*")["solucion"]
            self.assertEqual(solucion["costo_centimos"] if solucion else None, min(factibles, default=None))


if __name__ == "__main__":
    unittest.main()
