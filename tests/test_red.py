from violencia_rosario import red


def test_user_agent_identifica_el_proyecto():
    assert red.USER_AGENT.startswith("violencia-rosario/")
