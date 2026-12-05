"""Lê o Gmail via IMAP com guardrail no protocolo.

- A caixa é aberta em somente leitura (EXAMINE): nada é marcado, movido ou apagado.
- Só são buscadas as mensagens cujo assunto começa com o nome do escritório.
- De cada mensagem vêm só o cabeçalho e as partes text/plain e text/html, sempre com
  BODY.PEEK. Anexos nunca são baixados: viram metadados lidos da BODYSTRUCTURE.
"""

from collections.abc import Iterator

from imapclient import IMAPClient

from app.ingestao.leitor_eml import mensagem_de_bytes
from app.ingestao.modelos import AnexoMeta, MensagemBruta

_CABECALHOS_MIME = {b"content-type", b"content-transfer-encoding", b"mime-version"}


def _s(v) -> str:
    return v.decode(errors="replace") if isinstance(v, bytes) else str(v or "")


def _params(p) -> dict[str, str]:
    if not isinstance(p, tuple):
        return {}
    return {_s(p[i]).lower(): _s(p[i + 1]) for i in range(0, len(p) - 1, 2)}


def _disposicao(parte) -> tuple[str, dict[str, str]]:
    for x in parte[7:]:
        if isinstance(x, tuple) and x and isinstance(x[0], bytes):
            tipo = x[0].lower()
            if tipo in (b"attachment", b"inline"):
                return tipo.decode(), _params(x[1] if len(x) > 1 else None)
    return "", {}


def _folhas(bs, prefixo: str = "") -> Iterator[tuple[str, tuple]]:
    """(número da parte IMAP, parte) de cada folha da BODYSTRUCTURE."""
    if getattr(bs, "is_multipart", False):
        for i, filho in enumerate(bs[0], start=1):
            yield from _folhas(filho, f"{prefixo}{i}" if not prefixo else f"{prefixo}.{i}")
    else:
        yield (prefixo or "1"), bs


def _e_anexo(parte) -> bool:
    disp, params = _disposicao(parte)
    return disp == "attachment" or ("filename" in params)


def partes_texto(bodystructure) -> list[str]:
    return [
        n
        for n, p in _folhas(bodystructure)
        if _s(p[0]).lower() == "text" and _s(p[1]).lower() in ("plain", "html") and not _e_anexo(p)
    ]


def anexos_de(bodystructure) -> list[AnexoMeta]:
    texto = set(partes_texto(bodystructure))
    anexos = []
    for n, p in _folhas(bodystructure):
        if n in texto:
            continue
        _, disp = _disposicao(p)
        nome = disp.get("filename") or _params(p[2]).get("name") or "sem_nome"
        tamanho = p[6] if isinstance(p[6], int) else 0
        anexos.append(AnexoMeta(nome, f"{_s(p[0])}/{_s(p[1])}".lower(), tamanho))
    return anexos


def _sem_cabecalhos_mime(cabecalho: bytes) -> bytes:
    linhas: list[bytes] = []
    pular = False
    for linha in cabecalho.replace(b"\r\n", b"\n").split(b"\n"):
        if not linha.strip():
            continue
        if linha[:1] in (b" ", b"\t"):
            if not pular:
                linhas.append(linha)
            continue
        pular = linha.split(b":", 1)[0].strip().lower() in _CABECALHOS_MIME
        if not pular:
            linhas.append(linha)
    return b"\r\n".join(linhas) + b"\r\n"


def _parte_mime(parte, corpo: bytes) -> bytes:
    charset = _params(parte[2]).get("charset", "utf-8")
    cte = _s(parte[5]) or "7bit"
    return (
        f'Content-Type: text/{_s(parte[1]).lower()}; charset="{charset}"\r\n'
        f"Content-Transfer-Encoding: {cte}\r\n\r\n"
    ).encode() + corpo


def _montar(cabecalho: bytes, partes: list[tuple[tuple, bytes]]) -> bytes:
    """MIME mínimo só com o cabeçalho e as partes de texto já baixadas."""
    base = _sem_cabecalhos_mime(cabecalho) + b"MIME-Version: 1.0\r\n"
    if len(partes) == 1:
        return base + _parte_mime(*partes[0])
    fronteira = b"blis-texto-apenas"
    corpo = b"".join(b"--" + fronteira + b"\r\n" + _parte_mime(p, c) + b"\r\n" for p, c in partes)
    return (
        base
        + b'Content-Type: multipart/alternative; boundary="'
        + fronteira
        + b'"\r\n\r\n'
        + corpo
        + b"--"
        + fronteira
        + b"--\r\n"
    )


def _pastas_disponiveis(cliente) -> list[str]:
    """Pastas de 'todo o correio' (o Gmail muda o nome conforme o idioma) e depois a INBOX."""
    pares = [(f[1], f[2]) for f in cliente.list_folders()]
    achadas = [nome for flags, nome in pares if b"\\All" in flags]
    comuns = [
        "[Gmail]/All Mail",
        "[Gmail]/Todos os e-mails",
        "[Google Mail]/All Mail",
        "Todos os e-mails",
        "INBOX",
    ]
    return achadas + [p for p in comuns if p in {n for _, n in pares} and p not in achadas]


def _buscar_assunto(cliente, escritorio: str) -> list[int]:
    """O `&` do nome é escape no IMAP: busca crua falha/quebra o comando.

    Busca-se por uma palavra estável e o filtro fino fica no parse_assunto.
    """
    chave = next((p for p in escritorio.split() if "&" not in p and len(p) >= 3), "")
    return cliente.search(["SUBJECT", chave]) if chave else []


def ler_imap(
    host: str,
    usuario: str,
    senha: str,
    escritorio: str,
    pasta: str | None = None,
) -> Iterator[MensagemBruta]:
    """`pasta` força uma caixa (ex.: INBOX); por padrão tenta 'todos os e-mails' do servidor."""
    with IMAPClient(host, ssl=True) as cliente:
        cliente.login(usuario, senha)
        candidatas = [pasta] if pasta else _pastas_disponiveis(cliente)
        selecionada = False
        for nome in candidatas:
            try:
                cliente.select_folder(nome, readonly=True)
                selecionada = True
                break
            except Exception:
                continue
        if not selecionada:
            raise RuntimeError(f"nenhuma pasta de correio encontrada: {candidatas}")
        for uid in _buscar_assunto(cliente, escritorio):
            bs = cliente.fetch([uid], ["BODYSTRUCTURE"])[uid][b"BODYSTRUCTURE"]
            numeros = partes_texto(bs)
            itens = ["BODY.PEEK[HEADER]"] + [f"BODY.PEEK[{n}]" for n in numeros]
            resp = cliente.fetch([uid], itens)[uid]
            folhas = dict(_folhas(bs))
            partes = [(folhas[n], resp.get(f"BODY[{n}]".encode(), b"")) for n in numeros]
            raw = _montar(resp[b"BODY[HEADER]"], partes)
            m = mensagem_de_bytes(raw)
            m.anexos = anexos_de(bs)
            yield m
