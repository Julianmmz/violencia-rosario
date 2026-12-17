"""Lecturas de las infografías guardadas en el repo y la serie mensual que sale de ellas.

- `data/osp/rosario/<alcance>/AAAA-MM.json`: una lectura por infografía, con la fuente
  (página, PDF y sha256 del PDF) y quién la leyó.
- `data/homicidios_mensuales.csv`: víctimas por mes y alcance. Cada mes aparece en hasta 13
  infografías; vale la más nueva (el OSP corrige con atraso) y se anota de cuál salió.
"""

from __future__ import annotations

import csv
import json
from pathlib import Path

from violencia_rosario.infografia import Lectura, validar

DATA = Path(__file__).resolve().parents[2] / "data"
LECTURAS = DATA / "osp" / "rosario"
SERIE = DATA / "homicidios_mensuales.csv"


def a_dict(lectura: Lectura, fuente: dict[str, str], leido_por: str) -> dict:
    return {
        "anio": lectura.anio,
        "mes": lectura.mes,
        "alcance": lectura.alcance,
        "ultimos_13": [list(t) for t in lectura.ultimos_13],
        "acumulado": lectura.acumulado,
        "total_mes": lectura.total_mes,
        "serie": {str(a): v for a, v in sorted(lectura.serie.items())},
        "fuente": fuente,
        "leido_por": leido_por,
    }


def de_dict(d: dict) -> Lectura:
    return Lectura(
        anio=d["anio"],
        mes=d["mes"],
        alcance=d["alcance"],
        ultimos_13=[tuple(t) for t in d["ultimos_13"]],
        acumulado=d["acumulado"],
        total_mes=d["total_mes"],
        serie={int(a): v for a, v in d["serie"].items()},
    )


def guardar(d: dict, base: Path = LECTURAS) -> Path:
    """Guarda una lectura. Si no pasa los controles, no se guarda."""
    problemas = validar(de_dict(d))
    if problemas:
        raise ValueError("lectura inválida: " + "; ".join(problemas))
    ruta = base / d["alcance"] / f"{d['anio']}-{d['mes']:02d}.json"
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return ruta


def cargar(base: Path = LECTURAS) -> list[Lectura]:
    rutas = sorted(base.glob("*/*.json"))
    return [de_dict(json.loads(r.read_text(encoding="utf-8"))) for r in rutas]


def serie_mensual(lecturas: list[Lectura]) -> list[dict]:
    """Una fila por (alcance, año, mes): el valor de la infografía más nueva que lo trae."""
    filas: dict[tuple[str, int, int], dict] = {}
    for lec in sorted(lecturas, key=lambda x: (x.anio, x.mes)):
        for a, m, v in lec.ultimos_13:
            filas[(lec.alcance, a, m)] = {
                "alcance": lec.alcance,
                "anio": a,
                "mes": m,
                "victimas": v,
                "infografia": f"{lec.anio}-{lec.mes:02d}",
            }
    return [filas[k] for k in sorted(filas)]


def escribir_serie(filas: list[dict], ruta: Path = SERIE) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with ruta.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, ["alcance", "anio", "mes", "victimas", "infografia"])
        w.writeheader()
        w.writerows(filas)
