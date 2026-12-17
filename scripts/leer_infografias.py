"""Lee con Claude las infografías del OSP que todavía no están en `data/` y las guarda.

    uv run --group lector python scripts/leer_infografias.py              # las nuevas
    uv run --group lector python scripts/leer_infografias.py --pendientes # qué falta, sin API
    uv run --group lector python scripts/leer_infografias.py --evaluar 5  # relee 5 ya cargadas

Necesita credenciales de la API de Anthropic (`ANTHROPIC_API_KEY`, o `ant auth login` en la
máquina propia). Cada infografía se lee dos veces (ver `violencia_rosario.lector`).

- Sin argumentos: guarda las lecturas que pasan los controles, regenera la serie y el resumen
  (`almacen.publicar()`) y termina con error si alguna quedó rechazada, para que se revise a
  mano.
- `--evaluar N`: relee las N infografías más nuevas ya cargadas y compara con lo guardado, sin
  guardar nada. Sirve para medir el lector antes de confiar en él.

El informe sale por pantalla y, en GitHub Actions, también en el resumen del job.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import sys

from violencia_rosario import almacen, lector, osp, red
from violencia_rosario.infografia import Lectura


def informar(lineas: list[str]) -> None:
    texto = "\n".join(lineas)
    print(texto)
    resumen = os.environ.get("GITHUB_STEP_SUMMARY")
    if resumen:
        with open(resumen, "a", encoding="utf-8") as f:
            f.write(texto + "\n")


def bajar_pdf(pagina: str) -> tuple[str, bytes]:
    url = osp.url_pdf(red.get_text(pagina))
    return url, red.get_bytes(url)


def anterior_a(lecturas: list[Lectura], info: osp.Infografia) -> Lectura | None:
    previas = [
        lec
        for lec in lecturas
        if lec.alcance == info.alcance and (lec.anio, lec.mes) < (info.anio, info.mes)
    ]
    return max(previas, key=lambda lec: (lec.anio, lec.mes), default=None)


def pendientes() -> list[osp.Infografia]:
    # Por año y mes, sin mirar el alcance: las de enero–abril de 2025 figuran como "ciudad"
    # en la web pero son del departamento, y se guardaron así.
    cargadas = {(lec.anio, lec.mes) for lec in almacen.cargar()}
    return [i for i in osp.listar() if (i.anio, i.mes) not in cargadas]


def leer_nuevas() -> int:
    faltan = pendientes()
    if not faltan:
        informar(["Infografías: no hay nuevas."])
        return 0
    cliente = lector.crear_cliente()
    lineas = ["## Infografías nuevas", ""]
    rechazadas = 0
    guardadas = 0
    for info in faltan:
        url, pdf = bajar_pdf(info.pagina)
        try:
            r = lector.leer(cliente, pdf, info, anterior_a(almacen.cargar(), info))
        except lector.LecturaRechazada as exc:
            rechazadas += 1
            lineas.append(f"- **{exc.infografia}: rechazada, revisar a mano.** {url}")
            lineas += [f"  - {m}" for m in exc.motivos]
            continue
        fuente = {
            "pagina": info.pagina,
            "pdf": url,
            "sha256": hashlib.sha256(pdf).hexdigest(),
        }
        almacen.guardar(almacen.a_dict(r.lectura, fuente, lector.leido_por(r)))
        guardadas += 1
        lineas.append(
            f"- {info.anio}-{info.mes:02d} ({info.alcance}): guardada. "
            f"Acumulado {r.lectura.acumulado}, mes {r.lectura.total_mes}."
        )
        lineas += [f"  - {a}" for a in r.avisos]
        lineas += [f"  - nota del modelo: {n}" for n in r.notas]
    if guardadas:
        almacen.publicar()
    informar(lineas)
    return 1 if rechazadas else 0


def evaluar(n: int) -> int:
    guardadas = almacen.cargar_dicts()
    guardadas.sort(key=lambda d: (d["anio"], d["mes"]))
    cliente = lector.crear_cliente()
    lineas = [f"## Evaluación del lector: {n} infografías ya cargadas", ""]
    iguales = 0
    for d in guardadas[-n:]:
        esperado = almacen.de_dict(d)
        info = osp.Infografia(d["anio"], d["mes"], d["alcance"], d["fuente"]["pagina"])
        pdf = red.get_bytes(d["fuente"]["pdf"])
        nombre = f"{d['anio']}-{d['mes']:02d}"
        if hashlib.sha256(pdf).hexdigest() != d["fuente"]["sha256"]:
            lineas.append(f"- {nombre}: el PDF cambió desde la carga; se compara igual")
        try:
            r = lector.leer(cliente, pdf, info)
        except lector.LecturaRechazada as exc:
            lineas.append(f"- {nombre}: rechazada: " + "; ".join(exc.motivos))
            continue
        if r.lectura == esperado:
            iguales += 1
            lineas.append(f"- {nombre}: igual a la lectura guardada")
        else:
            lineas.append(f"- {nombre}: **distinta** de la guardada")
            for campo in ("ultimos_13", "acumulado", "total_mes", "serie", "alcance"):
                a, b = getattr(esperado, campo), getattr(r.lectura, campo)
                if a != b:
                    lineas.append(f"  - {campo}: guardado {a}, leído {b}")
    lineas += ["", f"**{iguales} de {min(n, len(guardadas))} iguales.**"]
    informar(lineas)
    return 0 if iguales == min(n, len(guardadas)) else 1


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    g = p.add_mutually_exclusive_group()
    g.add_argument("--pendientes", action="store_true", help="solo listar, sin llamar a la API")
    g.add_argument("--evaluar", type=int, metavar="N", help="releer N ya cargadas y comparar")
    args = p.parse_args()
    if args.pendientes:
        faltan = pendientes()
        print("\n".join(f"{i.anio}-{i.mes:02d} {i.alcance} {i.pagina}" for i in faltan) or "nada")
        return 0
    if args.evaluar:
        return evaluar(args.evaluar)
    return leer_nuevas()


if __name__ == "__main__":
    sys.exit(main())
