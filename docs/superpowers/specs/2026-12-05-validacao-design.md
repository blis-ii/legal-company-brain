# Design: Validação (Etapas 3 a 5) do Legal Company Brain

**Data:** 05/12/2026 · **Status:** aprovado pelo time · **Depende de:** `2026-12-05-fontes-e-ingestao-design.md`

## 1. Intenção
Antes de um contrato sair, o advogado precisa saber três coisas, nesta ordem:
1. **O contrato foi alterado** em relação ao que foi combinado?
2. **As leis** em que o combinado se apoia **ainda estão de pé**?
3. **Qual a probabilidade de o contrato precisar mudar de novo**?

**Uso:** quando o risco é alto, o advogado **pega a justificativa e altera o contrato de novo**. Por isso cada justificativa precisa dizer **o que motivou** o risco, **de onde veio** (com fonte que se possa abrir) e **o que fazer**.

## 2. Objetivos e anti-objetivos
- **Objetivo:** devolver um resultado auditável, em que cada número e cada alerta levam a uma fonte.
- **Anti-objetivo:** uma probabilidade "da IA" sem explicação; um passo que falha em silêncio (uma API fora do ar tem que aparecer como "não verificado").
- **Fora de escopo:** "furos de roteiro" (descartado pelo time) e treinar modelos de ML (não há histórico real).

## 3. Abordagens para o passo 3
| | Abordagem | Veredito |
|---|---|---|
| **A** | **Modelo de decisão por pontuação com pesos fixos** e uma função logística | **Escolhida**: transparente, auditável, sem precisar de dados de treino |
| B | ML treinado (regressão ou árvore) | Descartada: não há histórico real; com dados sintéticos seria um modelo de faz de conta |
| C | Probabilidade estimada pelo LLM | Descartada: não pode ser auditada, e rastreabilidade vale 20 pontos na banca |

## 4. Desenho

### Passo 1: Alteração do contrato
- Entrada: o vínculo vigente da thread (`versao_citada`) e o contrato (`versao_vigente`, `vigente_desde`).
- Resultado: `igual` | `divergente` | `sem_vinculo`, com fonte = o e-mail do combinado e o registro do contrato.

### Passo 2: Vigência das leis
- Para cada `referencia_lei` das mensagens do contrato: consultar a **API de leis** e obter a data da última alteração do artigo (ou da norma, se a API não tiver granularidade por artigo).
- Resultado por artigo: `vigente` (sem alteração depois do combinado) | `alterado` (com data e link) | `nao_verificado` (a API falhou ou não encontrou).
- **Cache** local de cada consulta (`consultado_em`), para a demo não depender de rede.
- Também é consultado, se possível, se há **projeto de lei em tramitação** que altere a norma (APIs de dados abertos da Câmara e do Senado). Isso alimenta um sinal do passo 3.

### Passo 3: Probabilidade de alterar de novo
```
p = 1 / (1 + exp(-(b + Σ wᵢ · xᵢ)))
faixa: p < 0,3 → baixo · 0,3 ≤ p ≤ 0,6 → médio · p > 0,6 → alto
```
Os pesos `wᵢ` e o viés `b` ficam em `config/pesos_risco.json`, versionados e documentados. Os valores iniciais estão abaixo e podem ser ajustados pelo time de Direito.

| Sinal `xᵢ` | Como mede | Fonte | Peso inicial |
|---|---|---|---|
| `lei_alterada` | 1 se algum artigo citado está `alterado` | Passo 2 / API de leis | 3,0 |
| `versao_divergente` | 1 se o passo 1 deu `divergente` | E-mail e contrato | 2,0 |
| `pl_em_tramitacao` | 1 se há projeto de lei sobre uma norma citada | API Câmara/Senado | 1,5 |
| `discussoes_abertas` | Número de mensagens `em_discussao` **depois** da última `decisao` do contrato (teto 3) | E-mails | 0,8 por mensagem |
| `versoes_recentes` | Número de versões nos últimos 90 dias (teto 3) | Registro de contratos | 0,5 por versão |
| `pendencias_revisao` | 1 se há vínculo `sugerido` ou `sem_vinculo` do contrato | Fila de revisão | 0,5 |
| viés `b` | | | −2,5 |

(Com esses valores, um contrato sem nenhum sinal fica em p ≈ 0,08, ou seja, baixo. Só uma lei alterada já leva a p ≈ 0,62, ou seja, alto.)

### Saída (para a IA e a interface)
```json
{
  "contrato": "CTR-0042",
  "passo1": {"resultado": "divergente", "versao_combinada": 2, "versao_vigente": 3, "fontes": ["msg:…", "contrato:CTR-0042"]},
  "passo2": [{"norma": "Código Civil", "artigo": "413", "resultado": "alterado", "alterado_em": "2026-11-10", "fonte": "<url>"}],
  "passo3": {
    "probabilidade": 0.87, "faixa": "alto",
    "justificativas": [
      {"sinal": "lei_alterada", "peso": 3.0, "contribuicao": 3.0,
       "fonte": "<url da lei>", "acao_sugerida": "Revisar a cláusula de multa: o art. 413 do Código Civil foi alterado em 10/11/2026, depois do combinado de 02/11."}
    ]
  }
}
```
As justificativas vêm ordenadas por contribuição, e a `acao_sugerida` sai de um template por sinal. O LLM (etapa 5) **recebe** esse resultado e redige a recomendação final, citando as fontes. Ele **não altera** a probabilidade.

## 5. Mudança na ingestão
Cada mensagem ganha o campo **`natureza`** = `decisao` | `em_discussao` | `indefinida`.
- Regra inicial (corpo e tema do assunto, normalizados): "aprovad", "de acordo", "fechado", "autorizad", "confirmad" → `decisao`. Uma interrogação, "proposta", "sugiro", "podemos", "avaliar", "discutir", "o que acham" → `em_discussao`. Se aparecerem as duas, ou nenhuma, fica `indefinida`.
- O tipo `decisao` do assunto (`... - Decisão ... - Cliente`) favorece `decisao` em caso de empate.

## 6. Demo (complementa as rodadas da ingestão)
| Rodada | Mudança de entrada | Esperado |
|---|---|---|
| Normal | Combinado na v3, lei sem alteração, sem discussões | Passo 1 `igual`, passo 2 `vigente`, risco **baixo** |
| Muda uma entrada | Cadastramos a alteração do art. citado com data posterior ao combinado (simulado, identificado como tal) | Passo 2 `alterado`, risco **alto**, com justificativa e ação sugerida apontando a lei |

## 7. O que fica para quem constrói
A escolha da API de leis concreta (LexML ou dados abertos do Senado/Câmara) e o formato do cache; os templates exatos de `acao_sugerida`; a calibração fina dos pesos junto com o time de Direito.
