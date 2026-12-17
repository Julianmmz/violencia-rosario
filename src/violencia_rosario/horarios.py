"""Víctimas de homicidio del departamento Rosario por día de la semana y franja horaria (SNIC).

El SNIC (SAT-HD) trae la fecha y la hora de cada hecho. Se publican solo cantidades por año,
día de la semana y franja de tres horas: nada que identifique un hecho.

- `data/horarios/homicidios_por_horario.json`: `victimas[año][día][franja]`, con el día de
  lunes (0) a domingo (6) y la franja de 0 (00–03 h) a 7 (21–24 h).

La hora es la que registra el SNIC: muchas están redondeadas a la hora o la media hora, así
que franjas de tres horas son lo más fino que tiene sentido mostrar.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
from collections.abc import Iterable
from datetime import datetime
from pathlib import Path

from violencia_rosario.zonas import DEPARTAMENTO_ROSARIO, URL_SNIC

DATA = Path(__file__).resolve().parents[2] / "data" / "horarios"
SALIDA = DATA / "homicidios_por_horario.json"
HORAS_POR_FRANJA = 3
FRANJAS = 24 // HORAS_POR_FRANJA


def dia_y_franja(fecha: str, hora: str) -> tuple[int, int] | None:
    """('2/1/2017', '01:25:00') → (0, 0). None si falta la fecha o la hora."""
    try:
        dia = datetime.strptime(fecha.strip(), "%d/%m/%Y").weekday()
        h = int(hora.strip().split(":")[0])
    except ValueError:
        return None
    if not 0 <= h < 24:
        return None
    return dia, h // HORAS_POR_FRANJA


def contar(filas: Iterable[dict[str, str]]) -> tuple[dict[int, list[list[int]]], dict[int, int]]:
    """Víctimas del departamento Rosario: ({año: 7×8 cantidades}, {año: sin fecha u hora})."""
    conteo: dict[int, list[list[int]]] = {}
    sin_horario: dict[int, int] = {}
    for f in filas:
        if f["tipo_persona"] != "Víctima" or f["departamento_id"] != DEPARTAMENTO_ROSARIO:
            continue
        anio = int(f["anio"])
        tabla = conteo.setdefault(anio, [[0] * FRANJAS for _ in range(7)])
        sin_horario.setdefault(anio, 0)
        df = dia_y_franja(f["fecha_hecho"], f["hora_hecho"])
        if df is None:
            sin_horario[anio] += 1
        else:
            tabla[df[0]][df[1]] += 1
    return dict(sorted(conteo.items())), dict(sorted(sin_horario.items()))


def publicar(csv_snic: bytes) -> dict:
    filas = csv.DictReader(io.StringIO(csv_snic.decode("utf-8-sig")))
    conteo, sin_horario = contar(filas)
    salida = {
        "alcance": "departamento Rosario",
        "horas_por_franja": HORAS_POR_FRANJA,
        "dias": ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"],
        "victimas": {str(a): t for a, t in conteo.items()},
        "sin_horario": {str(a): v for a, v in sin_horario.items()},
        "fuente": {
            "nombre": "SNIC, Sistema de Alerta Temprana de Homicidios Dolosos (SAT-HD)",
            "url": URL_SNIC,
            "sha256": hashlib.sha256(csv_snic).hexdigest(),
            "licencia": "CC BY 4.0",
        },
    }
    DATA.mkdir(parents=True, exist_ok=True)
    texto = json.dumps(salida, ensure_ascii=False, indent=1)
    SALIDA.write_text(texto + "\n", encoding="utf-8")
    return salida
