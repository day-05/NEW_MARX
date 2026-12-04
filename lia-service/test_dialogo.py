import unittest
from datetime import date

from nlp import normalizar, entidades
from agente import objetivo_para
from dialogo import ambigua_manos_pies, categoria


class DialogoTest(unittest.TestCase):
    def test_horas_coloquiales(self):
        for texto, esperada in [('tres de la tarde', '15:00'), ('3 de la tarde', '15:00'),
                                ('3 pm', '15:00'), ('15:00', '15:00'),
                                ('once de la noche', '23:00'), ('11 pm', '23:00')]:
            self.assertEqual(entidades(texto, date(2026, 12, 3))['hora'], esperada)

    def test_categoria_y_saludo_compuesto(self):
        for texto in ['para pediquiur', 'para pedikiur', 'uñas de los pies']:
            self.assertEqual(categoria(normalizar(texto)), 'Pedicure y cuidado de pies')
        texto = normalizar('Hola buenos días para las uñas')
        self.assertEqual(objetivo_para('saludo', .9, texto, entidades(texto, date.today()), {}), 'servicios')

    def test_comparacion_conserva_dominio(self):
        estado = {'objetivo': 'servicios', 'mostrados': [1, 2], 'dominio': 'servicios'}
        self.assertEqual(objetivo_para('productos', .9, 'el mas caro', {}, estado), 'comparar')
        self.assertEqual(estado['dominio'], 'servicios')

    def test_ambiguedad_manos_pies(self):
        for texto in ('para las uñas', 'uñas', 'quisiera ver uñas'):
            self.assertTrue(ambigua_manos_pies(normalizar(texto)), texto)
        for texto in ('uñas del pie', 'uñas de los pies', 'manicure', 'pedicure', 'uñas de las manos'):
            self.assertFalse(ambigua_manos_pies(normalizar(texto)), texto)
