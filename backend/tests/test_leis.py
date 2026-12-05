from app.ingestao.leis import extrair_referencias


def test_extrai_referencias_lei():
    refs = extrair_referencias(
        "Conforme art. 413 do Código Civil e Lei 8.245/91, art. 4º, a multa..."
    )
    assert {(r.norma, r.artigo) for r in refs} == {("Código Civil", "413"), ("Lei 8.245/91", "4")}
    assert all(r.trecho for r in refs)


def test_artigo_por_extenso_e_sem_referencia():
    refs = extrair_referencias("nos termos do artigo 421 do Código Civil")
    assert [(r.norma, r.artigo) for r in refs] == [("Código Civil", "421")]
    assert extrair_referencias("Aprovado na v3.") == []
