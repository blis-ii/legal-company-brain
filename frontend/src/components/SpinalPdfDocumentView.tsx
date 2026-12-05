import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Ban,
  Copy,
  Check,
  CheckCheck,
  FileSearch,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CalendarClock,
  FileText,
  History,
  PencilLine,
  Send,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type { RoleId } from '../engine/governanceEngine';
import {
  SpinalContract,
  SpinalClient,
  SpinalContractItem,
  SpinalDocumentPage,
  formatarBrlAnual,
  localizarTrechoNoDocumento,
} from '../engine/spinalSearchEngine';

interface SpinalPdfDocumentViewProps {
  contrato: SpinalContract;
  cliente: SpinalClient;
  initialTrecho?: string | null;
  onClose: () => void;
  onNavigateToReadingReview?: () => void;
  actorName: string;
  role: RoleId;
  onRecordDecision?: (summary: string, severity: 'INFO' | 'SUCCESS' | 'WARNING') => void;
}

type DecisionStatus = 'pendente' | 'aceita' | 'ajustada' | 'enviada' | 'aplicada' | 'recusada';

interface DecisionEvent {
  at: string;
  who: string;
  what: string;
}

interface ItemDecision {
  status: DecisionStatus;
  texto: string;
  motivo?: string;
  historico: DecisionEvent[];
}

const STATUS_META: Record<DecisionStatus, { label: string; cls: string }> = {
  pendente: { label: 'Aguardando decisão', cls: 'bg-[#F1F5F9] text-[#475569]' },
  aceita: { label: 'Sugestão aceita', cls: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  ajustada: { label: 'Redação ajustada', cls: 'bg-[#EEF2FF] text-[#4338CA]' },
  enviada: { label: 'Aguardando aplicação', cls: 'bg-[#FFFBEB] text-[#B45309]' },
  aplicada: { label: 'Aplicada ao contrato', cls: 'bg-[#ECFDF5] text-[#047857]' },
  recusada: { label: 'Sugestão recusada', cls: 'bg-[#FFF1F2] text-[#BE123C]' },
};

const MOTIVOS_RECUSA = [
  'Cliente não aceita a alteração',
  'Coberta por exceção aprovada',
  'Risco aceito pelo escritório',
  'Não se aplica a este contrato',
];

const itemKey = (item: SpinalContractItem, idx: number) => `${item.clausula}_${idx}`;
const clauseNumber = (clausula: string) => clausula.replace(/\s*\(.*\)\s*$/, '');
const nowLabel = () =>
  new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const btnPrimary =
  'h-8 px-3.5 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const btnSecondary =
  'h-8 px-3.5 rounded-full border border-[#E2E8F0] bg-white hover:border-[#94A3B8] text-[#0A192F] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer';
const btnGhost =
  'h-8 px-3 rounded-full text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0A192F] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer';
const btnDanger =
  'h-8 px-3 rounded-full text-[#BE123C] hover:bg-[#FFF1F2] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer';

/**
 * Renderiza uma página de contrato jurídico em <canvas> com resolução devicePixelRatio (até 900px),
 * grifando as cláusulas com pendência e destacando o trecho ativo localizado por "Ver no documento".
 */
const PdfPageCanvas: React.FC<{
  page: SpinalDocumentPage;
  contractId: string;
  activeClauseNumber?: string;
  activeTrecho?: string | null;
  canvasRef?: (el: HTMLCanvasElement | null) => void;
  appliedClauses?: Set<string>;
}> = ({ page, contractId, activeClauseNumber, activeTrecho, canvasRef, appliedClauses }) => {
  const internalRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = internalRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const logicalWidth = 860;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const wrapText = (text: string, maxWidth: number): string[] => {
      const words = text.split(' ');
      const lines: string[] = [];
      let current = '';
      for (const word of words) {
        const testLine = current ? `${current} ${word}` : word;
        if (ctx.measureText(testLine).width > maxWidth && current) {
          lines.push(current);
          current = word;
        } else {
          current = testLine;
        }
      }
      if (current) lines.push(current);
      return lines;
    };

    ctx.font = '13px Georgia, serif';
    const contentEnd = page.clausulas.reduce(
      (y, c) => y + 26 + wrapText(c.texto, logicalWidth - 110).length * 21 + 24,
      142
    );
    const logicalHeight = Math.max(640, contentEnd + 50);

    canvas.width = logicalWidth * dpr;
    canvas.height = logicalHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fundo da folha de papel jurídico
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    // Moldura sutil da folha
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(16, 16, logicalWidth - 32, logicalHeight - 32);

    // Cabeçalho timbrado Lins & Moraes
    ctx.fillStyle = '#0A192F';
    ctx.fillRect(16, 16, logicalWidth - 32, 54);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px Inter, system-ui, sans-serif';
    ctx.fillText('LINS & MORAES ADVOGADOS · MESA DE REVISÃO SPINAL', 36, 40);

    ctx.fillStyle = '#93C5FD';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText(
      `ARQUIVO: contratos/${contractId}.pdf   |   PÁGINA ${page.numeroPagina}`,
      36,
      58
    );

    // Título da página do instrumento
    ctx.fillStyle = '#0A192F';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(page.cabecalho, 36, 102);

    ctx.strokeStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(36, 114);
    ctx.lineTo(logicalWidth - 36, 114);
    ctx.stroke();

    let cursorY = 142;

    for (const clausula of page.clausulas) {
      const isFocused = activeClauseNumber === clausula.numero;
      const isApplied = appliedClauses?.has(clausula.numero) ?? false;
      const tipo = isApplied ? 'coberta' : clausula.destaqueTipo;

      // Calcula linhas do texto da cláusula
      ctx.font = '13px Georgia, serif';
      const lines = wrapText(clausula.texto, logicalWidth - 110);
      const boxHeight = 36 + lines.length * 21 + 16;

      // Se a cláusula tem anotação ou está focada por "Ver no documento", desenha o fundo grifado no PDF
      if (tipo || isFocused || isApplied) {
        if (tipo === 'invalida' || tipo === 'ausente') {
          ctx.fillStyle = isFocused ? '#FFE4E6' : '#FFF1F2';
          ctx.strokeStyle = isFocused ? '#E11D48' : '#FDA4AF';
        } else if (tipo === 'atencao') {
          ctx.fillStyle = isFocused ? '#FEF3C7' : '#FFFBEB';
          ctx.strokeStyle = isFocused ? '#D97706' : '#FCD34D';
        } else {
          ctx.fillStyle = isFocused ? '#D1FAE5' : '#ECFDF5';
          ctx.strokeStyle = isFocused ? '#059669' : '#6EE7B7';
        }

        ctx.lineWidth = isFocused ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.roundRect(32, cursorY - 18, logicalWidth - 64, boxHeight, 10);
        ctx.fill();
        ctx.stroke();

        // Selo de anotação na margem direita do PDF
        const badgeLabel = isFocused
          ? '★ TRECHO LOCALIZADO NO DOCUMENTO'
          : isApplied
          ? 'REDAÇÃO APLICADA'
          : tipo === 'invalida'
          ? 'CLÁUSULA NÃO VÁLIDA'
          : tipo === 'ausente'
          ? 'LACUNA / AUSENTE'
          : tipo === 'atencao'
          ? 'PONTO DE ATENÇÃO'
          : 'COBERTA POR EXCEÇÃO';

        ctx.fillStyle =
          tipo === 'invalida' || tipo === 'ausente'
            ? '#E11D48'
            : tipo === 'atencao'
            ? '#D97706'
            : '#059669';

        const tagWidth = ctx.measureText(badgeLabel).width + 20;
        ctx.beginPath();
        ctx.roundRect(logicalWidth - 46 - tagWidth, cursorY - 10, tagWidth, 20, 10);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px Inter, system-ui, sans-serif';
        ctx.fillText(badgeLabel, logicalWidth - 36 - tagWidth, cursorY + 4);
      }

      // Título da Cláusula
      ctx.fillStyle = '#0A192F';
      ctx.font = 'bold 13px Inter, system-ui, sans-serif';
      ctx.fillText(`Cláusula ${clausula.numero} — ${clausula.titulo}`, 46, cursorY + 4);

      cursorY += 26;

      // Corpo do texto da Cláusula com grifo amarelo/coral sobre o trecho exato
      ctx.font = '13px Georgia, serif';
      for (const line of lines) {
        const shouldHighlightLine =
          isFocused &&
          activeTrecho &&
          line
            .toLowerCase()
            .includes(activeTrecho.toLowerCase().slice(0, Math.min(18, activeTrecho.length)));

        if (shouldHighlightLine) {
          const lineW = ctx.measureText(line).width;
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(44, cursorY - 13, lineW + 6, 18);
        }

        ctx.fillStyle = '#1E293B';
        ctx.fillText(line, 46, cursorY);
        cursorY += 21;
      }

      cursorY += 24;
    }

    // Rodapé do PDF
    ctx.fillStyle = '#64748B';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText(
      `Documento simulado em Canvas (pdf.js compatível) · Lins & Moraes Advogados · Hackathon BLIS II`,
      36,
      logicalHeight - 28
    );
  }, [page, contractId, activeClauseNumber, activeTrecho, appliedClauses]);

  return (
    <canvas
      ref={(el) => {
        internalRef.current = el;
        if (canvasRef) canvasRef(el);
      }}
      data-testid={`pdf-canvas-page-${page.numeroPagina}`}
      className="w-full max-w-[900px] h-auto rounded-2xl border border-[#E2E8F0] bg-white"
    />
  );
};

export const SpinalPdfDocumentView: React.FC<SpinalPdfDocumentViewProps> = ({
  contrato,
  cliente,
  initialTrecho,
  onClose,
  onNavigateToReadingReview,
  actorName,
  role,
  onRecordDecision,
}) => {
  const [activeTrecho, setActiveTrecho] = useState<string | null>(
    initialTrecho || contrato.itens[0]?.trecho || null
  );
  const [copiedClause, setCopiedClause] = useState<string | null>(null);
  const [locatorFeedback, setLocatorFeedback] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [refusingKey, setRefusingKey] = useState<string | null>(null);
  const [refuseReason, setRefuseReason] = useState(MOTIVOS_RECUSA[0]);
  const [refuseNote, setRefuseNote] = useState('');
  const [compareKeys, setCompareKeys] = useState<Record<string, boolean>>({});
  const [historyKeys, setHistoryKeys] = useState<Record<string, boolean>>({});

  const storageKey = `spinal.decisions.${contrato.id}`;
  const [decisions, setDecisions] = useState<Record<string, ItemDecision>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(decisions));
  }, [decisions, storageKey]);

  const canDecide = role !== 'COMERCIAL';
  const canApply = role === 'SOCIO_APROVADOR' || role === 'ADVOGADO_SENIOR';

  const pageCanvasRefs = useRef<Record<number, HTMLCanvasElement | null>>({});

  const localizacao = activeTrecho
    ? localizarTrechoNoDocumento(contrato.paginas, activeTrecho)
    : { encontrado: false, numeroPagina: 1, chaveNormalizada28: '' };

  const getDecision = (item: SpinalContractItem, idx: number): ItemDecision =>
    decisions[itemKey(item, idx)] ?? { status: 'pendente', texto: item.alterar, historico: [] };

  const { paginasRevisadas, aplicadas } = useMemo(() => {
    const aplicadas = new Set<string>();
    const paginas = contrato.paginas.map((p) => ({ ...p, clausulas: p.clausulas.map((c) => ({ ...c })) }));
    contrato.itens.forEach((item, idx) => {
      const d = decisions[itemKey(item, idx)];
      if (d?.status !== 'aplicada') return;
      const num = clauseNumber(item.clausula);
      aplicadas.add(num);
      const alvo = paginas.flatMap((p) => p.clausulas).find((c) => c.numero === num);
      if (alvo) alvo.texto = d.texto;
      else paginas[paginas.length - 1].clausulas.push({ numero: num, titulo: `${item.tema} (incluída)`, texto: d.texto });
    });
    return { paginasRevisadas: paginas, aplicadas };
  }, [contrato, decisions]);

  const record = (item: SpinalContractItem, what: string, severity: 'INFO' | 'SUCCESS' | 'WARNING') =>
    onRecordDecision?.(`${contrato.id} · Cláusula ${item.clausula} (${item.tema}): ${what}`, severity);

  const update = (
    item: SpinalContractItem,
    idx: number,
    patch: Partial<ItemDecision>,
    what: string,
    severity: 'INFO' | 'SUCCESS' | 'WARNING' = 'INFO'
  ) => {
    const k = itemKey(item, idx);
    setDecisions((prev) => {
      const cur = prev[k] ?? { status: 'pendente' as DecisionStatus, texto: item.alterar, historico: [] };
      return {
        ...prev,
        [k]: { ...cur, ...patch, historico: [{ at: nowLabel(), who: actorName, what }, ...cur.historico] },
      };
    });
    record(item, what, severity);
  };

  const handleVerNoDocumento = (item: SpinalContractItem) => {
    setActiveTrecho(item.trecho);
    const loc = localizarTrechoNoDocumento(contrato.paginas, item.trecho);
    if (loc.encontrado) {
      setLocatorFeedback(`Página ${loc.numeroPagina}, cláusula ${loc.clausulaNumero}`);
      const targetCanvas = pageCanvasRefs.current[loc.numeroPagina];
      if (targetCanvas && typeof targetCanvas.scrollIntoView === 'function') {
        targetCanvas.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      setLocatorFeedback(`Cláusula ${item.clausula} marcada na página 1`);
    }
  };

  const handleCopiar = async (key: string, texto: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texto);
      } else {
        const temp = document.createElement('textarea');
        temp.value = texto;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
    } finally {
      setCopiedClause(key);
      setTimeout(() => setCopiedClause(null), 2500);
    }
  };

  const startAdjust = (k: string, texto: string) => {
    setRefusingKey(null);
    setEditingKey(k);
    setDraft(texto);
  };

  const saveAdjust = (item: SpinalContractItem, idx: number) => {
    const texto = draft.trim();
    if (!texto) return;
    update(item, idx, { status: 'ajustada', texto }, 'Ajustou a redação sugerida');
    setEditingKey(null);
  };

  const startRefuse = (k: string) => {
    setEditingKey(null);
    setRefusingKey(k);
    setRefuseReason(MOTIVOS_RECUSA[0]);
    setRefuseNote('');
  };

  const confirmRefuse = (item: SpinalContractItem, idx: number) => {
    const motivo = refuseNote.trim() ? `${refuseReason} — ${refuseNote.trim()}` : refuseReason;
    update(item, idx, { status: 'recusada', motivo }, `Recusou a sugestão (${motivo})`, 'WARNING');
    setRefusingKey(null);
  };

  const apply = (item: SpinalContractItem, idx: number, fromQueue: boolean) => {
    update(
      item,
      idx,
      { status: 'aplicada' },
      fromQueue ? 'Aprovou e aplicou a redação ao contrato' : 'Aplicou a redação ao contrato',
      'SUCCESS'
    );
    handleVerNoDocumento(item);
  };

  const counts = contrato.itens.reduce(
    (acc, item, idx) => {
      const st = getDecision(item, idx).status;
      acc[st] += 1;
      return acc;
    },
    { pendente: 0, aceita: 0, ajustada: 0, enviada: 0, aplicada: 0, recusada: 0 } as Record<DecisionStatus, number>
  );
  const total = contrato.itens.length;
  const decididos = total - counts.pendente;
  const prontosParaAplicar = counts.aceita + counts.ajustada + counts.enviada;

  const bulk = (from: DecisionStatus[], to: DecisionStatus, what: string, severity: 'INFO' | 'SUCCESS') => {
    const at = nowLabel();
    let n = 0;
    setDecisions((prev) => {
      const next = { ...prev };
      contrato.itens.forEach((item, idx) => {
        const k = itemKey(item, idx);
        const cur = prev[k] ?? { status: 'pendente' as DecisionStatus, texto: item.alterar, historico: [] };
        if (!from.includes(cur.status)) return;
        n += 1;
        next[k] = { ...cur, status: to, historico: [{ at, who: actorName, what }, ...cur.historico] };
      });
      return next;
    });
    const affected = contrato.itens.filter((item, idx) => from.includes(getDecision(item, idx).status)).length;
    if (affected > 0) onRecordDecision?.(`${contrato.id}: ${what} em ${affected} cláusula(s)`, severity);
    return n;
  };

  const getTipoConfig = (tipo: SpinalContractItem['tipo']) => {
    switch (tipo) {
      case 'invalida':
        return { label: 'Não válida', cls: 'bg-[#FFF1F2] text-[#BE123C]', icon: <AlertCircle className="w-3.5 h-3.5" /> };
      case 'ausente':
        return { label: 'Ausente', cls: 'bg-[#FFF1F2] text-[#BE123C]', icon: <AlertCircle className="w-3.5 h-3.5" /> };
      case 'atencao':
        return { label: 'Atenção', cls: 'bg-[#FFFBEB] text-[#B45309]', icon: <AlertTriangle className="w-3.5 h-3.5" /> };
      case 'coberta':
        return { label: 'Válida por exceção', cls: 'bg-[#ECFDF5] text-[#047857]', icon: <CheckCircle2 className="w-3.5 h-3.5" /> };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <button type="button" onClick={onClose} className={btnGhost + ' -ml-3'}>
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para Pendências do dia</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-editorial font-semibold text-[#0A192F]">
              {cliente.nome} · {contrato.fornecedor}
            </h1>
            <span className="text-xs text-[#64748B]">
              #{contrato.id} · {contrato.categoria} · {formatarBrlAnual(contrato.valor_anual)}
            </span>
          </div>
        </div>
        <span
          className={`h-8 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
            contrato.dias_para_vencer <= 10 ? 'bg-[#FFF1F2] text-[#BE123C]' : 'bg-[#FFFBEB] text-[#B45309]'
          }`}
        >
          <CalendarClock className="w-3.5 h-3.5" />
          <span>{contrato.prazo_revisao}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 min-[1100px]:grid-cols-12 gap-6 items-start">
        <div className="min-[1100px]:col-span-6 space-y-4">
          <section aria-label="Resumo das decisões" className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-editorial font-semibold text-[#0A192F]">Pontos do contrato</h2>
                <p className="text-xs text-[#64748B]">
                  {decididos} de {total} decididos · {counts.aplicada} aplicados ao contrato
                </p>
              </div>
              {canDecide && (
                <div className="flex flex-wrap items-center gap-2">
                  {counts.pendente > 0 && (
                    <button
                      type="button"
                      onClick={() => bulk(['pendente'], 'aceita', 'Aceitou as sugestões pendentes', 'INFO')}
                      className={btnSecondary}
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Aceitar pendentes ({counts.pendente})</span>
                    </button>
                  )}
                  {prontosParaAplicar > 0 &&
                    (canApply ? (
                      <button
                        type="button"
                        onClick={() =>
                          bulk(['aceita', 'ajustada', 'enviada'], 'aplicada', 'Aplicou as redações ao contrato', 'SUCCESS')
                        }
                        className={btnPrimary}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Aplicar ao contrato ({prontosParaAplicar})</span>
                      </button>
                    ) : (
                      counts.aceita + counts.ajustada > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            bulk(['aceita', 'ajustada'], 'enviada', 'Enviou para aplicação pela advogada responsável', 'INFO')
                          }
                          className={btnPrimary}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Enviar para aplicação ({counts.aceita + counts.ajustada})</span>
                        </button>
                      )
                    ))}
                </div>
              )}
            </div>
            <div className="flex h-1.5 rounded-full overflow-hidden bg-[#F1F5F9]" aria-hidden="true">
              <span className="bg-[#10B981]" style={{ width: `${(counts.aplicada / total) * 100}%` }} />
              <span className="bg-[#60A5FA]" style={{ width: `${(prontosParaAplicar / total) * 100}%` }} />
              <span className="bg-[#FDA4AF]" style={{ width: `${(counts.recusada / total) * 100}%` }} />
            </div>
            {!canDecide && (
              <p className="text-xs text-[#64748B]">
                O perfil Comercial acompanha as sugestões, mas não decide nem altera o contrato.
              </p>
            )}
            {canDecide && !canApply && (
              <p className="text-xs text-[#64748B]">
                Você pode aceitar, ajustar ou recusar. A aplicação ao contrato fica com a advogada sênior ou o sócio.
              </p>
            )}
          </section>

          {contrato.itens.map((item, idx) => {
            const k = itemKey(item, idx);
            const d = getDecision(item, idx);
            const tipo = getTipoConfig(item.tipo);
            const meta = STATUS_META[d.status];
            const needsReadingCheck = item.leitura < 0.8;
            const isSelected = activeTrecho === item.trecho;
            const isEditing = editingKey === k;
            const isRefusing = refusingKey === k;
            const showCompare = compareKeys[k];
            const showHistory = historyKeys[k];

            return (
              <article
                key={k}
                aria-label={`Cláusula ${item.clausula}: ${item.tema}`}
                className={`bg-white rounded-2xl border p-5 space-y-4 transition-shadow ${
                  isSelected ? 'border-[#1E3A8A] shadow-[0_0_0_3px_rgba(30,58,138,0.08)]' : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className={`h-6 px-2.5 rounded-full font-medium inline-flex items-center gap-1 ${tipo.cls}`}>
                      {tipo.icon}
                      {tipo.label}
                    </span>
                    <span className="h-6 px-2.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] inline-flex items-center">
                      Cláusula {item.clausula} · Tese {item.posicao}
                    </span>
                  </div>
                  {needsReadingCheck ? (
                    <button
                      type="button"
                      onClick={onNavigateToReadingReview}
                      className="h-6 px-2.5 rounded-full bg-[#EEF2FF] text-[#4338CA] text-[11px] font-medium hover:bg-[#E0E7FF] cursor-pointer"
                      title="Leitura com confiança abaixo de 80%"
                    >
                      Confirmar leitura ({Math.round(item.leitura * 100)}%)
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#64748B] tabular-nums">
                      Leitura {Math.round(item.leitura * 100)}% segura
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="text-[15px] font-semibold text-[#0A192F]">{item.tema}</h3>
                  <p className="text-[13px] text-[#334155] leading-relaxed">{item.problema}</p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#64748B]">
                      {d.status === 'ajustada' || (d.texto !== item.alterar && d.status !== 'pendente')
                        ? 'Redação ajustada'
                        : 'Redação sugerida'}
                    </span>
                    <span className={`h-6 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center ${meta.cls}`}>
                      {meta.label}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2">
                      <label htmlFor={`draft-${k}`} className="sr-only">
                        Ajustar redação da cláusula {item.clausula}
                      </label>
                      <textarea
                        id={`draft-${k}`}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        rows={5}
                        autoFocus
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white p-3 text-[13px] leading-relaxed text-[#0F172A] focus:outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveAdjust(item, idx)}
                          disabled={!draft.trim()}
                          className={btnPrimary}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Salvar ajuste</span>
                        </button>
                        <button type="button" onClick={() => setEditingKey(null)} className={btnGhost}>
                          Cancelar
                        </button>
                        {draft !== item.alterar && (
                          <button type="button" onClick={() => setDraft(item.alterar)} className={btnGhost}>
                            <Undo2 className="w-3.5 h-3.5" />
                            <span>Voltar à sugestão original</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p
                      className={`text-[13px] leading-relaxed ${
                        d.status === 'recusada' ? 'text-[#94A3B8] line-through' : 'text-[#0F172A]'
                      }`}
                    >
                      {d.texto}
                    </p>
                  )}

                  {showCompare && !isEditing && (
                    <div className="grid gap-2 sm:grid-cols-2 text-[12px] leading-relaxed">
                      <div className="rounded-lg bg-white border border-[#FECDD3] p-3">
                        <div className="text-[11px] font-medium text-[#BE123C] mb-1">Texto atual</div>
                        <p className="text-[#475569]">{item.trecho}</p>
                      </div>
                      <div className="rounded-lg bg-white border border-[#A7F3D0] p-3">
                        <div className="text-[11px] font-medium text-[#047857] mb-1">Nova redação</div>
                        <p className="text-[#0F172A]">{d.texto}</p>
                      </div>
                    </div>
                  )}

                  {d.status === 'recusada' && d.motivo && (
                    <p className="text-xs text-[#BE123C]">Motivo: {d.motivo}</p>
                  )}
                </div>

                {isRefusing && (
                  <fieldset className="rounded-xl border border-[#FECDD3] p-4 space-y-3">
                    <legend className="px-1 text-xs font-medium text-[#BE123C]">Por que recusar?</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {MOTIVOS_RECUSA.map((m) => (
                        <label key={m} className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                          <input
                            type="radio"
                            name={`motivo-${k}`}
                            checked={refuseReason === m}
                            onChange={() => setRefuseReason(m)}
                            className="accent-[#BE123C]"
                          />
                          {m}
                        </label>
                      ))}
                    </div>
                    <label htmlFor={`nota-${k}`} className="sr-only">
                      Observação
                    </label>
                    <input
                      id={`nota-${k}`}
                      value={refuseNote}
                      onChange={(e) => setRefuseNote(e.target.value)}
                      placeholder="Observação (opcional)"
                      className="w-full h-9 rounded-lg border border-[#E2E8F0] px-3 text-xs focus:outline-none focus:border-[#BE123C] focus:ring-2 focus:ring-[#BE123C]/15"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => confirmRefuse(item, idx)}
                        className="h-8 px-3.5 rounded-full bg-[#BE123C] hover:bg-[#9F1239] text-white text-xs font-medium cursor-pointer"
                      >
                        Confirmar recusa
                      </button>
                      <button type="button" onClick={() => setRefusingKey(null)} className={btnGhost}>
                        Cancelar
                      </button>
                    </div>
                  </fieldset>
                )}

                {(item.chance || item.prazo_nota) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
                    {item.prazo_nota && (
                      <span className="inline-flex items-center gap-1 text-[#B45309]">
                        <CalendarClock className="w-3.5 h-3.5" />
                        {item.prazo_nota}
                      </span>
                    )}
                    {item.chance && (
                      <span className="inline-flex items-center gap-1" title={`Base: ${item.chance.n_grupo} decisões semelhantes`}>
                        <Sparkles className="w-3.5 h-3.5 text-[#1E3A8A]" />
                        Chance de exceção {Math.round(item.chance.media * 100)}% (
                        {Math.round(item.chance.lo * 100)}–{Math.round(item.chance.hi * 100)}%)
                      </span>
                    )}
                  </div>
                )}

                {!isEditing && !isRefusing && (
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F1F5F9]">
                    {canDecide && d.status === 'pendente' && (
                      <>
                        <button
                          type="button"
                          onClick={() => update(item, idx, { status: 'aceita', texto: item.alterar }, 'Aceitou a sugestão')}
                          className={btnPrimary}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Aceitar</span>
                        </button>
                        <button type="button" onClick={() => startAdjust(k, d.texto)} className={btnSecondary}>
                          <PencilLine className="w-3.5 h-3.5" />
                          <span>Ajustar redação</span>
                        </button>
                        <button type="button" onClick={() => startRefuse(k)} className={btnDanger}>
                          <Ban className="w-3.5 h-3.5" />
                          <span>Recusar</span>
                        </button>
                      </>
                    )}

                    {canDecide && (d.status === 'aceita' || d.status === 'ajustada') && (
                      <>
                        {canApply ? (
                          <button type="button" onClick={() => apply(item, idx, false)} className={btnPrimary}>
                            <FileText className="w-3.5 h-3.5" />
                            <span>Aplicar ao contrato</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              update(item, idx, { status: 'enviada' }, 'Enviou para aplicação pela advogada responsável')
                            }
                            className={btnPrimary}
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Enviar para aplicação</span>
                          </button>
                        )}
                        <button type="button" onClick={() => startAdjust(k, d.texto)} className={btnSecondary}>
                          <PencilLine className="w-3.5 h-3.5" />
                          <span>Ajustar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => update(item, idx, { status: 'pendente', texto: item.alterar }, 'Desfez a decisão')}
                          className={btnGhost}
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Desfazer</span>
                        </button>
                      </>
                    )}

                    {d.status === 'enviada' &&
                      (canApply ? (
                        <>
                          <button type="button" onClick={() => apply(item, idx, true)} className={btnPrimary}>
                            <FileText className="w-3.5 h-3.5" />
                            <span>Aprovar e aplicar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => update(item, idx, { status: 'pendente' }, 'Devolveu para nova revisão', 'WARNING')}
                            className={btnSecondary}
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                            <span>Devolver</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-[#B45309]">Aguardando a advogada sênior ou o sócio aplicar.</span>
                      ))}

                    {d.status === 'aplicada' && canApply && (
                      <button
                        type="button"
                        onClick={() => update(item, idx, { status: 'aceita' }, 'Desfez a aplicação no contrato', 'WARNING')}
                        className={btnGhost}
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Desfazer aplicação</span>
                      </button>
                    )}

                    {d.status === 'recusada' && canDecide && (
                      <button
                        type="button"
                        onClick={() =>
                          update(item, idx, { status: 'pendente', motivo: undefined, texto: item.alterar }, 'Reabriu a sugestão')
                        }
                        className={btnGhost}
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Reabrir</span>
                      </button>
                    )}

                    <span className="flex-1" />
                    <button type="button" onClick={() => handleVerNoDocumento(item)} className={btnGhost}>
                      <FileSearch className="w-3.5 h-3.5" />
                      <span>Ver no documento</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareKeys((prev) => ({ ...prev, [k]: !prev[k] }))}
                      aria-pressed={!!showCompare}
                      className={btnGhost}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{showCompare ? 'Ocultar comparação' : 'Comparar'}</span>
                    </button>
                    <button type="button" onClick={() => handleCopiar(k, d.texto)} className={btnGhost}>
                      {copiedClause === k ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#047857]" />
                          <span className="text-[#047857]">Copiada</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {d.historico.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setHistoryKeys((prev) => ({ ...prev, [k]: !prev[k] }))}
                      aria-expanded={!!showHistory}
                      className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B] hover:text-[#0A192F] cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      Histórico ({d.historico.length})
                    </button>
                    {showHistory && (
                      <ol className="mt-2 space-y-1.5 border-l border-[#E2E8F0] pl-3">
                        {d.historico.map((ev, i) => (
                          <li key={i} className="text-[11px] text-[#475569]">
                            <span className="tabular-nums text-[#94A3B8]">{ev.at}</span> · {ev.who} · {ev.what}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <div className="min-[1100px]:col-span-6 space-y-4 min-[1100px]:sticky min-[1100px]:top-24">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="flex items-center gap-2 font-medium text-[#0A192F]">
              <FileText className="w-4 h-4 text-[#1E3A8A]" />
              {contrato.pdf}
              <span className="text-[#64748B] font-normal">
                · {contrato.paginas.length} {contrato.paginas.length === 1 ? 'página' : 'páginas'}
              </span>
            </span>
            <span className={locatorFeedback ? 'text-[#047857]' : 'text-[#64748B]'}>
              {locatorFeedback ?? `Trecho destacado na página ${localizacao.numeroPagina}`}
            </span>
          </div>

          <div className="space-y-6 min-[1100px]:max-h-[calc(100vh-9rem)] min-[1100px]:overflow-y-auto">
            {paginasRevisadas.map((pag) => (
              <PdfPageCanvas
                key={pag.numeroPagina}
                page={pag}
                contractId={contrato.id}
                activeClauseNumber={localizacao.clausulaNumero}
                activeTrecho={activeTrecho}
                appliedClauses={aplicadas}
                canvasRef={(el) => {
                  pageCanvasRefs.current[pag.numeroPagina] = el;
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
