from violencia_rosario import robos


def fila(anio, depto, hechos, tasa="1,5", delito=robos.DELITO):
    return {
        "anio": str(anio),
        "departamento_id": depto,
        "codigo_delito_snic_nombre": delito,
        "cantidad_hechos": hechos,
        "tasa_hechos": tasa,
    }


def test_numero_con_coma_decimal():
    assert robos.numero("1582,25") == 1582.25
    assert robos.numero("") == 0


def test_contar_rosario_y_pais():
    rosario, pais = robos.contar(
        [
            fila(2024, "82084", "100", "1451,52825"),
            fila(2024, "82021", "50"),
            fila(2025, "82084", "60"),
            fila(2025, "82084", "999", delito="Hurtos"),
        ]
    )
    assert rosario == {2024: {"hechos": 100, "tasa": 1451.5}, 2025: {"hechos": 60, "tasa": 1.5}}
    assert pais == {2024: 150, 2025: 60}
