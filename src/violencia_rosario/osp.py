"""Infografías mensuales de homicidios del Observatorio de Seguridad Pública (OSP) de Santa Fe.

El OSP publica cada mes una infografía en PDF por zona (provincia, departamento La Capital,
departamento Rosario). Hasta abril de 2025 la de Rosario era de la *ciudad*; desde mayo de
2025 es del *departamento*. Las dos se guardan con su alcance: no son comparables.

El listado está en `ejes/homicidios/` (paginado: `page/2/`, `page/3/`, …). Cada entrada lleva
a una página propia con el PDF en un `<embed>` y un botón de descarga.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from violencia_rosario import red

BASE = "https://www.santafe.gob.ar/ms/osp/"
LISTADO = BASE + "ejes/homicidios/"

MESES = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}

_SLUG = re.compile(
    r"https://www\.santafe\.gob\.ar/ms/osp/informs/"
    r"infografia-mensual-sobre-homicidios-dolosos-ocurridos-en-"
    r"(?P<alcance>el-departamento-rosario|la-ciudad-de-rosario)-"
    r"(?P<mes>[a-z]+)-(?P<anio>\d{4})/"
)
_PDF = re.compile(r'https://www\.santafe\.gob\.ar/[^"\s]+\.pdf', re.IGNORECASE)


@dataclass(frozen=True, order=True)
class Infografia:
    anio: int
    mes: int
    alcance: str  # "departamento" o "ciudad"
    pagina: str


def parsear_listado(html: str) -> list[Infografia]:
    """Las infografías de Rosario de una página del listado, sin repetir y ordenadas."""
    vistas: set[Infografia] = set()
    for m in _SLUG.finditer(html):
        mes = MESES.get(m["mes"])
        if mes is None:
            continue
        alcance = "departamento" if m["alcance"].startswith("el-departamento") else "ciudad"
        vistas.add(Infografia(int(m["anio"]), mes, alcance, m.group(0)))
    return sorted(vistas)


def url_pdf(html_pagina: str) -> str:
    """El PDF de la página de una infografía (el primero que aparece)."""
    m = _PDF.search(html_pagina)
    if m is None:
        raise ValueError("la página no tiene un PDF")
    return m.group(0)


def listar(max_paginas: int = 30) -> list[Infografia]:
    """Recorre el listado hasta una página sin entradas o que ya no existe."""
    todas: set[Infografia] = set()
    for n in range(1, max_paginas + 1):
        url = LISTADO if n == 1 else f"{LISTADO}page/{n}/"
        try:
            html = red.get_text(url)
        except red.urllib.error.HTTPError as exc:
            if exc.code == 404:
                break
            raise
        if "/osp/informs/" not in html:
            break
        todas.update(parsear_listado(html))
    return sorted(todas)
