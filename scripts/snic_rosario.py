"""Baja el SNIC y los límites de los distritos, y publica lo que sale del SNIC.

    uv run python scripts/snic_rosario.py

Escribe `data/zonas/` (víctimas por distrito de la ciudad), `data/horarios/` (víctimas del
departamento por día y franja horaria) y `data/robos/` (robos por año, de otro archivo del
SNIC). Correrlo cuando el SNIC publique un año nuevo (sale una vez por año).
"""

from datetime import date

from violencia_rosario import horarios, red, robos, zonas


def main() -> None:
    url = zonas.url_svg_distritos()
    limites = zonas.limites_desde_svg(red.get_text(url), zonas.BBOX_DISTRITOS)
    fuente_limites = {
        "nombre": "Municipalidad de Rosario, infomapa (capa distritos_descentralizados)",
        "url": zonas.URL_WMS_DISTRITOS,
        "bajado": date.today().isoformat(),
    }
    csv_snic = red.get_bytes(zonas.URL_SNIC, timeout=180)
    salida = zonas.publicar(csv_snic, limites, "nombre", fuente_limites)
    for anio, fila in salida["victimas"].items():
        print(anio, fila)
    por_horario = horarios.publicar(csv_snic)
    for anio, tabla in por_horario["victimas"].items():
        print(anio, sum(map(sum, tabla)), "sin horario:", por_horario["sin_horario"][anio])
    por_anio = robos.publicar(red.get_bytes(robos.URL_SNIC_DEPARTAMENTOS, timeout=300))
    for anio, v in por_anio["rosario"].items():
        print(anio, v, "país:", por_anio["pais"][anio])


if __name__ == "__main__":
    main()
