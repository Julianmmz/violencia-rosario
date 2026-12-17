import copy

import pytest

from violencia_rosario.infografia import Lectura, diferencias, meses_esperados, validar

# Infografía del departamento Rosario de noviembre de 2026, leída a mano el 17/12/2026.
NOV_2026 = Lectura(
    anio=2026,
    mes=11,
    alcance="departamento",
    ultimos_13=[
        (2025, 11, 9),
        (2025, 12, 11),
        (2026, 1, 9),
        (2026, 2, 4),
        (2026, 3, 13),
        (2026, 4, 8),
        (2026, 5, 7),
        (2026, 6, 7),
        (2026, 7, 4),
        (2026, 8, 8),
        (2026, 9, 8),
        (2026, 10, 10),
        (2026, 11, 9),
    ],
    acumulado=87,
    total_mes=9,
    serie={
        2014: 230,
        2015: 214,
        2016: 172,
        2017: 149,
        2018: 185,
        2019: 153,
        2020: 194,
        2021: 226,
        2022: 264,
        2023: 242,
        2024: 87,
        2025: 104,
        2026: 87,
    },
)


def test_meses_esperados_cruza_el_anio():
    assert meses_esperados(2026, 1, 3) == [(2025, 11), (2025, 12), (2026, 1)]


def test_la_infografia_real_es_coherente():
    assert validar(NOV_2026) == []


def test_un_mes_mal_leido_rompe_el_acumulado():
    mala = copy.deepcopy(NOV_2026)
    mala.ultimos_13[4] = (2026, 3, 18)  # un 13 leído como 18
    assert any("suman 92" in p for p in validar(mala))


def test_el_ultimo_mes_tiene_que_ser_el_total_del_mes():
    mala = copy.deepcopy(NOV_2026)
    mala.total_mes = 6
    assert any("total del mes" in p for p in validar(mala))


def test_faltan_meses():
    mala = copy.deepcopy(NOV_2026)
    del mala.ultimos_13[2]
    assert any("12 meses no son" in p for p in validar(mala))


def test_doce_meses_tambien_valen():
    corta = copy.deepcopy(NOV_2026)
    del corta.ultimos_13[0]
    assert validar(corta) == []


def test_menos_de_doce_meses_no():
    corta = copy.deepcopy(NOV_2026)
    del corta.ultimos_13[:2]
    assert any("tienen que ser 12 o 13" in p for p in validar(corta))


def test_la_serie_tiene_que_terminar_en_el_acumulado():
    mala = copy.deepcopy(NOV_2026)
    mala.serie[2026] = 78
    assert any("serie dice 78" in p for p in validar(mala))


def test_la_serie_no_puede_tener_huecos():
    mala = copy.deepcopy(NOV_2026)
    del mala.serie[2019]
    assert any("la serie no va" in p for p in validar(mala))


def test_diferencias_entre_dos_meses_seguidos():
    vieja = copy.deepcopy(NOV_2026)
    vieja.ultimos_13[-2] = (2026, 10, 9)  # en el informe anterior octubre tenía uno menos
    assert diferencias(vieja, NOV_2026) == [(2026, 10, 9, 10)]


def test_no_se_comparan_alcances_distintos():
    otra = copy.deepcopy(NOV_2026)
    otra.alcance = "ciudad"
    with pytest.raises(ValueError):
        diferencias(otra, NOV_2026)
