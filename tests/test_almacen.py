import copy

import pytest
from test_infografia import NOV_2026

from violencia_rosario import almacen

FUENTE = {"pagina": "p", "pdf": "x.pdf", "sha256": "abc"}


def test_guardar_y_cargar_ida_y_vuelta(tmp_path):
    ruta = almacen.guardar(almacen.a_dict(NOV_2026, FUENTE, "prueba"), tmp_path)
    assert ruta == tmp_path / "departamento" / "2026-11.json"
    assert almacen.cargar(tmp_path) == [NOV_2026]


def test_no_guarda_una_lectura_invalida(tmp_path):
    mala = copy.deepcopy(NOV_2026)
    mala.acumulado = 80
    with pytest.raises(ValueError):
        almacen.guardar(almacen.a_dict(mala, FUENTE, "prueba"), tmp_path)
    assert not list(tmp_path.rglob("*.json"))


def test_serie_mensual_gana_la_infografia_mas_nueva():
    vieja = copy.deepcopy(NOV_2026)
    vieja.mes = 10
    vieja.ultimos_13 = [(2025, 10, 5)] + [(2025, 11, 8)] + NOV_2026.ultimos_13[1:-1]
    filas = almacen.serie_mensual([NOV_2026, vieja])
    por_mes = {(f["anio"], f["mes"]): f for f in filas}
    assert len(filas) == 14
    assert por_mes[(2025, 10)]["victimas"] == 5
    assert por_mes[(2025, 10)]["infografia"] == "2026-10"
    assert por_mes[(2025, 11)]["victimas"] == 9  # corregido en la de noviembre
    assert por_mes[(2025, 11)]["infografia"] == "2026-11"


def test_resumen_usa_la_lectura_mas_nueva(tmp_path):
    vieja = copy.deepcopy(NOV_2026)
    vieja.mes = 10
    vieja.ultimos_13 = [(2025, 10, 5)] + [(2025, 11, 8)] + NOV_2026.ultimos_13[1:-1]
    vieja.acumulado = 78
    vieja.total_mes = 10
    vieja.serie = {**NOV_2026.serie, 2026: 78}
    for lec in (vieja, NOV_2026):
        almacen.guardar(almacen.a_dict(lec, FUENTE, "prueba"), tmp_path)
    r = almacen.resumen(almacen.cargar_dicts(tmp_path))
    assert (r["anio"], r["hasta_mes"], r["acumulado"]) == (2026, 11, 87)
    assert r["serie_enero_mes"]["2022"] == 264
    assert r["fuente"] == {"pagina": "p", "pdf": "x.pdf"}
