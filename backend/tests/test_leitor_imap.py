import re
from unittest.mock import MagicMock, patch

from imapclient.response_types import BodyData

from app.ingestao.leitor_imap import anexos_de, ler_imap, partes_texto

PLAIN = (b"text", b"plain", (b"charset", b"utf-8"), None, None, b"quoted-printable", 40, 2)
HTML = (b"text", b"html", (b"charset", b"utf-8"), None, None, b"7bit", 60, 1)
PDF = (
    b"application",
    b"pdf",
    (b"name", b"contrato.pdf"),
    None,
    None,
    b"base64",
    2048,
    None,
    (b"attachment", (b"filename", b"contrato.pdf")),
    None,
)
MISTO = BodyData.create(((PLAIN, HTML, b"alternative"), PDF, b"mixed"))
SIMPLES = BodyData.create(PLAIN)

HEADER = (
    b"From: Dra. Ana <ana@silva-adv.example>\r\n"
    b"To: equipe@silva-adv.example\r\n"
    b"Subject: =?UTF-8?Q?SILVA_ADVOGADOS_-_Decis=C3=A3o_multa_-_Maria_Souza?=\r\n"
    b"Message-ID: <m1@silva-adv.example>\r\n"
    b"Date: Fri, 04 Dec 2026 10:00:00 -0300\r\n"
    b"MIME-Version: 1.0\r\n"
    b'Content-Type: multipart/mixed;\r\n boundary="XYZ"\r\n\r\n'
)


def test_partes_texto_multipart():
    assert partes_texto(MISTO) == ["1.1", "1.2"]


def test_partes_texto_simples():
    assert partes_texto(SIMPLES) == ["1"]


def test_anexos_de():
    anexos = anexos_de(MISTO)
    assert [(a.nome, a.tipo_mime, a.tamanho_bytes) for a in anexos] == [
        ("contrato.pdf", "application/pdf", 2048)
    ]
    assert anexos_de(SIMPLES) == []


def _servidor():
    pedidos: list[list[str]] = []

    def fetch(uids, itens):
        pedidos.append(list(itens))
        resp = {}
        for item in itens:
            if item == "BODYSTRUCTURE":
                resp[b"BODYSTRUCTURE"] = MISTO
            elif item == "BODY.PEEK[HEADER]":
                resp[b"BODY[HEADER]"] = HEADER
            elif item == "BODY.PEEK[1.1]":
                resp[b"BODY[1.1]"] = b"Aprovada a multa do CTR-0042 v3 =\r\npara 10%.\r\n"
            elif item == "BODY.PEEK[1.2]":
                resp[b"BODY[1.2]"] = b"<p>Aprovada</p>"
        return {uid: resp for uid in uids}

    cliente = MagicMock()
    cliente.__enter__.return_value = cliente
    cliente.search.return_value = [7]
    cliente.fetch.side_effect = fetch
    return cliente, pedidos


def test_ler_imap_somente_leitura_e_sem_anexo():
    cliente, pedidos = _servidor()
    with patch("app.ingestao.leitor_imap.IMAPClient", return_value=cliente):
        msgs = list(ler_imap("imap.x", "u", "s", "SILVA ADVOGADOS"))

    cliente.login.assert_called_once_with("u", "s")
    cliente.select_folder.assert_called_once_with("[Gmail]/All Mail", readonly=True)
    cliente.search.assert_called_once_with(["SUBJECT", "SILVA ADVOGADOS -"])
    permitido = re.compile(r"^(BODYSTRUCTURE|BODY\.PEEK\[HEADER\]|BODY\.PEEK\[1\.[12]\])$")
    assert pedidos and all(permitido.match(i) for itens in pedidos for i in itens)
    assert "BODY.PEEK[2]" not in [i for itens in pedidos for i in itens]

    (m,) = msgs
    assert m.message_id == "m1@silva-adv.example"
    assert m.assunto == "SILVA ADVOGADOS - Decisão multa - Maria Souza"
    assert "CTR-0042 v3 para 10%" in m.corpo_texto
    assert [a.nome for a in m.anexos] == ["contrato.pdf"]
