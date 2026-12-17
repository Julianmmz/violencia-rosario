"""Carga las 23 infografías leídas a mano (por Claude, mirando cada imagen) el 17/12/2026.

Se corre una sola vez: `uv run python scripts/cargar_lecturas_iniciales.py INDICE.json`, donde
INDICE.json tiene la fuente (página, PDF, sha256) de cada PDF bajado. Cada lectura pasa por
`validar()` antes de guardarse. Las infografías nuevas las va a leer el lector automático.

Notas de la fuente:
- Las de enero a abril de 2025 están publicadas como "ciudad de Rosario", pero la imagen dice
  "Departamento Rosario" y sus meses coinciden con las del departamento: se cargan como
  departamento.
- La de enero de 2025 trae 12 meses (las demás, 13).
- En la de abril de 2026 la última barra dice "ABRIL '25": es abril de 2026 (los totales cierran).
"""

import json
import sys

from violencia_rosario import almacen
from violencia_rosario.infografia import Lectura

LEIDO_POR = "Claude, lectura de la imagen (17/12/2026)"

# (año, mes): (primer año y mes de las barras, barras, acumulado, total del mes, serie 2014–)
LECTURAS = {
    (2025, 1): (
        (2024, 2),
        [7, 11, 10, 8, 5, 7, 3, 2, 9, 6, 5, 19],
        19,
        19,
        [28, 28, 18, 18, 21, 13, 23, 15, 28, 26, 17, 19],
    ),
    (2025, 2): (
        (2024, 2),
        [7, 11, 10, 8, 5, 7, 3, 2, 9, 7, 5, 21, 10],
        31,
        10,
        [57, 28, 35, 28, 36, 22, 50, 39, 49, 58, 24, 31],
    ),
    (2025, 3): (
        (2024, 3),
        [11, 10, 8, 5, 7, 3, 2, 9, 7, 5, 21, 9, 7],
        37,
        7,
        [78, 29, 51, 42, 53, 44, 66, 58, 63, 80, 35, 37],
    ),
    (2025, 4): (
        (2024, 4),
        [10, 8, 5, 7, 3, 2, 9, 7, 5, 21, 9, 7, 9],
        46,
        9,
        [103, 89, 70, 54, 82, 57, 70, 79, 98, 102, 45, 46],
    ),
    (2025, 5): (
        (2024, 5),
        [8, 5, 7, 3, 2, 9, 7, 5, 21, 10, 7, 10, 14],
        62,
        14,
        [116, 109, 89, 68, 94, 75, 78, 103, 121, 134, 53, 62],
    ),
    (2025, 6): (
        (2024, 6),
        [5, 7, 3, 2, 9, 7, 5, 21, 10, 7, 10, 14, 7],
        69,
        7,
        [135, 120, 108, 86, 108, 88, 96, 117, 139, 148, 58, 69],
    ),
    (2025, 7): (
        (2024, 7),
        [7, 3, 2, 9, 7, 5, 21, 10, 7, 10, 14, 7, 6],
        75,
        6,
        [156, 132, 121, 102, 118, 104, 117, 132, 165, 167, 65, 75],
    ),
    (2025, 8): (
        (2024, 8),
        [3, 2, 9, 7, 5, 21, 10, 7, 10, 14, 7, 7, 6],
        82,
        6,
        [178, 149, 134, 110, 133, 119, 128, 152, 199, 191, 68, 82],
    ),
    (2025, 9): (
        (2024, 9),
        [2, 9, 7, 5, 21, 10, 7, 10, 14, 7, 7, 6, 3],
        85,
        3,
        [193, 166, 142, 118, 148, 126, 157, 179, 222, 210, 71, 85],
    ),
    (2025, 10): (
        (2024, 10),
        [9, 7, 5, 21, 10, 7, 10, 14, 7, 7, 6, 3, 10],
        95,
        10,
        [208, 192, 160, 131, 168, 140, 178, 200, 248, 219, 80, 95],
    ),
    (2025, 11): (
        (2024, 11),
        [7, 5, 21, 10, 7, 10, 14, 7, 7, 6, 3, 10, 9],
        104,
        9,
        [230, 214, 172, 149, 185, 153, 194, 226, 264, 242, 87, 104],
    ),
    (2025, 12): (
        (2024, 12),
        [5, 21, 10, 7, 10, 14, 7, 7, 6, 3, 10, 9, 11],
        115,
        11,
        [254, 234, 181, 165, 204, 168, 214, 244, 290, 262, 92, 115],
    ),
    (2026, 1): (
        (2025, 1),
        [21, 10, 7, 10, 14, 7, 7, 6, 3, 10, 9, 11, 9],
        9,
        9,
        [28, 28, 18, 18, 21, 13, 23, 15, 28, 26, 17, 21, 9],
    ),
    (2026, 2): (
        (2025, 2),
        [10, 7, 10, 14, 7, 7, 6, 3, 10, 9, 11, 9, 4],
        13,
        4,
        [57, 51, 35, 28, 36, 22, 50, 39, 49, 58, 24, 31, 13],
    ),
    (2026, 3): (
        (2025, 3),
        [7, 10, 14, 7, 7, 6, 3, 10, 9, 11, 9, 4, 12],
        25,
        12,
        [78, 75, 51, 42, 53, 44, 66, 58, 63, 81, 35, 38, 25],
    ),
    (2026, 4): (
        (2025, 4),
        [10, 14, 7, 7, 6, 3, 10, 9, 11, 9, 4, 13, 7],
        33,
        7,
        [103, 89, 70, 54, 82, 57, 70, 79, 98, 103, 46, 48, 33],
    ),
    (2026, 5): (
        (2025, 5),
        [14, 7, 7, 6, 3, 10, 9, 11, 8, 4, 13, 7, 7],
        39,
        7,
        [116, 109, 89, 68, 94, 75, 78, 103, 121, 135, 54, 62, 39],
    ),
    (2026, 6): (
        (2025, 6),
        [7, 7, 6, 3, 10, 9, 11, 8, 4, 13, 8, 7, 7],
        47,
        7,
        [135, 120, 108, 86, 108, 88, 96, 117, 139, 149, 59, 69, 47],
    ),
    (2026, 7): (
        (2025, 7),
        [7, 6, 3, 10, 9, 11, 9, 4, 13, 8, 7, 7, 4],
        52,
        4,
        [156, 132, 121, 102, 118, 104, 117, 132, 165, 167, 66, 76, 52],
    ),
    (2026, 8): (
        (2025, 8),
        [6, 3, 10, 9, 11, 9, 4, 13, 8, 7, 7, 4, 7],
        59,
        7,
        [178, 149, 134, 110, 133, 119, 128, 152, 199, 191, 69, 82, 59],
    ),
    (2026, 9): (
        (2025, 9),
        [3, 10, 9, 11, 9, 4, 13, 8, 7, 7, 4, 7, 7],
        66,
        7,
        [193, 166, 142, 118, 148, 126, 157, 179, 222, 210, 71, 85, 66],
    ),
    (2026, 10): (
        (2025, 10),
        [10, 9, 11, 9, 4, 13, 8, 7, 7, 4, 8, 8, 10],
        78,
        10,
        [208, 192, 160, 131, 168, 140, 178, 200, 248, 219, 80, 95, 78],
    ),
    (2026, 11): (
        (2025, 11),
        [9, 11, 9, 4, 13, 8, 7, 7, 4, 8, 8, 10, 9],
        87,
        9,
        [230, 214, 172, 149, 185, 153, 194, 226, 264, 242, 87, 104, 87],
    ),
}


def armar(anio, mes, datos):
    (a0, m0), barras, acumulado, total_mes, serie = datos
    meses = []
    a, m = a0, m0
    for v in barras:
        meses.append((a, m, v))
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)
    return Lectura(
        anio,
        mes,
        "departamento",
        meses,
        acumulado,
        total_mes,
        dict(zip(range(2014, 2014 + len(serie)), serie, strict=True)),
    )


def main(indice_json):
    with open(indice_json, encoding="utf-8") as arch:
        fuentes = {(f["anio"], f["mes"]): f for f in json.load(arch)}
    for (anio, mes), datos in sorted(LECTURAS.items()):
        f = fuentes[(anio, mes)]
        fuente = {"pagina": f["pagina"], "pdf": f["pdf"], "sha256": f["sha256"]}
        if f["alcance"] != "departamento":
            fuente["nota"] = "publicada como ciudad de Rosario; la imagen dice Departamento Rosario"
        ruta = almacen.guardar(almacen.a_dict(armar(anio, mes, datos), fuente, LEIDO_POR))
        print("ok", ruta.name)
    almacen.escribir_serie(almacen.serie_mensual(almacen.cargar()))


if __name__ == "__main__":
    main(sys.argv[1])
