from pathlib import Path

from app.ingestao.leitor_eml import ler_eml, ler_pasta_eml

F = Path(__file__).parent / "fixtures"


def test_simples():
    m = ler_eml(F / "simples.eml")
    assert m.message_id == "m1@silva-adv.example"
    assert m.thread_id == "m1@silva-adv.example" and m.in_reply_to is None
    assert m.assunto.startswith("SILVA ADVOGADOS") and m.anexos == []
    assert m.remetente == "ana@silva-adv.example"
    assert [(d.email, d.nome, d.tipo, d.ordem) for d in m.destinatarios] == [
        ("equipe@silva-adv.example", "", "to", 0),
        ("lucas@silva-adv.example", "Lucas", "to", 1),
    ]
    assert "CTR-0042 v3" in m.corpo_texto
    assert m.data.isoformat() == "2026-12-04T10:00:00-03:00"


def test_anexo_so_metadados():
    m = ler_eml(F / "com_anexo.eml")
    assert [(a.nome, a.tipo_mime) for a in m.anexos] == [("contrato.pdf", "application/pdf")]
    assert m.anexos[0].tamanho_bytes > 2000 and "%PDF" not in m.corpo_texto


def test_latin1():
    m = ler_eml(F / "latin1.eml")
    assert "João Ávila" in m.assunto and "Decisão" in m.assunto
    assert "João Ávila" in m.corpo_texto
    assert m.data.isoformat() == "2026-12-04T09:00:00-03:00"


def test_so_html():
    m = ler_eml(F / "so_html.eml")
    assert "Aprovado v2" in m.corpo_texto and "p.png" not in m.corpo_texto


def test_thread_id_de_resposta():
    m = ler_eml(F / "resposta.eml")
    assert m.thread_id == "m1@silva-adv.example"
    assert m.in_reply_to == "m1@silva-adv.example"


def test_ler_pasta_ordenada_por_nome():
    nomes = [m.message_id for m in ler_pasta_eml(F)]
    assert nomes == [f"m{i}@silva-adv.example" for i in (3, 5, 2, 1, 4)]


def test_destinatarios_cc_com_virgula_e_ordem():
    from app.ingestao.leitor_eml import mensagem_de_bytes

    m = mensagem_de_bytes(
        b"From: a@x\r\nTo: Ana <ana@x>, B <b@x>\r\nCc: C <c@x>\r\n"
        b"Subject: x\r\nMessage-ID: <d@x>\r\n\r\ncorpo"
    )
    assert [(d.email, d.nome, d.tipo, d.ordem) for d in m.destinatarios] == [
        ("ana@x", "Ana", "to", 0),
        ("b@x", "B", "to", 1),
        ("c@x", "C", "cc", 2),
    ]
