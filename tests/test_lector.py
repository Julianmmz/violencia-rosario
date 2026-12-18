"""El lector con un cliente falso: no llama a la API."""

import json
from datetime import date
from types import SimpleNamespace

import pytest

from violencia_rosario import lector
from violencia_rosario.infografia import meses_esperados
from violencia_rosario.osp import Infografia

INFO = Infografia(2026, 11, "departamento", "https://ejemplo/pagina/")


def respuesta_valida(**cambios) -> dict:
    meses = meses_esperados(2026, 11, 13)
    valores = [9, 11, 9, 4, 13, 8, 7, 7, 4, 8, 8, 10, 9]
    d = {
        "anio": 2026,
        "mes": 11,
        "alcance": "departamento",
        "total_mes": 9,
        "acumulado": 87,
        "ultimos_meses": [
            {"anio": a, "mes": m, "victimas": v} for (a, m), v in zip(meses, valores, strict=True)
        ],
        "serie": [{"anio": a, "victimas": 100} for a in range(2014, 2026)]
        + [{"anio": 2026, "victimas": 87}],
        "notas": "",
    }
    d.update(cambios)
    return d


class ClienteFalso:
    """Devuelve las respuestas dadas, en orden, y guarda los pedidos."""

    def __init__(self, *respuestas, stop_reason="end_turn"):
        self.respuestas = list(respuestas)
        self.pedidos = []
        self.stop_reason = stop_reason
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self.create))

    def create(self, **kwargs):
        self.pedidos.append(kwargs)
        d = self.respuestas.pop(0)
        return SimpleNamespace(
            stop_reason=self.stop_reason,
            model="claude-opus-5-5",
            content=[SimpleNamespace(type="text", text=json.dumps(d))],
        )


def test_dos_lecturas_iguales_y_validas_se_aceptan():
    cliente = ClienteFalso(respuesta_valida(), respuesta_valida())
    r = lector.leer(cliente, b"%PDF", INFO)
    assert r.lectura.acumulado == 87
    assert r.lectura.ultimos_13[-1] == (2026, 11, 9)
    assert len(cliente.pedidos) == 2
    pedido = cliente.pedidos[0]
    assert pedido["model"] == lector.MODELO
    assert pedido["output_config"]["format"]["schema"] is lector.ESQUEMA
    assert pedido["messages"][0]["content"][0]["source"]["media_type"] == "application/pdf"
    assert "2 lecturas iguales" in lector.leido_por(r, date(2026, 12, 20))


def test_lecturas_distintas_se_rechazan():
    otra = respuesta_valida()
    otra["serie"][0]["victimas"] = 101
    with pytest.raises(lector.LecturaRechazada, match="no coinciden"):
        lector.leer(ClienteFalso(respuesta_valida(), otra), b"%PDF", INFO)


def test_lectura_que_no_cierra_se_rechaza_con_las_notas():
    mala = respuesta_valida(acumulado=88, notas="el 7 de julio se lee mal")
    with pytest.raises(lector.LecturaRechazada) as e:
        lector.leer(ClienteFalso(mala, mala), b"%PDF", INFO)
    texto = " ".join(e.value.motivos)
    assert "acumulado" in texto
    assert "el 7 de julio se lee mal" in texto


def test_mes_o_alcance_distinto_de_la_pagina_se_rechaza():
    r = respuesta_valida()
    with pytest.raises(lector.LecturaRechazada, match="la página 2026-10"):
        lector.leer(ClienteFalso(r, r), b"%PDF", Infografia(2026, 10, "departamento", ""))
    with pytest.raises(lector.LecturaRechazada, match="la página ciudad"):
        lector.leer(ClienteFalso(r, r), b"%PDF", Infografia(2026, 11, "ciudad", ""))


def test_respuesta_cortada_se_rechaza():
    r = respuesta_valida()
    with pytest.raises(lector.LecturaRechazada, match="max_tokens"):
        lector.leer(ClienteFalso(r, r, stop_reason="max_tokens"), b"%PDF", INFO)


def test_contra_la_anterior_avisa_correcciones_chicas_y_rechaza_grandes():
    base = lector.a_lectura(respuesta_valida())
    # La anterior tenía 1 víctima menos en 2026-10: corrección chica, se avisa.
    anterior = lector.a_lectura(respuesta_valida())
    anterior.ultimos_13 = [
        (a, m, v - 1 if (a, m) == (2026, 10) else v) for a, m, v in base.ultimos_13
    ]
    r = respuesta_valida()
    res = lector.leer(ClienteFalso(r, r), b"%PDF", INFO, anterior)
    assert res.avisos == ["el OSP corrigió 2026-10: 9→10"]
    # 5 víctimas de diferencia: queda para revisar.
    anterior.ultimos_13 = [
        (a, m, v - 5 if (a, m) == (2026, 10) else v) for a, m, v in base.ultimos_13
    ]
    with pytest.raises(lector.LecturaRechazada, match="demasiado"):
        lector.leer(ClienteFalso(r, r), b"%PDF", INFO, anterior)


def anterior_de(d: dict, mes: int = 10):
    """La lectura del mes anterior que coincide con `d` en los meses que comparten."""
    previa = dict(d, mes=mes, total_mes=d["ultimos_meses"][-2]["victimas"])
    previa["ultimos_meses"] = [{"anio": 2025, "mes": 10, "victimas": 6}] + d["ultimos_meses"][:-1]
    previa["acumulado"] = d["acumulado"] - d["total_mes"]
    previa["serie"] = d["serie"][:-1] + [{"anio": 2026, "victimas": previa["acumulado"]}]
    return lector.a_lectura(previa)


def test_revisar_manual_acepta_y_avisa_correcciones_chicas():
    d = respuesta_valida()
    anterior = anterior_de(d)
    d["ultimos_meses"][-3]["victimas"] += 1  # septiembre 8 → 9
    d["acumulado"] = 88
    d["serie"][-1]["victimas"] = 88
    lectura, motivos, avisos = lector.revisar_manual(d, INFO, [anterior])
    assert motivos == []
    assert lectura.acumulado == 88
    assert avisos == ["el OSP corrigió 2026-09: 8→9"]


def test_revisar_manual_rechaza_formas_y_lecturas_malas():
    sin_notas = respuesta_valida()
    del sin_notas["notas"]
    assert lector.revisar_manual(sin_notas, INFO, [])[1] == ["faltan campos: notas"]
    rota = respuesta_valida(ultimos_meses=[{"anio": 2026}])
    lectura, motivos, _ = lector.revisar_manual(rota, INFO, [])
    assert lectura is None and "mal formado" in motivos[0]
    otro_mes = respuesta_valida()
    otra_pagina = Infografia(2026, 12, "departamento", "x")
    assert any(
        "la página 2026-12" in m for m in lector.revisar_manual(otro_mes, otra_pagina, [])[1]
    )


def test_anterior_a_toma_la_mas_nueva_del_mismo_alcance():
    d = respuesta_valida()
    vieja, nueva = anterior_de(d, 9), anterior_de(d, 10)
    ciudad = lector.a_lectura(dict(d, mes=10, alcance="ciudad"))
    assert lector.anterior_a([vieja, nueva, ciudad], INFO) is nueva
    assert lector.anterior_a([lector.a_lectura(d)], INFO) is None
