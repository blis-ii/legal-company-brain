-- Legal Company Brain: schema (SQLite, mantido portável para Postgres)
-- Specs: docs/superpowers/specs/2026-12-05-fontes-e-ingestao-design.md
--        docs/superpowers/specs/2026-12-05-validacao-design.md
-- Datas em texto ISO-8601 com fuso.

-- ---------- Configuração e escritórios (lidos a cada requisição: trocar aqui vale na hora) ----------
CREATE TABLE IF NOT EXISTS configuracao (
    chave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS escritorios (
    id      INTEGER PRIMARY KEY,
    nome    TEXT NOT NULL UNIQUE,   -- o que vem antes do primeiro " - " no assunto dos e-mails
    dominio TEXT NOT NULL UNIQUE    -- domínio do e-mail de login das pessoas do escritório
);

-- ---------- Acesso (por pasta, não por hierarquia) ----------
CREATE TABLE IF NOT EXISTS pastas (
    id   INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS pessoas (
    id    INTEGER PRIMARY KEY,
    nome  TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    papel TEXT NOT NULL CHECK (papel IN ('advogado', 'estagiario', 'admin')),  -- informativo, não define acesso
    escritorio_id INTEGER REFERENCES escritorios(id)  -- o escritório não define acesso: pasta é pasta
);

-- Sessões de login: o token identifica a pessoa; nenhuma rota aceita "pessoa" vinda do cliente.
CREATE TABLE IF NOT EXISTS sessoes (
    token     TEXT PRIMARY KEY,
    pessoa_id INTEGER NOT NULL REFERENCES pessoas(id),
    criada_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS acessos (
    pessoa_id INTEGER NOT NULL REFERENCES pessoas(id),
    pasta_id  INTEGER NOT NULL REFERENCES pastas(id),
    PRIMARY KEY (pessoa_id, pasta_id)
);

-- ---------- Clientes e contratos ----------
CREATE TABLE IF NOT EXISTS clientes (
    id               INTEGER PRIMARY KEY,
    nome             TEXT NOT NULL,
    nome_normalizado TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS contratos (
    id             INTEGER PRIMARY KEY,
    pasta_id       INTEGER NOT NULL REFERENCES pastas(id),
    cliente_id     INTEGER NOT NULL REFERENCES clientes(id),
    codigo         TEXT NOT NULL UNIQUE,
    versao_vigente INTEGER NOT NULL CHECK (versao_vigente >= 1),
    vigente_desde  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS versoes_contrato (
    id            INTEGER PRIMARY KEY,
    contrato_id   INTEGER NOT NULL REFERENCES contratos(id),
    versao        INTEGER NOT NULL CHECK (versao >= 1),
    vigente_desde TEXT NOT NULL,
    UNIQUE (contrato_id, versao)
);

-- ---------- Mensagens (texto apenas; anexos nunca são baixados) ----------
CREATE TABLE IF NOT EXISTS mensagens (
    id               INTEGER PRIMARY KEY,
    fonte            TEXT NOT NULL DEFAULT 'gmail' CHECK (fonte IN ('gmail', 'slack')),
    message_id       TEXT NOT NULL UNIQUE,
    thread_id        TEXT NOT NULL,
    in_reply_to      TEXT,
    remetente        TEXT NOT NULL,
    destinatarios    TEXT NOT NULL DEFAULT '[]',  -- JSON
    data             TEXT NOT NULL,
    assunto          TEXT NOT NULL,
    assunto_tipo     TEXT CHECK (assunto_tipo IN ('contrato', 'decisao')),
    assunto_cliente  TEXT,
    corpo_texto      TEXT NOT NULL,
    natureza         TEXT NOT NULL DEFAULT 'indefinida'
                     CHECK (natureza IN ('decisao', 'em_discussao', 'indefinida')),
    truncado         INTEGER NOT NULL DEFAULT 0 CHECK (truncado IN (0, 1)),
    suspeita_injecao INTEGER NOT NULL DEFAULT 0 CHECK (suspeita_injecao IN (0, 1)),
    coletado_em      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS anexos_meta (
    id            INTEGER PRIMARY KEY,
    mensagem_id   INTEGER NOT NULL REFERENCES mensagens(id),
    nome          TEXT NOT NULL,
    tipo_mime     TEXT NOT NULL,
    tamanho_bytes INTEGER NOT NULL CHECK (tamanho_bytes >= 0)
);

-- ---------- Vínculos (só de acréscimo: nunca UPDATE/DELETE) ----------
CREATE TABLE IF NOT EXISTS vinculos (
    id             INTEGER PRIMARY KEY,
    mensagem_id    INTEGER NOT NULL REFERENCES mensagens(id),
    contrato_id    INTEGER REFERENCES contratos(id),
    versao_citada  INTEGER CHECK (versao_citada >= 1),
    metodo         TEXT NOT NULL CHECK (metodo IN ('regra', 'thread', 'regra+thread', 'ia', 'manual')),
    confianca      REAL NOT NULL CHECK (confianca BETWEEN 0 AND 1),
    trecho         TEXT NOT NULL DEFAULT '',
    status         TEXT NOT NULL CHECK (status IN ('confirmado', 'sugerido', 'sem_vinculo')),
    confirmado_por INTEGER REFERENCES pessoas(id),
    criado_em      TEXT NOT NULL,
    CHECK (metodo <> 'ia' OR status <> 'confirmado')  -- a IA nunca confirma sozinha
);

CREATE TRIGGER IF NOT EXISTS vinculos_sem_update BEFORE UPDATE ON vinculos
BEGIN SELECT RAISE(ABORT, 'vinculos sao so de acrescimo'); END;
CREATE TRIGGER IF NOT EXISTS vinculos_sem_delete BEFORE DELETE ON vinculos
BEGIN SELECT RAISE(ABORT, 'vinculos sao so de acrescimo'); END;

-- ---------- Leis ----------
CREATE TABLE IF NOT EXISTS normas (
    id                INTEGER PRIMARY KEY,
    nome              TEXT NOT NULL UNIQUE,
    identificador_api TEXT,
    url               TEXT
);

CREATE TABLE IF NOT EXISTS referencias_lei (
    id          INTEGER PRIMARY KEY,
    mensagem_id INTEGER NOT NULL REFERENCES mensagens(id),
    norma_id    INTEGER NOT NULL REFERENCES normas(id),
    artigo      TEXT NOT NULL,
    trecho      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consultas_lei (
    id               INTEGER PRIMARY KEY,
    norma_id         INTEGER NOT NULL REFERENCES normas(id),
    artigo           TEXT NOT NULL,
    resultado        TEXT NOT NULL CHECK (resultado IN ('vigente', 'alterado', 'nao_verificado')),
    alterado_em      TEXT,
    pl_em_tramitacao INTEGER NOT NULL DEFAULT 0 CHECK (pl_em_tramitacao IN (0, 1)),
    url_fonte        TEXT,
    consultado_em    TEXT NOT NULL,
    resposta_bruta   TEXT  -- JSON
);

-- ---------- Validação / risco ----------
CREATE TABLE IF NOT EXISTS avaliacoes_risco (
    id               INTEGER PRIMARY KEY,
    contrato_id      INTEGER NOT NULL REFERENCES contratos(id),
    calculado_em     TEXT NOT NULL,
    probabilidade    REAL NOT NULL CHECK (probabilidade BETWEEN 0 AND 1),
    faixa            TEXT NOT NULL CHECK (faixa IN ('baixo', 'medio', 'alto')),
    passo1_resultado TEXT NOT NULL CHECK (passo1_resultado IN ('igual', 'divergente', 'sem_vinculo')),
    versao_combinada INTEGER,
    versao_vigente   INTEGER NOT NULL,
    pesos_versao     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS justificativas_risco (
    id            INTEGER PRIMARY KEY,
    avaliacao_id  INTEGER NOT NULL REFERENCES avaliacoes_risco(id),
    sinal         TEXT NOT NULL CHECK (sinal IN ('lei_alterada', 'versao_divergente', 'pl_em_tramitacao',
                                                 'discussoes_abertas', 'versoes_recentes', 'pendencias_revisao')),
    valor         REAL NOT NULL,
    peso          REAL NOT NULL,
    contribuicao  REAL NOT NULL,
    fonte_tipo    TEXT NOT NULL CHECK (fonte_tipo IN ('mensagem', 'consulta_lei', 'contrato', 'vinculo')),
    fonte_id      INTEGER NOT NULL,
    acao_sugerida TEXT NOT NULL
);

-- ---------- Índices ----------
CREATE INDEX IF NOT EXISTS ix_mensagens_thread      ON mensagens(thread_id);
CREATE INDEX IF NOT EXISTS ix_mensagens_natureza    ON mensagens(natureza, data);
CREATE INDEX IF NOT EXISTS ix_vinculos_mensagem     ON vinculos(mensagem_id);
CREATE INDEX IF NOT EXISTS ix_vinculos_contrato     ON vinculos(contrato_id, status, criado_em);
CREATE INDEX IF NOT EXISTS ix_acessos_pessoa        ON acessos(pessoa_id);
CREATE INDEX IF NOT EXISTS ix_versoes_contrato      ON versoes_contrato(contrato_id, vigente_desde);
CREATE INDEX IF NOT EXISTS ix_consultas_lei         ON consultas_lei(norma_id, artigo, consultado_em);
CREATE INDEX IF NOT EXISTS ix_avaliacoes_contrato   ON avaliacoes_risco(contrato_id, calculado_em);
