"""Lectura de una infografía mensual del OSP y sus controles.

La infografía es una imagen: los números los lee un modelo con visión. Lo que lee se
controla contra la misma infografía, que repite cada dato en más de un lugar:

- "últimos meses": 13 barras (12 en las de principios de 2025) que terminan en el mes del
  informe;
- "acumulado": el total del año hasta el mes del informe;
- "mes": el total del mes del informe (es la última barra);
- "serie": el total enero–mes del informe de cada año desde 2014 (el último es el acumulado).

Una lectura que no pasa los controles no se publica.
"""

from __future__ import annotations

from dataclasses import dataclass, field

PRIMER_ANIO_SERIE = 2014


@dataclass
class Lectura:
    anio: int
    mes: int
    alcance: str  # "departamento" o "ciudad"
    ultimos_13: list[tuple[int, int, int]]  # (año, mes, víctimas), del más viejo al más nuevo
    # Se llama así por el formato actual; las primeras infografías traen 12 meses.
    acumulado: int
    total_mes: int
    serie: dict[int, int] = field(default_factory=dict)  # año -> víctimas enero–mes


def meses_esperados(anio: int, mes: int, n: int = 13) -> list[tuple[int, int]]:
    """Los n meses que terminan en (anio, mes), del más viejo al más nuevo."""
    indice = anio * 12 + (mes - 1)
    return [(i // 12, i % 12 + 1) for i in range(indice - n + 1, indice + 1)]


def validar(lectura: Lectura) -> list[str]:
    """Problemas de la lectura. Lista vacía: la lectura es coherente."""
    problemas: list[str] = []
    a, m = lectura.anio, lectura.mes
    if not 1 <= m <= 12:
        return [f"mes fuera de rango: {m}"]

    n = len(lectura.ultimos_13)
    esperados = meses_esperados(a, m, n)
    leidos = [(x, y) for x, y, _ in lectura.ultimos_13]
    if n not in (12, 13):
        problemas.append(f"hay {n} meses: tienen que ser 12 o 13")
    elif leidos != esperados:
        problemas.append(f"los {n} meses no son {esperados[0]}…{esperados[-1]}: {leidos}")

    valores = [v for *_, v in lectura.ultimos_13]
    if any(v < 0 for v in valores):
        problemas.append("hay meses con valores negativos")

    if lectura.ultimos_13 and lectura.ultimos_13[-1][2] != lectura.total_mes:
        problemas.append(
            f"el último mes ({lectura.ultimos_13[-1][2]}) no es el total del mes "
            f"({lectura.total_mes})"
        )

    del_anio = sum(v for x, _, v in lectura.ultimos_13 if x == a)
    if del_anio != lectura.acumulado:
        problemas.append(f"los meses de {a} suman {del_anio}, no el acumulado {lectura.acumulado}")

    if lectura.serie:
        anios = sorted(lectura.serie)
        if anios != list(range(PRIMER_ANIO_SERIE, a + 1)):
            problemas.append(f"la serie no va de {PRIMER_ANIO_SERIE} a {a}: {anios}")
        if lectura.serie.get(a) != lectura.acumulado:
            problemas.append(
                f"la serie dice {lectura.serie.get(a)} para {a}, no el acumulado "
                f"{lectura.acumulado}"
            )
        if any(v < 0 for v in lectura.serie.values()):
            problemas.append("hay años con valores negativos")

    return problemas


def diferencias(vieja: Lectura, nueva: Lectura) -> list[tuple[int, int, int, int]]:
    """Meses que están en las dos lecturas con valores distintos: (año, mes, viejo, nuevo).

    El OSP corrige con atraso (cruza datos policiales, judiciales y de salud), así que una
    diferencia no es necesariamente un error de lectura: se informa y gana la más nueva.
    Solo se comparan lecturas del mismo alcance.
    """
    if vieja.alcance != nueva.alcance:
        raise ValueError("no se comparan lecturas de distinto alcance")
    antes = {(a, m): v for a, m, v in vieja.ultimos_13}
    return [
        (a, m, antes[(a, m)], v)
        for a, m, v in nueva.ultimos_13
        if (a, m) in antes and antes[(a, m)] != v
    ]
