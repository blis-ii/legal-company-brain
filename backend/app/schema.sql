-- Spinal: schema SQLite, nomenclatura padronizada e normalização até 5FN.
-- Tabelas tb_, índices idx_, constraints pk_/fk_/uq_/ck_, triggers tr_.
-- Datas ISO-8601 com fuso. Vínculos são somente de acréscimo.
-- A conexão deve executar PRAGMA foreign_keys = ON e
-- PRAGMA recursive_triggers = ON antes deste script.

-- ---------- Configuração e escritórios ----------
CREATE TABLE IF NOT EXISTS tb_configuracao (
    chave TEXT NOT NULL,
    valor TEXT NOT NULL,
    CONSTRAINT pk_tb_configuracao PRIMARY KEY (chave)
);

CREATE TABLE IF NOT EXISTS tb_escritorios (
    id      INTEGER NOT NULL,
    nome    TEXT NOT NULL,
    dominio TEXT NOT NULL,
    CONSTRAINT pk_tb_escritorios PRIMARY KEY (id),
    CONSTRAINT uq_tb_escritorios_nome UNIQUE (nome),
    CONSTRAINT uq_tb_escritorios_dominio UNIQUE (dominio)
);

-- ---------- Acesso (por pasta, não por hierarquia) ----------
CREATE TABLE IF NOT EXISTS tb_pastas (
    id   INTEGER NOT NULL,
    nome TEXT NOT NULL,
    CONSTRAINT pk_tb_pastas PRIMARY KEY (id),
    CONSTRAINT uq_tb_pastas_nome UNIQUE (nome)
);

-- O escritório da pessoa é derivado do domínio do e-mail, não armazenado.
CREATE TABLE IF NOT EXISTS tb_pessoas (
    id    INTEGER NOT NULL,
    nome  TEXT NOT NULL,
    email TEXT NOT NULL,
    papel TEXT NOT NULL,
    CONSTRAINT pk_tb_pessoas PRIMARY KEY (id),
    CONSTRAINT uq_tb_pessoas_email UNIQUE (email),
    CONSTRAINT ck_tb_pessoas_papel CHECK (papel IN ('advogado', 'estagiario', 'admin'))
);

CREATE TABLE IF NOT EXISTS tb_sessoes (
    token     TEXT NOT NULL,
    pessoa_id INTEGER NOT NULL,
    criada_em TEXT NOT NULL DEFAULT (datetime('now')),
    CONSTRAINT pk_tb_sessoes PRIMARY KEY (token),
    CONSTRAINT fk_tb_sessoes_pessoas FOREIGN KEY (pessoa_id)
        REFERENCES tb_pessoas (id) ON DELETE RESTRICT
);

-- Relação N:N: papel/escritório não definem acesso.
CREATE TABLE IF NOT EXISTS tb_pessoa_pasta (
    pessoa_id INTEGER NOT NULL,
    pasta_id  INTEGER NOT NULL,
    CONSTRAINT pk_tb_pessoa_pasta PRIMARY KEY (pessoa_id, pasta_id),
    CONSTRAINT fk_tb_pessoa_pasta_pessoas FOREIGN KEY (pessoa_id)
        REFERENCES tb_pessoas (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_pessoa_pasta_pastas FOREIGN KEY (pasta_id)
        REFERENCES tb_pastas (id) ON DELETE RESTRICT
);

-- ---------- Clientes, contratos e versões (isolados por escritório) ----------
CREATE TABLE IF NOT EXISTS tb_clientes (
    id               INTEGER NOT NULL,
    escritorio_id    INTEGER NOT NULL,
    nome             TEXT NOT NULL,
    nome_normalizado TEXT NOT NULL,
    CONSTRAINT pk_tb_clientes PRIMARY KEY (id),
    CONSTRAINT fk_tb_clientes_escritorios FOREIGN KEY (escritorio_id)
        REFERENCES tb_escritorios (id) ON DELETE RESTRICT,
    CONSTRAINT uq_tb_clientes_escritorio_nome_normalizado
        UNIQUE (escritorio_id, nome_normalizado),
    CONSTRAINT uq_tb_clientes_escritorio_id_id UNIQUE (escritorio_id, id)
);

-- versao_vigente/vigente_desde não ficam aqui: derivam de tb_contrato_versoes.
CREATE TABLE IF NOT EXISTS tb_contratos (
    id            INTEGER NOT NULL,
    escritorio_id INTEGER NOT NULL,
    pasta_id      INTEGER NOT NULL,
    cliente_id    INTEGER NOT NULL,
    codigo        TEXT NOT NULL,
    CONSTRAINT pk_tb_contratos PRIMARY KEY (id),
    CONSTRAINT fk_tb_contratos_escritorios FOREIGN KEY (escritorio_id)
        REFERENCES tb_escritorios (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_contratos_pastas FOREIGN KEY (pasta_id)
        REFERENCES tb_pastas (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_contratos_clientes FOREIGN KEY (escritorio_id, cliente_id)
        REFERENCES tb_clientes (escritorio_id, id) ON DELETE RESTRICT,
    CONSTRAINT uq_tb_contratos_escritorio_codigo UNIQUE (escritorio_id, codigo)
);

CREATE TABLE IF NOT EXISTS tb_contrato_versoes (
    id            INTEGER NOT NULL,
    contrato_id   INTEGER NOT NULL,
    versao        INTEGER NOT NULL,
    vigente_desde TEXT NOT NULL,
    CONSTRAINT pk_tb_contrato_versoes PRIMARY KEY (id),
    CONSTRAINT fk_tb_contrato_versoes_contratos FOREIGN KEY (contrato_id)
        REFERENCES tb_contratos (id) ON DELETE RESTRICT,
    CONSTRAINT uq_tb_contrato_versoes_contrato_id_versao UNIQUE (contrato_id, versao),
    CONSTRAINT ck_tb_contrato_versoes_versao CHECK (versao >= 1),
    CONSTRAINT ck_tb_contrato_versoes_vigente_desde
        CHECK (
            length(vigente_desde) = 10
            AND substr(vigente_desde, 5, 1) = '-'
            AND substr(vigente_desde, 8, 1) = '-'
            AND strftime('%Y-%m-%d', vigente_desde) IS NOT NULL
            AND strftime('%Y-%m-%d', vigente_desde) = vigente_desde
        )
);

-- ---------- Destinatários normalizados (To/Cc, nome e ordem) ----------
CREATE TABLE IF NOT EXISTS tb_destinatarios (
    id           INTEGER NOT NULL,
    email        TEXT NOT NULL,
    nome_exibicao TEXT NOT NULL DEFAULT '',
    CONSTRAINT pk_tb_destinatarios PRIMARY KEY (id),
    CONSTRAINT uq_tb_destinatarios_email_nome UNIQUE (email, nome_exibicao)
);

CREATE TABLE IF NOT EXISTS tb_mensagem_destinatarios (
    mensagem_id     INTEGER NOT NULL,
    ordem           INTEGER NOT NULL,
    destinatario_id INTEGER NOT NULL,
    tipo            TEXT NOT NULL,
    CONSTRAINT pk_tb_mensagem_destinatarios PRIMARY KEY (mensagem_id, tipo, ordem),
    CONSTRAINT fk_tb_mensagem_destinatarios_mensagens FOREIGN KEY (mensagem_id)
        REFERENCES tb_mensagens (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_mensagem_destinatarios_destinatarios FOREIGN KEY (destinatario_id)
        REFERENCES tb_destinatarios (id) ON DELETE RESTRICT,
    CONSTRAINT ck_tb_mensagem_destinatarios_tipo CHECK (tipo IN ('to', 'cc')),
    CONSTRAINT ck_tb_mensagem_destinatarios_ordem CHECK (ordem >= 0)
);

-- ---------- Mensagens (texto apenas; anexos nunca são baixados) ----------
CREATE TABLE IF NOT EXISTS tb_mensagens (
    id               INTEGER NOT NULL,
    escritorio_id    INTEGER,
    fonte            TEXT NOT NULL DEFAULT 'gmail',
    message_id       TEXT NOT NULL,
    thread_id        TEXT NOT NULL,
    in_reply_to      TEXT,
    remetente        TEXT NOT NULL,
    data             TEXT NOT NULL,
    assunto          TEXT NOT NULL,
    assunto_tipo     TEXT,
    assunto_cliente  TEXT,
    corpo_texto      TEXT NOT NULL,
    natureza         TEXT NOT NULL DEFAULT 'indefinida',
    truncado         INTEGER NOT NULL DEFAULT 0,
    suspeita_injecao INTEGER NOT NULL DEFAULT 0,
    coletado_em      TEXT NOT NULL,
    CONSTRAINT pk_tb_mensagens PRIMARY KEY (id),
    CONSTRAINT fk_tb_mensagens_escritorios FOREIGN KEY (escritorio_id)
        REFERENCES tb_escritorios (id) ON DELETE RESTRICT,
    CONSTRAINT uq_tb_mensagens_message_id UNIQUE (message_id),
    CONSTRAINT ck_tb_mensagens_fonte CHECK (fonte IN ('gmail', 'slack')),
    CONSTRAINT ck_tb_mensagens_assunto_tipo
        CHECK (assunto_tipo IS NULL OR assunto_tipo IN ('contrato', 'decisao')),
    CONSTRAINT ck_tb_mensagens_natureza
        CHECK (natureza IN ('decisao', 'em_discussao', 'indefinida')),
    CONSTRAINT ck_tb_mensagens_truncado CHECK (truncado IN (0, 1)),
    CONSTRAINT ck_tb_mensagens_suspeita_injecao CHECK (suspeita_injecao IN (0, 1)),
    CONSTRAINT ck_tb_mensagens_data CHECK (
        length(data) >= 19
        AND substr(data, 5, 1) = '-' AND substr(data, 8, 1) = '-'
        AND substr(data, 11, 1) IN ('T', ' ') AND substr(data, 14, 1) = ':'
        AND substr(data, 17, 1) = ':'
        AND strftime('%Y-%m-%d', substr(data, 1, 10)) IS NOT NULL
        AND strftime('%Y-%m-%d', substr(data, 1, 10)) = substr(data, 1, 10)
        AND CAST(substr(data, 12, 2) AS INTEGER) BETWEEN 0 AND 23
        AND CAST(substr(data, 15, 2) AS INTEGER) BETWEEN 0 AND 59
        AND CAST(substr(data, 18, 2) AS INTEGER) BETWEEN 0 AND 59
    ),
    CONSTRAINT ck_tb_mensagens_coletado_em CHECK (
        length(coletado_em) >= 19
        AND substr(coletado_em, 5, 1) = '-'
        AND substr(coletado_em, 8, 1) = '-'
        AND substr(coletado_em, 11, 1) IN ('T', ' ')
        AND substr(coletado_em, 14, 1) = ':'
        AND substr(coletado_em, 17, 1) = ':'
        AND strftime('%Y-%m-%d', substr(coletado_em, 1, 10)) IS NOT NULL
        AND strftime('%Y-%m-%d', substr(coletado_em, 1, 10))
            = substr(coletado_em, 1, 10)
        AND CAST(substr(coletado_em, 12, 2) AS INTEGER) BETWEEN 0 AND 23
        AND CAST(substr(coletado_em, 15, 2) AS INTEGER) BETWEEN 0 AND 59
        AND CAST(substr(coletado_em, 18, 2) AS INTEGER) BETWEEN 0 AND 59
    )
);

CREATE TABLE IF NOT EXISTS tb_anexos_meta (
    id            INTEGER NOT NULL,
    mensagem_id   INTEGER NOT NULL,
    nome          TEXT NOT NULL,
    tipo_mime     TEXT NOT NULL,
    tamanho_bytes INTEGER NOT NULL,
    CONSTRAINT pk_tb_anexos_meta PRIMARY KEY (id),
    CONSTRAINT fk_tb_anexos_meta_mensagens FOREIGN KEY (mensagem_id)
        REFERENCES tb_mensagens (id) ON DELETE RESTRICT,
    CONSTRAINT ck_tb_anexos_meta_tamanho_bytes CHECK (tamanho_bytes >= 0)
);

-- ---------- Vínculos (só de acréscimo; a IA nunca confirma) ----------
CREATE TABLE IF NOT EXISTS tb_vinculos (
    id             INTEGER NOT NULL,
    mensagem_id    INTEGER NOT NULL,
    contrato_id    INTEGER,
    versao_citada  INTEGER,
    metodo         TEXT NOT NULL,
    confianca      REAL NOT NULL,
    trecho         TEXT NOT NULL DEFAULT '',
    status         TEXT NOT NULL,
    confirmado_por INTEGER,
    criado_em      TEXT NOT NULL,
    CONSTRAINT pk_tb_vinculos PRIMARY KEY (id),
    CONSTRAINT fk_tb_vinculos_mensagens FOREIGN KEY (mensagem_id)
        REFERENCES tb_mensagens (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_vinculos_contratos FOREIGN KEY (contrato_id)
        REFERENCES tb_contratos (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_vinculos_contrato_versoes FOREIGN KEY (contrato_id, versao_citada)
        REFERENCES tb_contrato_versoes (contrato_id, versao) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_vinculos_pessoas FOREIGN KEY (confirmado_por)
        REFERENCES tb_pessoas (id) ON DELETE RESTRICT,
    CONSTRAINT ck_tb_vinculos_versao_citada
        CHECK (versao_citada IS NULL OR versao_citada >= 1),
    CONSTRAINT ck_tb_vinculos_metodo
        CHECK (metodo IN ('regra', 'thread', 'regra+thread', 'ia', 'manual')),
    CONSTRAINT ck_tb_vinculos_confianca CHECK (confianca BETWEEN 0 AND 1),
    CONSTRAINT ck_tb_vinculos_status
        CHECK (status IN ('confirmado', 'sugerido', 'sem_vinculo')),
    CONSTRAINT ck_tb_vinculos_ia_nunca_confirma
        CHECK (metodo <> 'ia' OR status <> 'confirmado'),
    CONSTRAINT ck_tb_vinculos_confirmado_exige_contrato
        CHECK (
            status <> 'confirmado'
            OR (contrato_id IS NOT NULL AND versao_citada IS NOT NULL)
        ),
    CONSTRAINT ck_tb_vinculos_criado_em CHECK (
        length(criado_em) >= 19
        AND substr(criado_em, 5, 1) = '-' AND substr(criado_em, 8, 1) = '-'
        AND substr(criado_em, 11, 1) IN ('T', ' ') AND substr(criado_em, 14, 1) = ':'
        AND substr(criado_em, 17, 1) = ':'
        AND strftime('%Y-%m-%d', substr(criado_em, 1, 10)) IS NOT NULL
        AND strftime('%Y-%m-%d', substr(criado_em, 1, 10)) = substr(criado_em, 1, 10)
        AND CAST(substr(criado_em, 12, 2) AS INTEGER) BETWEEN 0 AND 23
        AND CAST(substr(criado_em, 15, 2) AS INTEGER) BETWEEN 0 AND 59
        AND CAST(substr(criado_em, 18, 2) AS INTEGER) BETWEEN 0 AND 59
    )
);

-- ---------- Leis ----------
CREATE TABLE IF NOT EXISTS tb_normas (
    id                INTEGER NOT NULL,
    escritorio_id     INTEGER NOT NULL,
    nome              TEXT NOT NULL,
    identificador_api TEXT,
    url               TEXT,
    CONSTRAINT pk_tb_normas PRIMARY KEY (id),
    CONSTRAINT fk_tb_normas_escritorios FOREIGN KEY (escritorio_id)
        REFERENCES tb_escritorios (id) ON DELETE RESTRICT,
    CONSTRAINT uq_tb_normas_escritorio_nome UNIQUE (escritorio_id, nome),
    CONSTRAINT uq_tb_normas_escritorio_identificador_api
        UNIQUE (escritorio_id, identificador_api)
);

CREATE TABLE IF NOT EXISTS tb_referencias_lei (
    id          INTEGER NOT NULL,
    mensagem_id INTEGER NOT NULL,
    norma_id    INTEGER NOT NULL,
    artigo      TEXT NOT NULL,
    trecho      TEXT NOT NULL,
    CONSTRAINT pk_tb_referencias_lei PRIMARY KEY (id),
    CONSTRAINT fk_tb_referencias_lei_mensagens FOREIGN KEY (mensagem_id)
        REFERENCES tb_mensagens (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_referencias_lei_normas FOREIGN KEY (norma_id)
        REFERENCES tb_normas (id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS tb_consultas_lei (
    id               INTEGER NOT NULL,
    norma_id         INTEGER NOT NULL,
    artigo           TEXT NOT NULL,
    resultado        TEXT NOT NULL,
    alterado_em      TEXT,
    pl_em_tramitacao INTEGER NOT NULL DEFAULT 0,
    url_fonte        TEXT,
    consultado_em    TEXT NOT NULL,
    resposta_bruta   TEXT,
    CONSTRAINT pk_tb_consultas_lei PRIMARY KEY (id),
    CONSTRAINT fk_tb_consultas_lei_normas FOREIGN KEY (norma_id)
        REFERENCES tb_normas (id) ON DELETE RESTRICT,
    CONSTRAINT ck_tb_consultas_lei_resultado
        CHECK (resultado IN ('vigente', 'alterado', 'nao_verificado')),
    CONSTRAINT ck_tb_consultas_lei_pl_em_tramitacao
        CHECK (pl_em_tramitacao IN (0, 1)),
    CONSTRAINT ck_tb_consultas_lei_alterado_em
        CHECK (
            alterado_em IS NULL
            OR (date(alterado_em) IS NOT NULL AND alterado_em = date(alterado_em))
        )
);

-- ---------- Validação / risco ----------
-- versao_vigente é snapshot histórico do cálculo; faixa sai de probabilidade.
CREATE TABLE IF NOT EXISTS tb_avaliacoes_risco (
    id               INTEGER NOT NULL,
    contrato_id      INTEGER NOT NULL,
    calculado_em     TEXT NOT NULL,
    probabilidade    REAL NOT NULL,
    passo1_resultado TEXT NOT NULL,
    versao_combinada INTEGER,
    versao_vigente   INTEGER NOT NULL,
    pesos_versao     TEXT NOT NULL,
    CONSTRAINT pk_tb_avaliacoes_risco PRIMARY KEY (id),
    CONSTRAINT fk_tb_avaliacoes_risco_contratos FOREIGN KEY (contrato_id)
        REFERENCES tb_contratos (id) ON DELETE RESTRICT,
    CONSTRAINT ck_tb_avaliacoes_risco_probabilidade
        CHECK (probabilidade BETWEEN 0 AND 1),
    CONSTRAINT ck_tb_avaliacoes_risco_passo1_resultado
        CHECK (passo1_resultado IN ('igual', 'divergente', 'sem_vinculo')),
    CONSTRAINT ck_tb_avaliacoes_risco_versao_combinada
        CHECK (versao_combinada IS NULL OR versao_combinada >= 1),
    CONSTRAINT ck_tb_avaliacoes_risco_versao_vigente CHECK (versao_vigente >= 1),
    CONSTRAINT ck_tb_avaliacoes_risco_calculado_em CHECK (
        length(calculado_em) >= 19
        AND substr(calculado_em, 5, 1) = '-'
        AND substr(calculado_em, 8, 1) = '-'
        AND substr(calculado_em, 11, 1) IN ('T', ' ')
        AND substr(calculado_em, 14, 1) = ':'
        AND substr(calculado_em, 17, 1) = ':'
        AND strftime('%Y-%m-%d', substr(calculado_em, 1, 10)) IS NOT NULL
        AND strftime('%Y-%m-%d', substr(calculado_em, 1, 10))
            = substr(calculado_em, 1, 10)
        AND CAST(substr(calculado_em, 12, 2) AS INTEGER) BETWEEN 0 AND 23
        AND CAST(substr(calculado_em, 15, 2) AS INTEGER) BETWEEN 0 AND 59
        AND CAST(substr(calculado_em, 18, 2) AS INTEGER) BETWEEN 0 AND 59
    )
);

-- Quatro fontes alternativas; exatamente uma preenchida.
CREATE TABLE IF NOT EXISTS tb_justificativas_risco (
    id              INTEGER NOT NULL,
    avaliacao_id    INTEGER NOT NULL,
    sinal           TEXT NOT NULL,
    valor           REAL NOT NULL,
    peso            REAL NOT NULL,
    mensagem_id     INTEGER,
    consulta_lei_id INTEGER,
    contrato_id     INTEGER,
    vinculo_id      INTEGER,
    acao_sugerida   TEXT NOT NULL,
    CONSTRAINT pk_tb_justificativas_risco PRIMARY KEY (id),
    CONSTRAINT fk_tb_justificativas_risco_avaliacoes_risco FOREIGN KEY (avaliacao_id)
        REFERENCES tb_avaliacoes_risco (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_justificativas_risco_mensagens FOREIGN KEY (mensagem_id)
        REFERENCES tb_mensagens (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_justificativas_risco_consultas_lei FOREIGN KEY (consulta_lei_id)
        REFERENCES tb_consultas_lei (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_justificativas_risco_contratos FOREIGN KEY (contrato_id)
        REFERENCES tb_contratos (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tb_justificativas_risco_vinculos FOREIGN KEY (vinculo_id)
        REFERENCES tb_vinculos (id) ON DELETE RESTRICT,
    CONSTRAINT ck_tb_justificativas_risco_sinal
        CHECK (sinal IN ('lei_alterada', 'versao_divergente', 'pl_em_tramitacao',
                         'discussoes_abertas', 'versoes_recentes', 'pendencias_revisao')),
    CONSTRAINT ck_tb_justificativas_risco_fonte_unica CHECK (
        (CASE WHEN mensagem_id IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN consulta_lei_id IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN contrato_id IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN vinculo_id IS NOT NULL THEN 1 ELSE 0 END) = 1
    )
);

-- ---------- Views de leitura ----------
CREATE VIEW IF NOT EXISTS vw_contratos_vigentes AS
SELECT
    c.id,
    c.escritorio_id,
    c.pasta_id,
    c.cliente_id,
    c.codigo,
    v.versao AS versao_vigente,
    v.vigente_desde
FROM tb_contratos AS c
JOIN tb_contrato_versoes AS v
  ON v.id = (
      SELECT v2.id
      FROM tb_contrato_versoes AS v2
      WHERE v2.contrato_id = c.id
      ORDER BY v2.versao DESC
      LIMIT 1
  );

CREATE VIEW IF NOT EXISTS vw_avaliacoes_risco AS
SELECT
    id,
    contrato_id,
    calculado_em,
    probabilidade,
    CASE
        WHEN probabilidade < 0.3 THEN 'baixo'
        WHEN probabilidade <= 0.6 THEN 'medio'
        ELSE 'alto'
    END AS faixa,
    passo1_resultado,
    versao_combinada,
    versao_vigente,
    pesos_versao
FROM tb_avaliacoes_risco;

CREATE VIEW IF NOT EXISTS vw_justificativas_risco AS
SELECT
    id,
    avaliacao_id,
    sinal,
    valor,
    peso,
    valor * peso AS contribuicao,
    CASE
        WHEN mensagem_id IS NOT NULL THEN 'mensagem'
        WHEN consulta_lei_id IS NOT NULL THEN 'consulta_lei'
        WHEN contrato_id IS NOT NULL THEN 'contrato'
        WHEN vinculo_id IS NOT NULL THEN 'vinculo'
    END AS fonte_tipo,
    COALESCE(mensagem_id, consulta_lei_id, contrato_id, vinculo_id) AS fonte_id,
    acao_sugerida
FROM tb_justificativas_risco;

-- ---------- Índices ----------
CREATE INDEX IF NOT EXISTS idx_tb_sessoes_pessoa_id ON tb_sessoes (pessoa_id);
CREATE INDEX IF NOT EXISTS idx_tb_pessoa_pasta_pasta_id_pessoa_id
    ON tb_pessoa_pasta (pasta_id, pessoa_id);
CREATE INDEX IF NOT EXISTS idx_tb_clientes_escritorio_nome
    ON tb_clientes (escritorio_id, nome_normalizado);
CREATE INDEX IF NOT EXISTS idx_tb_contratos_escritorio_cliente_codigo
    ON tb_contratos (escritorio_id, cliente_id, codigo);
CREATE INDEX IF NOT EXISTS idx_tb_contratos_pasta_id ON tb_contratos (pasta_id);
CREATE INDEX IF NOT EXISTS idx_tb_contrato_versoes_contrato_versao
    ON tb_contrato_versoes (contrato_id, versao);
CREATE INDEX IF NOT EXISTS idx_tb_destinatarios_email ON tb_destinatarios (email);
CREATE INDEX IF NOT EXISTS idx_tb_mensagem_destinatarios_destinatario
    ON tb_mensagem_destinatarios (destinatario_id, mensagem_id);
CREATE INDEX IF NOT EXISTS idx_tb_mensagens_thread_id_id
    ON tb_mensagens (thread_id, id);
CREATE INDEX IF NOT EXISTS idx_tb_mensagens_natureza_data_id
    ON tb_mensagens (natureza, data, id);
CREATE INDEX IF NOT EXISTS idx_tb_anexos_meta_mensagem_id ON tb_anexos_meta (mensagem_id);
CREATE INDEX IF NOT EXISTS idx_tb_vinculos_mensagem_id_id
    ON tb_vinculos (mensagem_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_tb_vinculos_contrato_status_criado
    ON tb_vinculos (contrato_id, status, criado_em DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_tb_normas_escritorio_nome
    ON tb_normas (escritorio_id, nome);
CREATE INDEX IF NOT EXISTS idx_tb_referencias_lei_mensagem_id
    ON tb_referencias_lei (mensagem_id);
CREATE INDEX IF NOT EXISTS idx_tb_referencias_lei_norma_artigo
    ON tb_referencias_lei (norma_id, artigo);
CREATE INDEX IF NOT EXISTS idx_tb_consultas_lei_norma_artigo
    ON tb_consultas_lei (norma_id, artigo, consultado_em);
CREATE INDEX IF NOT EXISTS idx_tb_avaliacoes_risco_contrato_calculado
    ON tb_avaliacoes_risco (contrato_id, calculado_em);
CREATE INDEX IF NOT EXISTS idx_tb_justificativas_risco_avaliacao
    ON tb_justificativas_risco (avaliacao_id);

-- ---------- Vínculos: append-only inclusive contra REPLACE ----------
CREATE TRIGGER IF NOT EXISTS tr_tb_vinculos_sem_update
BEFORE UPDATE ON tb_vinculos
BEGIN SELECT RAISE(ABORT, 'vinculos sao so de acrescimo'); END;

CREATE TRIGGER IF NOT EXISTS tr_tb_vinculos_sem_delete
BEFORE DELETE ON tb_vinculos
BEGIN SELECT RAISE(ABORT, 'vinculos sao so de acrescimo'); END;

CREATE TRIGGER IF NOT EXISTS tr_tb_vinculos_sem_replace
BEFORE INSERT ON tb_vinculos
WHEN NEW.id IS NOT NULL AND EXISTS (SELECT 1 FROM tb_vinculos WHERE id = NEW.id)
BEGIN SELECT RAISE(ABORT, 'vinculos sao so de acrescimo'); END;

-- O vínculo tem que ligar mensagem e contrato do mesmo escritório.
CREATE TRIGGER IF NOT EXISTS tr_tb_vinculos_escritorio_coerente
BEFORE INSERT ON tb_vinculos
WHEN NEW.contrato_id IS NOT NULL
 AND NOT EXISTS (
     SELECT 1 FROM tb_mensagens m
     JOIN tb_contratos c ON c.escritorio_id = m.escritorio_id
     WHERE m.id = NEW.mensagem_id AND c.id = NEW.contrato_id
 )
BEGIN SELECT RAISE(ABORT, 'vinculo entre escritorios diferentes'); END;

PRAGMA user_version = 2;