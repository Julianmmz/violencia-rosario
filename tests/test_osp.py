import pytest

from violencia_rosario import osp

B = "https://www.santafe.gob.ar/ms/osp/informs/infografia-mensual-sobre-homicidios-dolosos-ocurridos-en-"

# Recorte con la estructura real del listado (17/12/2026): cada entrada aparece dos veces
# (título y "Ver Informe") y se mezclan otras zonas.
LISTADO = f"""
<h2><a href="{B}el-departamento-rosario-noviembre-2026/" >Noviembre 2026</a></h2>
<a class="wp-block-read-more" href="{B}el-departamento-rosario-noviembre-2026/">Ver Informe</a>
<h2><a href="{B}el-departamento-la-capital-noviembre-2026/">La Capital</a></h2>
<h2><a href="{B}la-provincia-de-santa-fe-noviembre-2026/">Provincia</a></h2>
<h2><a href="{B}el-departamento-rosario-septiembre-2025/">Septiembre 2025</a></h2>
<h2><a href="{B}la-ciudad-de-rosario-abril-2025/">Ciudad, abril 2025</a></h2>
"""


def test_parsear_listado_solo_rosario_sin_repetidos_y_ordenado():
    infos = osp.parsear_listado(LISTADO)
    assert [(i.anio, i.mes, i.alcance) for i in infos] == [
        (2025, 4, "ciudad"),
        (2025, 9, "departamento"),
        (2026, 11, "departamento"),
    ]
    assert infos[-1].pagina == B + "el-departamento-rosario-noviembre-2026/"


def test_url_pdf_toma_el_embed():
    pdf = (
        "https://www.santafe.gob.ar/ms/wp-content/uploads/sites/46/2026/12/"
        "Infografia-Homicidios-Rosario-11.2026.pdf"
    )
    html = f'<embed src="{pdf}" type="application/pdf"><a href="{pdf}" download>'
    assert osp.url_pdf(html) == pdf


def test_url_pdf_sin_pdf_falla():
    with pytest.raises(ValueError):
        osp.url_pdf("<p>nada</p>")
