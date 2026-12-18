"""Lector automático de las infografías del OSP con Claude.

Las infografías son imágenes (PDF de una página): los números los lee un modelo con visión.
Este módulo le manda el PDF y le pide los números con un esquema fijo (structured outputs).
La respuesta no se cree por sí sola:

1. Se lee **dos veces** por separado; las dos lecturas tienen que dar exactamente lo mismo.
2. La lectura tiene que pasar `infografia.validar()`: los mismos controles que una lectura a
   mano (13 meses consecutivos, el último es el total del mes, los meses del año suman el
   acumulado, la serie termina en el acumulado).
3. Año, mes y alcance tienen que ser los de la página del OSP.
4. Contra la lectura anterior del mismo alcance, los meses que se repiten pueden cambiar poco
   (el OSP corrige con atraso, de a una o dos víctimas). Un cambio grande queda para revisar.

Si algo no cierra, se levanta `LecturaRechazada` con los motivos y no se guarda nada.

El SDK de Anthropic se importa solo al crear el cliente: el resto del paquete sigue usando
solo la biblioteca estándar (`uv sync --group lector` lo instala).
"""

from __future__ import annotations

import base64
import json
from dataclasses import dataclass, field
from datetime import date
from typing import Any

from violencia_rosario.infografia import Lectura, diferencias, validar
from violencia_rosario.osp import Infografia

MODELO = "claude-opus-5-5"
# Si el modelo declina, la API reintenta en otro modelo dentro de la misma llamada.
BETAS = ["server-side-fallback-2026-07-01"]
LECTURAS_IGUALES = 2
# Contra la lectura anterior: cuánto puede cambiar un mes y cuántos meses pueden cambiar.
MAX_CAMBIO_POR_MES = 2
MAX_MESES_CAMBIADOS = 3

INSTRUCCIONES = """\
Vas a transcribir los números de una infografía mensual del Observatorio de Seguridad Pública \
de Santa Fe sobre víctimas de homicidios dolosos en Rosario (la ciudad o el departamento). \
La infografía es una imagen. Transcribí lo que está escrito; no calcules ni completes nada \
que no se lea en la imagen.

Todo lo que hace falta está en la sección "Resumen", arriba de todo:
- El título dice si es del departamento Rosario o de la ciudad de Rosario, y el mes y el año \
del reporte ("Reporte mensual acumulado a Noviembre 2026").
- El recuadro "Acumulado" tiene el total del año hasta el mes del reporte y, debajo, el \
total del mes ("Noviembre 9 Homicidios").
- El gráfico de barras "por mes en los últimos 13 meses": una barra por mes (13, o 12 en \
algunas infografías), rotulada con el mes y el año abreviado ("NOVIEMBRE '25" es noviembre \
de 2025), con el número al lado. De arriba (la más vieja) hacia abajo (la más nueva).
- El gráfico de línea "Enero – <mes> (2014–<año>)": el total de enero hasta el mes del \
reporte de cada año, con el número escrito sobre cada punto, desde 2014 hasta el año del \
reporte.

Ignorá el resto de la infografía (distribución territorial, mapa, caracterización de los \
hechos y de las víctimas): no hace falta y no se transcribe.

Si un número no se lee bien, o la imagen tiene un error evidente (por ejemplo, un año mal \
escrito en un rótulo), transcribí lo que corresponde según el resto de la infografía y \
explicalo en "notas". Si todo se lee sin dudas, dejá "notas" vacío.
"""

ESQUEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "anio": {"type": "integer", "description": "Año del informe"},
        "mes": {"type": "integer", "description": "Mes del informe, 1 a 12"},
        "alcance": {"type": "string", "enum": ["departamento", "ciudad"]},
        "total_mes": {"type": "integer"},
        "acumulado": {"type": "integer"},
        "ultimos_meses": {
            "type": "array",
            "description": "Barras de los últimos meses, de la más vieja a la más nueva",
            "items": {
                "type": "object",
                "properties": {
                    "anio": {"type": "integer"},
                    "mes": {"type": "integer"},
                    "victimas": {"type": "integer"},
                },
                "required": ["anio", "mes", "victimas"],
                "additionalProperties": False,
            },
        },
        "serie": {
            "type": "array",
            "description": "Total enero–mes del informe de cada año, desde 2014",
            "items": {
                "type": "object",
                "properties": {
                    "anio": {"type": "integer"},
                    "victimas": {"type": "integer"},
                },
                "required": ["anio", "victimas"],
                "additionalProperties": False,
            },
        },
        "notas": {"type": "string"},
    },
    "required": [
        "anio",
        "mes",
        "alcance",
        "total_mes",
        "acumulado",
        "ultimos_meses",
        "serie",
        "notas",
    ],
    "additionalProperties": False,
}


class LecturaRechazada(Exception):
    def __init__(self, infografia: str, motivos: list[str]):
        self.infografia = infografia
        self.motivos = motivos
        super().__init__(f"{infografia}: " + "; ".join(motivos))


@dataclass
class Resultado:
    lectura: Lectura
    modelo: str
    notas: list[str] = field(default_factory=list)
    avisos: list[str] = field(default_factory=list)  # correcciones del OSP, para el informe


def crear_cliente() -> Any:
    import anthropic

    return anthropic.Anthropic()


def pedir(cliente: Any, pdf: bytes) -> tuple[dict, str]:
    """Una lectura: (respuesta según ESQUEMA, modelo que respondió)."""
    respuesta = cliente.beta.messages.create(
        model=MODELO,
        max_tokens=16000,
        betas=BETAS,
        fallbacks="default",
        output_config={"effort": "high", "format": {"type": "json_schema", "schema": ESQUEMA}},
        system=INSTRUCCIONES,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "document",
                        "source": {
                            "type": "base64",
                            "media_type": "application/pdf",
                            "data": base64.standard_b64encode(pdf).decode("ascii"),
                        },
                    },
                    {"type": "text", "text": "Transcribí los números de esta infografía."},
                ],
            }
        ],
    )
    if respuesta.stop_reason != "end_turn":
        raise ValueError(f"la respuesta terminó con {respuesta.stop_reason}")
    texto = next(b.text for b in respuesta.content if b.type == "text")
    return json.loads(texto), respuesta.model


def a_lectura(d: dict) -> Lectura:
    return Lectura(
        anio=d["anio"],
        mes=d["mes"],
        alcance=d["alcance"],
        ultimos_13=[(x["anio"], x["mes"], x["victimas"]) for x in d["ultimos_meses"]],
        acumulado=d["acumulado"],
        total_mes=d["total_mes"],
        serie={x["anio"]: x["victimas"] for x in d["serie"]},
    )


def controlar(
    lectura: Lectura, info: Infografia, anterior: Lectura | None = None
) -> tuple[list[str], list[str]]:
    """(motivos para rechazar, avisos) de una lectura, la haga quien la haga.

    Los controles de `validar()`, año/mes/alcance iguales a los de la página, y contra la
    lectura anterior del mismo alcance: un mes puede cambiar a lo sumo `MAX_CAMBIO_POR_MES`
    víctimas y pueden cambiar a lo sumo `MAX_MESES_CAMBIADOS` meses (el OSP corrige con
    atraso; un cambio más grande es más probablemente un error de lectura).
    """
    motivos = validar(lectura)
    if (lectura.anio, lectura.mes) != (info.anio, info.mes):
        motivos.append(
            f"la imagen dice {lectura.anio}-{lectura.mes:02d}, la página {info.anio}-{info.mes:02d}"
        )
    if lectura.alcance != info.alcance:
        motivos.append(f"la imagen dice {lectura.alcance}, la página {info.alcance}")
    avisos: list[str] = []
    if anterior is not None and anterior.alcance == lectura.alcance and not motivos:
        cambios = diferencias(anterior, lectura)
        grandes = [c for c in cambios if abs(c[3] - c[2]) > MAX_CAMBIO_POR_MES]
        if grandes or len(cambios) > MAX_MESES_CAMBIADOS:
            motivos.append(
                "cambia demasiado contra la lectura anterior: "
                + ", ".join(f"{a}-{m:02d} {v}→{n}" for a, m, v, n in cambios)
            )
        else:
            avisos += [f"el OSP corrigió {a}-{m:02d}: {v}→{n}" for a, m, v, n in cambios]
    return motivos, avisos


def leer(cliente: Any, pdf: bytes, info: Infografia, anterior: Lectura | None = None) -> Resultado:
    """Lee la infografía hasta que coincidan dos lecturas y la controla. Ver el docstring."""
    nombre = f"{info.anio}-{info.mes:02d} ({info.alcance})"
    lecturas: list[Lectura] = []
    notas: list[str] = []
    modelos: set[str] = set()
    for _ in range(LECTURAS_IGUALES):
        try:
            d, modelo = pedir(cliente, pdf)
        except (ValueError, KeyError, StopIteration) as exc:
            raise LecturaRechazada(nombre, [f"respuesta inválida: {exc}"]) from exc
        lecturas.append(a_lectura(d))
        modelos.add(modelo)
        if d["notas"].strip():
            notas.append(d["notas"].strip())

    primera = lecturas[0]
    motivos: list[str] = []
    if any(lec != primera for lec in lecturas[1:]):
        motivos.append("las dos lecturas no coinciden")
    mas, avisos = controlar(primera, info, anterior)
    motivos += mas
    if motivos:
        raise LecturaRechazada(nombre, motivos + [f"notas del modelo: {n}" for n in notas])
    return Resultado(primera, ", ".join(sorted(modelos)), notas, avisos)


def leido_por(resultado: Resultado, hoy: date | None = None) -> str:
    hoy = hoy or date.today()
    return (
        f"{resultado.modelo}, lectura automática de la imagen ({hoy:%d/%m/%Y}); "
        f"{LECTURAS_IGUALES} lecturas iguales"
    )


def anterior_a(lecturas: list[Lectura], info: Infografia) -> Lectura | None:
    """La lectura guardada más nueva del mismo alcance y anterior a `info`."""
    previas = [
        lec
        for lec in lecturas
        if lec.alcance == info.alcance and (lec.anio, lec.mes) < (info.anio, info.mes)
    ]
    return max(previas, key=lambda lec: (lec.anio, lec.mes), default=None)


def revisar_manual(
    d: dict, info: Infografia, guardadas: list[Lectura]
) -> tuple[Lectura | None, list[str], list[str]]:
    """Controla una lectura hecha fuera de la API (la tarea programada, que mira la imagen).

    `d` tiene la forma de `ESQUEMA`. Devuelve (lectura, motivos para rechazar, avisos); la
    lectura es None si `d` ni siquiera tiene esa forma.
    """
    faltan = [c for c in ESQUEMA["required"] if c not in d]
    if faltan:
        return None, [f"faltan campos: {', '.join(faltan)}"], []
    try:
        lectura = a_lectura(d)
    except (KeyError, TypeError) as exc:
        return None, [f"campo mal formado: {exc!r}"], []
    motivos, avisos = controlar(lectura, info, anterior_a(guardadas, info))
    return lectura, motivos, avisos
