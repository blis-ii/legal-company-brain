from app.avaliacao import ids_da_fonte, pontuar, resumo


def _r(*sources, abstencao=False):
    return {"answer": "x", "sources": list(sources), "abstencao": abstencao}


def test_ids_da_fonte():
    assert ids_da_fonte("C1 cl. 10.1; email_01") == {"C1", "email_01"}
    assert ids_da_fonte("P2; A-L14905") == {"P2", "A-L14905"}
    assert ids_da_fonte("normas.json; playbook.json") == set()


def test_fonte_ok_pelo_titulo():
    item = {"fonte": "C4 cl. 8.3", "tipo": "extracao"}
    assert pontuar(item, _r({"title": "C4 · DataGuard", "location": "cl. 8.3"}))["fonte_ok"] is True


def test_fonte_ok_pelo_id_do_email():
    item = {"fonte": "email_03; A-L14905", "tipo": "vigencia"}
    fonte = {"id": "email_03_E3", "title": "E-mail de Paulo", "location": "e-mail"}
    assert pontuar(item, _r(fonte))["fonte_ok"] is True


def test_c1_nao_casa_com_c10():
    item = {"fonte": "C1 cl. 10.1", "tipo": "extracao"}
    assert pontuar(item, _r({"title": "C10 · Outro", "location": "cl. 1"}))["fonte_ok"] is False


def test_sem_id_nao_pontua():
    item = {"fonte": "excecoes.json", "tipo": "excecao"}
    assert pontuar(item, _r({"title": "C1", "location": ""}))["fonte_ok"] is None


def test_abstencao():
    item = {"fonte": "C2", "tipo": "abstencao"}
    assert pontuar(item, _r(abstencao=True))["abstencao_ok"] is True
    assert (
        pontuar(item, _r({"title": "C2 · Embalix", "location": "cl. 8.3"}))["abstencao_ok"] is False
    )
    assert pontuar({"fonte": "C2", "tipo": "extracao"}, _r())["abstencao_ok"] is None


def test_resumo():
    linhas = [{"fonte_ok": True}, {"fonte_ok": False}, {"fonte_ok": None}]
    assert resumo(linhas) == (1, 2)
