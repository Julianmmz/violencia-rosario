"""Infografías nuevas del OSP para la tarea programada semanal (sin API de Anthropic).

Una sesión de Claude Code baja las infografías pendientes, mira cada imagen, escribe lo que lee
y lo guarda solo si pasa los controles de `violencia_rosario.lector.controlar`:

    uv run python scripts/tarea_infografias.py bajar DIR
    uv run python scripts/tarea_infografias.py guardar DIR/AAAA-MM.json [OTRA.json ...]

- `bajar DIR`: lista las pendientes (año y mes que no están en `data/`), baja cada PDF, lo pasa
  a PNG (`pdftoppm`: la página y un recorte del "Resumen") y escribe `DIR/pendientes.json`.
  Si no hay ninguna, imprime "nada".
- `guardar`: cada JSON tiene la forma de `lector.ESQUEMA` y el nombre AAAA-MM de su pendiente.
  Se guarda si pasa los controles; después corre `almacen.publicar()`. Si alguna se rechaza,
  lista los motivos y termina con error.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

from violencia_rosario import almacen, lector, osp, red


def pendientes() -> list[osp.Infografia]:
    # Por año y mes, sin mirar el alcance: las de enero–abril de 2025 figuran como "ciudad"
    # en la web pero son del departamento, y se guardaron así.
    cargadas = {(lec.anio, lec.mes) for lec in almacen.cargar()}
    return [i for i in osp.listar() if (i.anio, i.mes) not in cargadas]


RESUMEN = 0.25  # la sección "Resumen" ocupa el primer cuarto de la página


def a_png(pdf: Path, destino: Path) -> None:
    """La página entera a 150 dpi, y el primer cuarto (el "Resumen") a 250 dpi para leerlo."""
    subprocess.run(["pdftoppm", "-png", "-r", "150", "-singlefile", pdf, destino], check=True)
    info = subprocess.run(["pdfinfo", pdf], check=True, capture_output=True, text=True).stdout
    ancho, alto = (float(x) for x in re.search(r"Page size:\s+([\d.]+) x ([\d.]+)", info).groups())
    dpi = 250
    subprocess.run(
        ["pdftoppm", "-png", "-r", str(dpi), "-singlefile", "-x", "0", "-y", "0"]
        + ["-W", str(round(ancho / 72 * dpi)), "-H", str(round(alto / 72 * dpi * RESUMEN))]
        + [pdf, f"{destino}-resumen"],
        check=True,
    )


def bajar(carpeta: Path) -> int:
    faltan = pendientes()
    if not faltan:
        print("nada")
        return 0
    carpeta.mkdir(parents=True, exist_ok=True)
    salida = []
    for info in faltan:
        nombre = f"{info.anio}-{info.mes:02d}"
        url = osp.url_pdf(red.get_text(info.pagina))
        pdf = red.get_bytes(url)
        ruta_pdf = carpeta / f"{nombre}.pdf"
        ruta_pdf.write_bytes(pdf)
        a_png(ruta_pdf, carpeta / nombre)
        salida.append(
            {
                "anio": info.anio,
                "mes": info.mes,
                "alcance": info.alcance,
                "pagina": info.pagina,
                "pdf": url,
                "sha256": hashlib.sha256(pdf).hexdigest(),
                "png": str(carpeta / f"{nombre}.png"),
                "png_resumen": str(carpeta / f"{nombre}-resumen.png"),
            }
        )
        print(f"{nombre} {info.alcance}: {carpeta / nombre}-resumen.png y {nombre}.png")
    (carpeta / "pendientes.json").write_text(json.dumps(salida, indent=2, ensure_ascii=False))
    return 0


def guardar(rutas: list[Path]) -> int:
    rechazadas = 0
    guardadas = 0
    for ruta in rutas:
        indice = json.loads((ruta.parent / "pendientes.json").read_text())
        p = next((x for x in indice if f"{x['anio']}-{x['mes']:02d}" == ruta.stem), None)
        if p is None:
            print(f"{ruta.stem}: no está en pendientes.json")
            rechazadas += 1
            continue
        info = osp.Infografia(p["anio"], p["mes"], p["alcance"], p["pagina"])
        d = json.loads(ruta.read_text())
        lectura, motivos, avisos = lector.revisar_manual(d, info, almacen.cargar())
        if motivos or lectura is None:
            rechazadas += 1
            print(f"{ruta.stem}: RECHAZADA, no se guarda")
            print("\n".join(f"  - {m}" for m in motivos))
            continue
        fuente = {"pagina": p["pagina"], "pdf": p["pdf"], "sha256": p["sha256"]}
        leido = f"Claude (tarea programada), lectura de la imagen ({date.today():%d/%m/%Y})"
        almacen.guardar(almacen.a_dict(lectura, fuente, leido))
        guardadas += 1
        print(f"{ruta.stem}: guardada. Acumulado {lectura.acumulado}, mes {lectura.total_mes}.")
        for a in avisos + ([f"nota: {d['notas']}"] if d["notas"] else []):
            print(f"  - {a}")
    if guardadas:
        almacen.publicar()
    return 1 if rechazadas else 0


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = p.add_subparsers(dest="paso", required=True)
    sub.add_parser("bajar").add_argument("carpeta", type=Path)
    sub.add_parser("guardar").add_argument("lecturas", type=Path, nargs="+")
    args = p.parse_args()
    return bajar(args.carpeta) if args.paso == "bajar" else guardar(args.lecturas)


if __name__ == "__main__":
    sys.exit(main())
