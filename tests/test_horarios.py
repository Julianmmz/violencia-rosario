from violencia_rosario import horarios


def test_dia_y_franja():
    assert horarios.dia_y_franja("2/1/2017", "01:25:00") == (0, 0)  # lunes, 00–03 h
    assert horarios.dia_y_franja("8/1/2017", "23:59:00") == (6, 7)  # domingo, 21–24 h
    assert horarios.dia_y_franja("", "10:00:00") is None
    assert horarios.dia_y_franja("2/1/2017", "") is None
    assert horarios.dia_y_franja("2/1/2017", "25:00:00") is None


def fila(anio, fecha, hora, tipo="Víctima", depto="82084"):
    return {
        "tipo_persona": tipo,
        "departamento_id": depto,
        "anio": str(anio),
        "fecha_hecho": fecha,
        "hora_hecho": hora,
    }


def test_contar_filtra_y_separa_los_sin_horario():
    conteo, sin = horarios.contar(
        [
            fila(2022, "7/1/2022", "21:30:00"),  # viernes, 21–24 h
            fila(2022, "7/1/2022", "22:00:00"),
            fila(2022, "7/1/2022", ""),
            fila(2022, "7/1/2022", "21:00:00", tipo="Imputado"),
            fila(2022, "7/1/2022", "21:00:00", depto="82021"),
        ]
    )
    assert conteo[2022][4][7] == 2
    assert sum(map(sum, conteo[2022])) == 2
    assert sin == {2022: 1}
