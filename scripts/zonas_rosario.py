"""Baja los límites de los distritos y el SNIC, y publica las víctimas por distrito.

    uv run python scripts/zonas_rosario.py

Escribe `data/zonas/distritos.geojson` y `data/zonas/victimas_por_distrito.json`. Correrlo
cuando el SNIC publique un año nuevo (sale una vez por año).
"""

from datetime import date

from violencia_rosario import red, zonas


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


if __name__ == "__main__":
    main()
