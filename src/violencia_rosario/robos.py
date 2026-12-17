"""Robos por año en el departamento Rosario y en todo el país (SNIC, panel por departamentos).

El SNIC publica los delitos contra la propiedad solo por año y departamento: sin zona, sin
hora y sin mes. Son hechos registrados (denuncias y actuaciones), no todos los que ocurren.

- `data/robos/robos_anuales.json`: robos (sin los agravados por lesiones o muertes) por año,
  con la tasa cada 100.000 habitantes que calcula el SNIC, y el total del país (suma de los
  departamentos) para comparar.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
from collections.abc import Iterable
from pathlib import Path

from violencia_rosario.zonas import DEPARTAMENTO_ROSARIO

DATA = Path(__file__).resolve().parents[2] / "data" / "robos"
SALIDA = DATA / "robos_anuales.json"
URL_SNIC_DEPARTAMENTOS = "https://cloud-snic.minseg.gob.ar/Bases/SNIC/snic-departamentos-anual.csv"
DELITO = "Robos (excluye los agravados por el resultado de lesiones y/o muertes)"


def numero(texto: str) -> float:
    """'1582,23971' → 1582.23971; vacío → 0."""
    texto = texto.strip()
    return float(texto.replace(",", ".")) if texto else 0.0


def contar(filas: Iterable[dict[str, str]]) -> tuple[dict[int, dict], dict[int, int]]:
    """({año: {"hechos", "tasa"}} del departamento Rosario, {año: hechos del país})."""
    rosario: dict[int, dict] = {}
    pais: dict[int, int] = {}
    for f in filas:
        if f["codigo_delito_snic_nombre"] != DELITO:
            continue
        anio = int(f["anio"])
        hechos = round(numero(f["cantidad_hechos"]))
        pais[anio] = pais.get(anio, 0) + hechos
        if f["departamento_id"] == DEPARTAMENTO_ROSARIO:
            rosario[anio] = {"hechos": hechos, "tasa": round(numero(f["tasa_hechos"]), 1)}
    return dict(sorted(rosario.items())), dict(sorted(pais.items()))


def publicar(csv_snic: bytes) -> dict:
    filas = csv.DictReader(io.StringIO(csv_snic.decode("utf-8-sig")), delimiter=";")
    rosario, pais = contar(filas)
    if not rosario:
        raise ValueError("el CSV no trae robos del departamento Rosario")
    salida = {
        "alcance": "departamento Rosario",
        "delito": DELITO,
        "rosario": {str(a): v for a, v in rosario.items()},
        "pais": {str(a): v for a, v in pais.items()},
        "fuente": {
            "nombre": "SNIC, estadísticas criminales por departamento (panel anual)",
            "url": URL_SNIC_DEPARTAMENTOS,
            "sha256": hashlib.sha256(csv_snic).hexdigest(),
            "licencia": "CC BY 4.0",
        },
    }
    DATA.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return salida
