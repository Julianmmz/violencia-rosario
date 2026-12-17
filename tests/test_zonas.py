import pytest

from violencia_rosario import zonas

CUADRADO = {"type": "Polygon", "coordinates": [[[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]]]}
CON_AGUJERO = {
    "type": "Polygon",
    "coordinates": [
        [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]],
        [[1, 1], [3, 1], [3, 3], [1, 3], [1, 1]],
    ],
}
MULTI = {
    "type": "MultiPolygon",
    "coordinates": [
        [[[10, 0], [12, 0], [12, 2], [10, 2], [10, 0]]],
        [[[20, 0], [22, 0], [22, 2], [20, 2], [20, 0]]],
    ],
}


def test_en_geometria():
    assert zonas.en_geometria(2, 2, CUADRADO)
    assert not zonas.en_geometria(5, 2, CUADRADO)
    assert zonas.en_geometria(0.5, 0.5, CON_AGUJERO)
    assert not zonas.en_geometria(2, 2, CON_AGUJERO)
    assert zonas.en_geometria(21, 1, MULTI)
    assert not zonas.en_geometria(15, 1, MULTI)


def fila(anio, lon, lat, tipo="Víctima", depto="82084", loc="270"):
    return {
        "tipo_persona": tipo,
        "departamento_id": depto,
        "localidad_id": loc,
        "anio": str(anio),
        "longitud_radio": lon,
        "latitud_radio": lat,
    }


def test_victimas_rosario_filtra_y_lee_coordenadas():
    filas = [
        fila(2022, "1.5", "2"),
        fila(2022, "", ""),
        fila(2022, "1", "1", tipo="Imputado"),
        fila(2022, "1", "1", loc="999"),
        fila(2022, "1", "1", depto="82000"),
    ]
    assert list(zonas.victimas_rosario(filas)) == [(2022, 1.5, 2.0), (2022, None, None)]


def test_contar_incluye_todos_los_distritos_y_los_sin_ubicar():
    z = [("A", CUADRADO), ("B", MULTI)]
    victimas = [(2023, 1, 1), (2022, 2, 2), (2022, 11, 1), (2022, None, None), (2022, 50, 50)]
    assert zonas.contar(victimas, z) == {
        2022: {"A": 1, "B": 1, "sin_ubicar": 2},
        2023: {"A": 1, "B": 0, "sin_ubicar": 0},
    }


def test_redondear_saca_puntos_repetidos():
    g = {"type": "Polygon", "coordinates": [[[0.00001, 0], [0.00002, 0], [1, 1], [0, 0]]]}
    assert zonas.redondear(g) == {
        "type": "Polygon",
        "coordinates": [[[0.0, 0.0], [1.0, 1.0], [0.0, 0.0]]],
    }


SVG = """<?xml version="1.0" encoding="UTF-8"?>
<svg version="1.1" width="100" height="50" xmlns="http://www.w3.org/2000/svg">
<path fill="#51bdaa" stroke="#231f20" d="M 0 0 L 50 0 L 50 50 L 0 50 L 0 0 z"/>
<path fill="#a68fbd" stroke="#231f20" d="M 50 0 L 100 0 L 100 50 L 50 50 z"/>
<path fill="#c0c0c0" d="M 10 10 L 20 10 L 20 20 z"/>
<text x="20" y="25">DISTRITO NORTE</text>
<text x="70" y="25">DISTRITO SUDOESTE</text>
</svg>"""


def test_limites_desde_svg_pasa_a_lonlat_y_nombra():
    geo = zonas.limites_desde_svg(SVG, (0, 0, 10, 5))
    nombres = [f["properties"]["nombre"] for f in geo["features"]]
    assert nombres == ["Norte", "Sudoeste"]
    norte = geo["features"][0]["geometry"]["coordinates"][0]
    assert norte[:4] == [[0.0, 5.0], [5.0, 5.0], [5.0, 0.0], [0.0, 0.0]]
    assert norte[-1] == norte[0]


def test_limites_desde_svg_falla_si_una_etiqueta_no_cae_en_un_distrito():
    malo = SVG.replace('x="70"', 'x="200"')
    with pytest.raises(ValueError):
        zonas.limites_desde_svg(malo, (0, 0, 10, 5))


def test_limites_desde_svg_falla_si_no_hay_distritos():
    vacio = '<svg width="10" height="10" xmlns="http://www.w3.org/2000/svg"></svg>'
    with pytest.raises(ValueError):
        zonas.limites_desde_svg(vacio, (0, 0, 1, 1))
