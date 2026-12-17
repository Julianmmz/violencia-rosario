"""Víctimas de homicidio por distrito de Rosario, a partir del SNIC.

El SNIC (SAT-HD) trae, para cada víctima, el radio censal del hecho con las coordenadas de su
centro. Acá esas coordenadas se usan **solo para contar**: cada víctima se asigna al distrito
municipal que contiene el centro de su radio y se publica la cantidad por distrito y año. No
se guardan ni se publican puntos, radios ni ningún otro dato de las víctimas.

- `data/zonas/distritos.geojson`: los seis distritos (límites de la Municipalidad), con
  coordenadas redondeadas para que pese poco.
- `data/zonas/victimas_por_distrito.json`: víctimas por distrito y año, más las que el SNIC
  no ubica (sin coordenadas o fuera de los distritos), con la fuente de cada parte.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import re
import xml.etree.ElementTree as ET
from collections.abc import Iterable, Iterator
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data" / "zonas"
LIMITES = DATA / "distritos.geojson"
CONTEOS = DATA / "victimas_por_distrito.json"

URL_SNIC = "https://cloud-snic.minseg.gob.ar/Bases/SAT/HD/SAT-HD-BU.csv"
DEPARTAMENTO_ROSARIO = "82084"
LOCALIDAD_ROSARIO = "270"
SIN_UBICAR = "sin_ubicar"

Anillo = list[list[float]]


def en_anillo(x: float, y: float, anillo: Anillo) -> bool:
    """Ray casting: True si (x, y) está adentro del anillo (cerrado o no)."""
    adentro = False
    n = len(anillo)
    j = n - 1
    for i in range(n):
        xi, yi = anillo[i][0], anillo[i][1]
        xj, yj = anillo[j][0], anillo[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            adentro = not adentro
        j = i
    return adentro


def en_geometria(x: float, y: float, geometria: dict) -> bool:
    """Polygon o MultiPolygon de GeoJSON, con agujeros."""
    if geometria["type"] == "Polygon":
        poligonos = [geometria["coordinates"]]
    elif geometria["type"] == "MultiPolygon":
        poligonos = geometria["coordinates"]
    else:
        raise ValueError(f"geometría no soportada: {geometria['type']}")
    for exterior, *agujeros in poligonos:
        if en_anillo(x, y, exterior) and not any(en_anillo(x, y, a) for a in agujeros):
            return True
    return False


def zona_de(lon: float, lat: float, zonas: list[tuple[str, dict]]) -> str | None:
    for nombre, geometria in zonas:
        if en_geometria(lon, lat, geometria):
            return nombre
    return None


def victimas_rosario(
    filas: Iterable[dict[str, str]],
) -> Iterator[tuple[int, float | None, float | None]]:
    """(año, lon, lat) de cada víctima de la ciudad de Rosario. Sin coordenadas: None."""
    for f in filas:
        if (
            f["tipo_persona"] != "Víctima"
            or f["departamento_id"] != DEPARTAMENTO_ROSARIO
            or f["localidad_id"] != LOCALIDAD_ROSARIO
        ):
            continue
        try:
            lon, lat = float(f["longitud_radio"]), float(f["latitud_radio"])
        except ValueError:
            lon = lat = None
        yield int(f["anio"]), lon, lat


def contar(
    victimas: Iterable[tuple[int, float | None, float | None]], zonas: list[tuple[str, dict]]
) -> dict[int, dict[str, int]]:
    """{año: {distrito: víctimas, ..., "sin_ubicar": víctimas}}, con todos los distritos."""
    conteo: dict[int, dict[str, int]] = {}
    for anio, lon, lat in victimas:
        fila = conteo.setdefault(anio, {nombre: 0 for nombre, _ in zonas} | {SIN_UBICAR: 0})
        zona = zona_de(lon, lat, zonas) if lon is not None and lat is not None else None
        fila[zona or SIN_UBICAR] += 1
    return dict(sorted(conteo.items()))


def redondear(geometria: dict, decimales: int = 4) -> dict:
    """Coordenadas redondeadas (4 decimales ≈ 10 m), sin puntos repetidos seguidos."""

    def anillo(a: Anillo) -> Anillo:
        salida: Anillo = []
        for p in a:
            q = [round(p[0], decimales), round(p[1], decimales)]
            if not salida or salida[-1] != q:
                salida.append(q)
        return salida

    if geometria["type"] == "Polygon":
        coords = [anillo(a) for a in geometria["coordinates"]]
    else:
        coords = [[anillo(a) for a in pol] for pol in geometria["coordinates"]]
    return {"type": geometria["type"], "coordinates": coords}


def publicar(
    csv_snic: bytes, limites: dict, campo_nombre: str, fuente_limites: dict[str, str]
) -> dict:
    """Cuenta las víctimas por distrito y escribe los dos archivos de `data/zonas/`."""
    zonas = [
        (str(f["properties"][campo_nombre]).strip(), redondear(f["geometry"]))
        for f in limites["features"]
    ]
    filas = csv.DictReader(io.StringIO(csv_snic.decode("utf-8-sig")))
    conteo = contar(victimas_rosario(filas), zonas)
    salida = {
        "alcance": "ciudad de Rosario",
        "distritos": [nombre for nombre, _ in zonas],
        "victimas": {str(a): v for a, v in conteo.items()},
        "fuente": {
            "victimas": {
                "nombre": "SNIC, Sistema de Alerta Temprana de Homicidios Dolosos (SAT-HD)",
                "url": URL_SNIC,
                "sha256": hashlib.sha256(csv_snic).hexdigest(),
                "licencia": "CC BY 4.0",
            },
            "limites": fuente_limites,
        },
    }
    DATA.mkdir(parents=True, exist_ok=True)
    geo = {
        "type": "FeatureCollection",
        "features": [
            {"type": "Feature", "properties": {"nombre": n}, "geometry": g} for n, g in zonas
        ],
    }
    LIMITES.write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    CONTEOS.write_text(json.dumps(salida, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return salida


# Límites: la Municipalidad publica los distritos en su servidor de mapas (infomapa) solo por
# WMS, sin WFS. El WMS devuelve SVG: cada distrito es un <path> en píxeles y su nombre un
# <text> adentro. Como el pedido va en EPSG:4326, píxel → lon/lat es lineal.
URL_WMS_DISTRITOS = "https://infomapa.rosario.gov.ar/wms/divisionesAdministrativas"
BBOX_DISTRITOS = (-60.8333, -33.0457, -60.568, -32.8639)  # oeste, sur, este, norte


def url_svg_distritos(ancho: int = 2048, alto: int = 1673) -> str:
    """El WMS acepta hasta 2048 px de lado: ~12 m por píxel, de sobra para seis distritos."""
    o, s, e, n = BBOX_DISTRITOS
    return (
        f"{URL_WMS_DISTRITOS}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap"
        f"&LAYERS=distritos_descentralizados&STYLES=&SRS=EPSG:4326&BBOX={o},{s},{e},{n}"
        f"&WIDTH={ancho}&HEIGHT={alto}&FORMAT=image/svg%2Bxml"
    )


def _nombre_distrito(texto: str) -> str:
    """'DISTRITO SUDOESTE' → 'Sudoeste'."""
    return texto.strip().removeprefix("DISTRITO").strip().capitalize()


def limites_desde_svg(svg: str, bbox: tuple[float, float, float, float]) -> dict:
    """GeoJSON con un polígono por distrito, a partir del SVG del WMS.

    Solo toma los <path> con borde (los distritos; los recuadros grises de las etiquetas no
    tienen). Cada path se nombra con la etiqueta que cae adentro; si una etiqueta no cae en
    ningún distrito, o cae en dos, falla: mejor no publicar que publicar mal.
    """
    raiz = ET.fromstring(svg.encode())
    ns = "{http://www.w3.org/2000/svg}"
    ancho, alto = float(raiz.get("width", 0)), float(raiz.get("height", 0))
    o, s, e, n = bbox

    def a_lonlat(x: float, y: float) -> list[float]:
        return [o + x / ancho * (e - o), n - y / alto * (n - s)]

    poligonos: list[list[list[list[float]]]] = []
    for p in raiz.iter(f"{ns}path"):
        if not p.get("stroke"):
            continue
        anillos = []
        for sub in re.split(r"[Zz]", p.get("d", "")):
            nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", sub)]
            if len(nums) >= 6:
                anillo = [a_lonlat(nums[i], nums[i + 1]) for i in range(0, len(nums) - 1, 2)]
                anillos.append(anillo + [anillo[0]])
        if anillos:
            poligonos.append(anillos)

    features = []
    for t in raiz.iter(f"{ns}text"):
        lon, lat = a_lonlat(float(t.get("x", 0)), float(t.get("y", 0)))
        dentro = [
            pol
            for pol in poligonos
            if en_geometria(lon, lat, {"type": "Polygon", "coordinates": pol})
        ]
        if len(dentro) != 1:
            raise ValueError(f"la etiqueta {t.text!r} cae en {len(dentro)} distritos")
        features.append(
            {
                "type": "Feature",
                "properties": {"nombre": _nombre_distrito(t.text or "")},
                "geometry": {"type": "Polygon", "coordinates": dentro[0]},
            }
        )
    if not features:
        raise ValueError(f"el WMS no devolvió distritos: {svg[:200]!r}")
    if len(features) != len(poligonos):
        raise ValueError(f"{len(poligonos)} polígonos y {len(features)} etiquetas")
    return {"type": "FeatureCollection", "features": features}
