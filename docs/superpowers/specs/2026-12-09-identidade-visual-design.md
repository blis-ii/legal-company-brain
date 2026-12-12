# Spinal: identidade visual (direção B, "Técnico")

> **Status:** direção escolhida pelo dono em 09/12/2026; fundamentos e primeira leva de componentes montados no Figma em 09/12/2026, aguardando revisão do dono. Ainda não aplicado no código.
>
> **Figma:** https://www.figma.com/design/NGwpiMakkFxaUkpNFzJSlT/Spinal

## 1. Intenção

Identidade minimalista, na linha de composio.dev, devin.ai, labs.google e claude.com. A marca fica quieta para que a única cor da tela seja a do status: no Spinal, verde, âmbar e vermelho dizem se algo ainda vale.

É uma evolução da identidade da `feat/frontend-spinal`, não uma troca: o símbolo das vértebras e a JetBrains Mono ficam.

## 2. Abordagens consideradas

| Direção | Resumo | Situação |
|---|---|---|
| A, Papel | Fundo quente, título em Source Serif 4, canto 8px, sem azul | Recomendada por mim; não escolhida |
| **B, Técnico** | Neutro frio, Geist em tudo, botões retos em mono maiúscula, sem azul nem serifa | **Escolhida pelo dono** |
| C, Tinta | Marinho como cor do texto, azul só no símbolo e em links | Descartada: a menos minimalista |

Custo conhecido da B: é a que mais se parece com ferramentas de desenvolvedor. O que a diferencia é o símbolo e o uso da cor só para status.

## 3. O que fica, o que sai

| Fica | Sai |
|---|---|
| Símbolo das três vértebras | Azul-marinho `#0A192F`, azul `#1E3A8A`, azul-claro `#60A5FA`, fundo `#F4F7FB` |
| JetBrains Mono | Source Serif 4 e Inter |
| Foco visível, `prefers-reduced-motion`, números tabulares | Cantos arredondados e sombras |

## 4. Cores

Neutros (modo claro; o escuro é o espelho):

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `fundo` | `#F6F6F6` | `#0F0F0F` | página |
| `superficie` | `#FFFFFF` | `#1A1A1A` | campo de texto, linha em destaque |
| `linha` | `#D9D9D9` | `#2E2E2E` | divisórias e bordas de 1px que não são controle |
| `linha-forte` | `#8A8A8A` | `#6E6E6E` | borda de controles (campo, botão secundário): contraste 3:1 |
| `mudo` | `#6A6A6A` | `#9A9A9A` | texto secundário, rótulos |
| `tinta` | `#0F0F0F` | `#F6F6F6` | texto, botão principal, símbolo |

Status (a única cor da interface):

| Token | Texto (claro / escuro) | Fundo (claro / escuro) | Rótulo |
|---|---|---|---|
| `status/vale` | `#2A6B45` / `#7FC79A` | `#E3EFE6` / `#16301F` | VALE |
| `status/rever` | `#8A5A12` / `#E0B565` | `#F5EAD2` / `#33270F` | REVER |
| `status/vencida` | `#9C2F25` / `#EA8A7E` | `#F6E1DD` / `#3A1A16` | VENCIDA |

Contraste medido (WCAG): todo par de texto passa de 4,5:1. O menor é `rever` no claro (4,95:1) e `mudo` sobre `fundo` no claro (5,0:1). `linha-forte` dá 3,4:1 sobre `superficie`.

Regras: status nunca é só cor, sempre vem com o rótulo escrito. Cor de status não é usada para decoração, botão ou link. Link é `tinta` sublinhado.

## 5. Tipografia

Geist (texto e títulos, pesos 400 e 500) e JetBrains Mono (rótulos, botões, datas, citações). As duas são livres (SIL OFL).

| Estilo | Fonte | Tamanho / linha | Peso | Espaço entre letras |
|---|---|---|---|---|
| Título de página | Geist | 44 / 48 | 400 | -0,03em |
| Título de seção | Geist | 28 / 32 | 400 | -0,02em |
| Subtítulo | Geist | 20 / 26 | 500 | -0,01em |
| Texto | Geist | 15 / 24 | 400 | 0 |
| Texto pequeno | Geist | 13 / 20 | 400 | 0 |
| Rótulo | JetBrains Mono, maiúsculas | 11 / 12 | 500 | +0,08em |
| Botão | JetBrains Mono, maiúsculas | 12 / 12 | 500 | +0,06em |
| Citação de fonte | JetBrains Mono | 12 / 20 | 400 | 0 |

Títulos nunca em negrito: a hierarquia vem do tamanho.

## 6. Forma e espaço

- Canto: 0 em tudo.
- Bordas: 1px em `linha`. Sem sombras, sem degradês.
- Espaços: 4, 8, 12, 16, 24, 32, 48, 64.
- Movimento: só mudança de estado, até 150ms; nada decorativo.

## 7. Logo

- Símbolo: quadrado reto em `tinta` com três barras retas na cor do `fundo`. A do meio é mais larga e opaca; as outras duas ficam a 45% de opacidade. A vértebra do meio é a peça que mudou.
- Nome: "Spinal" em Geist 500, -0,01em, ao lado do símbolo.
- Versões: clara, escura e só o símbolo.

## 8. Componentes da primeira leva no Figma

Logo, botão (principal e secundário), etiqueta de status, linha de alerta, citação de fonte, campo de texto, cabeçalho de tabela.

No Figma (montado em 09/12/2026):

- Página `Fundamentos`: folhas `Fundamentos / Claro` e `Fundamentos / Escuro` (a escura é a mesma folha com o modo da coleção trocado).
- Página `Componentes`: `Símbolo`, `Logo`, `Botão` (Tipo: Principal, Secundário), `Etiqueta de status` e `Linha de alerta` (Status: Vale, Rever, Vencida), `Citação de fonte`, `Campo de texto`, `Cabeçalho de tabela/Célula`.
- Variáveis: coleção `Cor` (12 variáveis, modos Claro e Escuro) e coleção `Espaço` (8). Nome no código: `var(--cor-fundo)`, `var(--cor-status-vale-texto)`, `var(--espaco-16)`.
- Estilos de texto: os 8 da seção 5 (`Título/Página`, `Texto/Padrão`, `Mono/Rótulo`...).
- A página `Telas` ainda não foi criada: nasce com a primeira tela.

## 9. Fora de escopo agora

- Telas do produto (conversa, memória, tokens MCP, central): vêm depois dos fundamentos.
- Aplicar no código: `frontend/src/index.css` e `components/brand/SpinalLogo.tsx`, na `feat/frontend-spinal`, combinando com quem fez o frontend.
- Ilustrações e ícones próprios (segue o `lucide-react` já instalado).

## 10. Em aberto

1. O modo escuro entra na primeira versão ou só o claro? (No Figma os dois já existem.)
2. Estados dos componentes (foco, passar o mouse, desabilitado, erro do campo): entram junto com as telas.
