import unittest

from catalogo import resolver_menciones
from decision import Item


def item(id_, nombre):
    return Item(id_, nombre, 3300, 30, "", None)


class ResolucionTest(unittest.TestCase):
    def test_prioriza_nombre_largo_y_conserva_menciones_separadas(self):
        base = item(1, "Diseño de cejas")
        henna = item(2, "Diseño de cejas con henna")
        r = resolver_menciones("Compara diseño de ceja con henna vs diseño de cejas", [base, henna])
        self.assertEqual(r.elegidos, [henna, base])
        self.assertFalse(r.opciones)

    def test_ambiguedad_no_depende_del_orden(self):
        a = item(1, "Tratamiento capilar nutritivo")
        b = item(2, "Tratamiento facial nutritivo")
        for opciones in ([a, b], [b, a]):
            with self.subTest(opciones=opciones):
                r = resolver_menciones("¿Tienen nutritivo?", opciones)
                self.assertFalse(r.elegidos)
                self.assertCountEqual(r.opciones, [a, b])
        self.assertEqual(resolver_menciones("Nutritivo", [a, b], contexto=[b.id]).elegidos, [b])

    def test_acepta_aproximacion_solo_si_hay_ancla(self):
        nuevo = item(26, "Masaje craneal relajante")
        self.assertEqual(resolver_menciones("Masaje craneall relajante", [nuevo]).elegidos, [nuevo])
        self.assertEqual(resolver_menciones("Masaje cableado", [nuevo]).elegidos, [])

    def test_no_completa_sufijo_de_nombre_fuera_del_catalogo(self):
        base = item(1, "Aceite capilar")
        self.assertEqual(resolver_menciones("Aceite capilar fotoprotector", [base]).elegidos, [])
        nuevo = item(8, "Aceite capilar fotoprotector")
        self.assertEqual(resolver_menciones("Aceite capilar fotoprotector", [base, nuevo]).elegidos, [nuevo])
        self.assertEqual(resolver_menciones("Aceite capilar fotoprotector", [base]).elegidos, [])

    def test_no_promueve_empates_de_nombre_a_una_eleccion(self):
        a, b = item(1, "Shampoo suave"), item(2, "Champú suave")
        r = resolver_menciones("¿Tienen champú suave?", [a, b])
        self.assertFalse(r.elegidos)
        self.assertCountEqual(r.opciones, [a, b])
