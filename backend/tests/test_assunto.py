from app.ingestao.assunto import normalizar_nome, parse_assunto

E = "SILVA ADVOGADOS"


def test_normalizar_nome():
    assert normalizar_nome("  Maria   SOUZA ") == "maria souza"
    assert normalizar_nome("João Ávila") == "joao avila"


def test_parse_assunto_basico():
    p = parse_assunto("SILVA ADVOGADOS - Decisão multa rescisória - Maria Souza", E)
    assert (p.escritorio, p.tema, p.tipo, p.cliente) == (
        "SILVA ADVOGADOS",
        "Decisão multa rescisória",
        "decisao",
        "Maria Souza",
    )


def test_parse_assunto_tipo_contrato():
    p = parse_assunto("SILVA ADVOGADOS - Contrato de fornecimento - Maria Souza", E)
    assert p.tipo == "contrato"


def test_parse_assunto_tipo_desconhecido():
    assert parse_assunto("SILVA ADVOGADOS - Reunião - Maria Souza", E).tipo is None


def test_parse_assunto_ignora_prefixos_de_resposta():
    for pre in ["Re: ", "RE: ", "RES: ", "Fwd: ", "ENC: ", "Re: Re: "]:
        p = parse_assunto(pre + "SILVA ADVOGADOS - Decisão multa - Maria Souza", E)
        assert p is not None and p.cliente == "Maria Souza"


def test_parse_assunto_cliente_com_hifen():
    p = parse_assunto("SILVA ADVOGADOS - Decisão multa - Ana Souza - Lima", E)
    assert p.tema == "Decisão multa" and p.cliente == "Ana Souza - Lima"


def test_parse_assunto_escritorio_sem_acento_ou_caixa():
    assert parse_assunto("Silva Advogados - Decisão - Maria Souza", E) is not None


def test_parse_assunto_fora_do_padrao():
    assert parse_assunto("SILVA ADVOGADOS - só duas partes", E) is None
    assert parse_assunto("OUTRO ESCRITORIO - a - b", E) is None
