"""Ajudas comuns aos testes da API."""


def entrar(client, conn, pessoa_id: int) -> dict[str, str]:
    """Faz login (POST /sessao) com o e-mail da pessoa e devolve o cabeçalho com o token."""
    email = conn.execute("SELECT email FROM tb_pessoas WHERE id = ?", (pessoa_id,)).fetchone()[0]
    r = client.post("/sessao", json={"email": email})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}
