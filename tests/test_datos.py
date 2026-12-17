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


def test_victimas_por_distrito_coherentes_con_los_limites():
    from violencia_rosario import zonas

    conteos = json.loads(zonas.CONTEOS.read_text(encoding="utf-8"))
    limites = json.loads(zonas.LIMITES.read_text(encoding="utf-8"))
    nombres = [f["properties"]["nombre"] for f in limites["features"]]
    assert sorted(conteos["distritos"]) == sorted(nombres)
    assert len(nombres) == 6
    for anio, fila in conteos["victimas"].items():
        assert set(fila) == {*nombres, zonas.SIN_UBICAR}, anio
        assert all(v >= 0 for v in fila.values())
        # Casi todas las víctimas tienen distrito: si no, cambió algo en la fuente.
        assert fila[zonas.SIN_UBICAR] <= 0.05 * sum(fila.values()), anio


def test_homicidios_por_horario_coherentes():
    from violencia_rosario import horarios

    h = json.loads(horarios.SALIDA.read_text(encoding="utf-8"))
    assert h["horas_por_franja"] * horarios.FRANJAS == 24
    assert len(h["dias"]) == 7
    for anio, tabla in h["victimas"].items():
        assert len(tabla) == 7 and all(len(d) == horarios.FRANJAS for d in tabla), anio
        total = sum(map(sum, tabla))
        assert total > 0, anio
        assert h["sin_horario"][anio] <= 0.05 * (total + h["sin_horario"][anio]), anio


def test_robos_anuales_coherentes():
    from violencia_rosario import robos

    r = json.loads(robos.SALIDA.read_text(encoding="utf-8"))
    anios = sorted(map(int, r["rosario"]))
    assert anios == list(range(anios[0], anios[-1] + 1)), "años con huecos"
    for a, v in r["rosario"].items():
        assert 0 < v["hechos"] < r["pais"][a], a
        assert v["tasa"] > 0, a
