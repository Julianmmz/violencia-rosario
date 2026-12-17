"""Los datos guardados en el repo tienen que seguir pasando los controles."""

import csv
import json

from violencia_rosario import almacen
from violencia_rosario.infografia import validar


def test_todas_las_lecturas_guardadas_son_validas():
    lecturas = almacen.cargar()
    assert lecturas, "no hay lecturas en data/"
    for lec in lecturas:
        assert validar(lec) == [], f"{lec.anio}-{lec.mes:02d}"


def test_la_serie_publicada_sale_de_las_lecturas():
    with almacen.SERIE.open(encoding="utf-8") as f:
        publicada = [
            {**r, "anio": int(r["anio"]), "mes": int(r["mes"]), "victimas": int(r["victimas"])}
            for r in csv.DictReader(f)
        ]
    assert publicada == almacen.serie_mensual(almacen.cargar())


def test_el_resumen_publicado_sale_de_las_lecturas():
    publicado = json.loads(almacen.RESUMEN.read_text(encoding="utf-8"))
    assert publicado == almacen.resumen(almacen.cargar_dicts())
