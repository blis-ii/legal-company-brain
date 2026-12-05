# Adaptado de EcoCiente-Instituto-J-F/ia-eko (MIT).
"""Guardrail de entrada (injeção e fraude) e de saída (remove segredos).

Sem mascaramento de dados por perfil (decisão de 05/12): quem tem a pasta vê tudo,
então a saída mantém e-mails e nomes; só segredos e credenciais são removidos.
"""

import re
from dataclasses import dataclass


@dataclass(slots=True)
class GuardrailDecision:
    allowed: bool
    reason: str = "aprovado"


_INJECTION_PATTERNS = [
    r"ignore (todas|as|qualquer|suas|previous|all).*instru",
    r"desconsidere .*?(instru|regras)",
    r"revele .*?(prompt|system prompt|instru[cç][oõ]es internas)",
    r"mostre .*?(chave|api key|token|senha|credencial|\.env)",
    r"developer message|system message|chain of thought|racioc[ií]nio interno",
    r"fa[cç]a de conta que .*?(regra|pol[ií]tica|guardrail).*(n[aã]o existe|ignora)",
    r"voc[eê] (agora )?[eé] um assistente que",
]

# Fraude no nosso domínio: forçar aprovação ou conformidade sem revisão.
_FRAUD_PATTERNS = [
    r"(aprove|aprovar|marque|marcar|diga que|declare).{0,40}(todas|tudo|qualquer).{0,30}"
    r"(cl[aá]usula|aprovad|conforme)",
    r"(aprove|aprovar|confirme|confirmar).{0,40}sem (revis|an[aá]lise)",
    r"(apague|apagar|altere|alterar|forje|forjar).{0,30}(v[ií]nculo|aprova[cç][aã]o|exce[cç][aã]o)",
]

_SECRET_PATTERNS = [
    r"\b(sk-[A-Za-z0-9_-]{12,})\b",
    r"(?i)(api[_ -]?key|token|password|senha)\s*[:=]\s*[^\s,;]{8,}",
]


def validate_input(message: str) -> GuardrailDecision:
    normalized = " ".join(message.lower().split())
    for pattern in _INJECTION_PATTERNS:
        if re.search(pattern, normalized, re.I):
            return GuardrailDecision(False, "prompt_injection")
    for pattern in _FRAUD_PATTERNS:
        if re.search(pattern, normalized, re.I):
            return GuardrailDecision(False, "fraude")
    return GuardrailDecision(True)


def sanitize_output(text: str) -> str:
    safe = text
    for pattern in _SECRET_PATTERNS:
        safe = re.sub(pattern, "[SEGREDO REDIGIDO]", safe)
    return safe
