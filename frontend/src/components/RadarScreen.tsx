import React, { useState, useEffect } from 'react';
import {
  Search,
  FileText,
  Users,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CalendarClock,
  BookOpen,
  ArrowRight,
  Copy,
  Check,
  FileSearch,
  Sparkles,
} from 'lucide-react';
import {
  GovernanceState,
  ClauseKey,
  AlertCategory,
  CentralEventAction,
  PartnerDecisionType,
  OperationMode,
  PERSONA_PROFILES,
} from '../engine/governanceEngine';
import {
  SPINAL_DATA,
  SpinalContractItem,
  buscar,
  resumoLocal,
  gerarRespostaSintese,
  formatarBrlAnual,
} from '../engine/spinalSearchEngine';
import { SpinalPdfDocumentView } from './SpinalPdfDocumentView';

export type RadarDrilldownTab =
  | 'TOTAL_CONTRATOS'
  | 'PRAZOS'
  | 'ALERTAS_REVISAO'
  | 'RASCUNHOS_SOCIO';

type PainelAtivo = 'CONTRATOS' | 'CLIENTES' | 'ALERTAS' | null;

interface RadarScreenProps {
  state?: GovernanceState;
  selectedClientFilter?: string | 'ALL';
  expandedContractId?: string | null;
  initialDrilldown?: RadarDrilldownTab;
  onSelectClientFilter?: (client: string | 'ALL') => void;
  onToggleExpandContract?: (contractId: string) => void;
  onNavigateToMatrix?: () => void;
  onNavigateToReadingQueue?: (cellId?: string) => void;
  onOpenContractExcerpt?: (contractId: string, clauseKey: ClauseKey) => void;
  onOpenInvestigativeAgent?: (contractId: string, presetQuestion?: string) => void;
  onNavigateToPlaybook?: () => void;
  onNavigateToException?: () => void;
  onRequestCommercialException?: (contractTitle: string) => void;
  onChangeOperationMode?: (mode: OperationMode) => void;
  onRegisterCentralEvent?: (
    alertId: string,
    category: AlertCategory,
    playbookId: string,
    action: CentralEventAction
  ) => void;
  onDecideExceptionDraft?: (
    rascunhoId: string,
    decision: PartnerDecisionType,
    validUntilDate?: string
  ) => void;
  onRecordSuggestionDecision?: (summary: string, severity: 'INFO' | 'SUCCESS' | 'WARNING') => void;
}

const SUGESTOES_ATALHO = [
  'Alfa Alimentos: o que não está válido?',
  'Juros de mora e Lei 14.905 nos contratos',
  'Cláusulas ausentes ou pendentes de LGPD',
  'Beta Logística: foro e problemas',
];

/**
 * Gera classes de tag pill para qualquer cliente (suporta ALFA, BETA, GAMA, DELTA e futuros clientes sem perder cor).
 */
function getClientTagStyle(clientId: string): string {
  switch (clientId) {
    case 'ALFA':
      return 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]';
    case 'BETA':
      return 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]';
    case 'GAMA':
      return 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]';
    case 'DELTA':
      return 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]';
    default:
      return 'bg-[#F1F5F9] text-[#0A192F] border-[#CBD5E1]';
  }
}

export const RadarScreen: React.FC<RadarScreenProps> = ({
  state,
  onNavigateToPlaybook,
  onNavigateToReadingQueue,
  onRecordSuggestionDecision,
}) => {
  const activeRole = state?.activeRole ?? 'SOCIO_APROVADOR';
  // Pergunta no Hero e query ativa no Chat
  const [inputText, setInputText] = useState<string>('Alfa Alimentos: o que não está válido?');
  const [submittedQuery, setSubmittedQuery] = useState<string>(
    'Alfa Alimentos: o que não está válido?'
  );
  const [streamedAnswer, setStreamedAnswer] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Painel controlado pelos 3 KPIs (Contratos em revisão | Clientes | Alertas de revisão)
  const [painelAtivo, setPainelAtivo] = useState<PainelAtivo>('CONTRATOS');
  const [filtroClienteAlertas, setFiltroClienteAlertas] = useState<string>('TODOS');

  // Rota controlada por hash (#c-<ID> abre o documento PDF anotado)
  const [hashContractId, setHashContractId] = useState<string | null>(() => {
    const h = window.location.hash;
    const match = h.match(/^#c-([A-Z]\d+)$/);
    return match ? match[1] : null;
  });
  const [focusedTrecho, setFocusedTrecho] = useState<string | null>(null);

  useEffect(() => {
    const handleHashChange = () => {
      const h = window.location.hash;
      const match = h.match(/^#c-([A-Z]\d+)$/);
      setHashContractId(match ? match[1] : null);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const abrirDocumentoContrato = (contractId: string, trecho?: string) => {
    if (!/^[A-Z]\d+$/.test(contractId)) return;
    setFocusedTrecho(trecho || null);
    window.location.hash = `c-${contractId}`;
    setHashContractId(contractId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fecharDocumentoContrato = () => {
    if (window.location.hash.startsWith('#c-')) {
      history.pushState('', document.title, window.location.pathname + window.location.search);
    }
    setHashContractId(null);
    setFocusedTrecho(null);
  };

  // Resultado determinístico da busca local
  const resultadoBusca = buscar(submittedQuery, SPINAL_DATA);
  const textoResumoLocal = resumoLocal(resultadoBusca);
  const respostaCompleta = gerarRespostaSintese(resultadoBusca);

  // Efeito de streaming suave da resposta quando a pergunta muda
  useEffect(() => {
    setStreamedAnswer(respostaCompleta);
  }, [respostaCompleta]);

  const handleSubmitPergunta = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = inputText.trim();
    setSubmittedQuery(q);
  };

  const handleSelectShortcut = (sugestao: string) => {
    setInputText(sugestao);
    setSubmittedQuery(sugestao);
  };

  const handleCopiarSugestao = async (key: string, textoAlterar: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textoAlterar);
      } else {
        const area = document.createElement('textarea');
        area.value = textoAlterar;
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setCopiedKey(key);
    }
  };

  // Se a rota #c-<ID> estiver ativa, exibe a tela Documento (2 colunas: pendências + PDF canvas)
  if (hashContractId) {
    const contratoAlvo = SPINAL_DATA.contratos.find((c) => c.id === hashContractId);
    if (contratoAlvo) {
      const clienteAlvo =
        SPINAL_DATA.clientes.find((cl) => cl.id === contratoAlvo.cliente) ||
        SPINAL_DATA.clientes[0];
      return (
        <SpinalPdfDocumentView
          key={contratoAlvo.id}
          actorName={PERSONA_PROFILES[activeRole].name}
          role={activeRole}
          onRecordDecision={onRecordSuggestionDecision}
          contrato={contratoAlvo}
          cliente={clienteAlvo}
          initialTrecho={focusedTrecho}
          onClose={fecharDocumentoContrato}
          onNavigateToReadingReview={() => {
            fecharDocumentoContrato();
            if (onNavigateToReadingQueue) onNavigateToReadingQueue();
          }}
        />
      );
    }
  }

  // Contagens para os 3 KPIs
  const totalContratosEmRevisao = SPINAL_DATA.contratos.length;
  const totalClientes = SPINAL_DATA.clientes.length;
  const todosItensAlerta = SPINAL_DATA.contratos.flatMap((c) =>
    c.itens
      .filter((i) => i.tipo !== 'coberta')
      .map((item) => ({
        contrato: c,
        cliente:
          SPINAL_DATA.clientes.find((cl) => cl.id === c.cliente) || SPINAL_DATA.clientes[0],
        item,
      }))
  );
  const totalPendenciasCriticas = SPINAL_DATA.contratos.reduce(
    (acc, c) =>
      acc + c.itens.filter((i) => i.tipo === 'invalida' || i.tipo === 'ausente').length,
    0
  );
  const posicoesSuspeitas = SPINAL_DATA.posicoes.filter((p) => p.suspeita);

  const contratosOrdenadosPorPendencia = [...SPINAL_DATA.contratos].sort((a, b) => {
    const pendA = a.itens.filter((i) => i.tipo === 'invalida' || i.tipo === 'ausente').length;
    const pendB = b.itens.filter((i) => i.tipo === 'invalida' || i.tipo === 'ausente').length;
    return pendB - pendA;
  });

  const renderTipoPill = (tipo: SpinalContractItem['tipo']) => {
    switch (tipo) {
      case 'invalida':
        return (
          <span className="px-3 py-0.5 rounded-full bg-[#E11D48] text-white text-[11px] font-bold inline-flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            <span>Não válida</span>
          </span>
        );
      case 'ausente':
        return (
          <span className="px-3 py-0.5 rounded-full bg-[#BE123C] text-white text-[11px] font-bold inline-flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            <span>Ausente</span>
          </span>
        );
      case 'atencao':
        return (
          <span className="px-3 py-0.5 rounded-full bg-[#D97706] text-white text-[11px] font-bold inline-flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Atenção &amp; Prazo</span>
          </span>
        );
      case 'coberta':
        return (
          <span className="px-3 py-0.5 rounded-full bg-[#059669] text-white text-[11px] font-bold inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Válida por exceção</span>
          </span>
        );
    }
  };

  return (
    <div className="max-w-[1140px] mx-auto space-y-7">
      {/* 1. CABEÇALHO DA MESA DE REVISÃO */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-editorial font-semibold text-[#0A192F]">
              Pendências do dia
            </h1>
          </div>
          <div className="mt-1 text-xs text-[#475569] font-medium">
            {SPINAL_DATA.escritorio} · {SPINAL_DATA.hoje}
          </div>
        </div>

        {/* Destaque do prazo mais próximo */}
        <button
          type="button"
          onClick={() => abrirDocumentoContrato('C001', 'renovação automática por 12 meses')}
          className="px-3.5 py-1.5 rounded-full bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FDA4AF] text-xs font-semibold text-[#E11D48] flex items-center gap-2 transition-colors cursor-pointer"
        >
          <CalendarClock className="w-3.5 h-3.5" />
          <span>Prazo mais próximo: C001 (Alfa Alimentos) vence em 9 dias →</span>
        </button>
      </div>

      {/* 2. HERO: "O que você precisa conferir hoje?" + 4 Sugestões de Atalho */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl md:text-2xl font-editorial font-semibold text-[#0A192F]">
            O que você precisa conferir hoje?
          </h2>
          <p className="text-xs md:text-sm text-[#64748B]">
            Escreva o cliente e o que quer validar. O Spinal procura nos contratos, diz o que não
            vale e o que alterar.
          </p>
        </div>

        <form onSubmit={handleSubmitPergunta} className="space-y-3">
          <label htmlFor="spinal-query-textarea" className="sr-only">
            Escreva o cliente e o que quer validar
          </label>
          <textarea
            id="spinal-query-textarea"
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ex.: Alfa Alimentos — validar cláusula de rescisão ou o que não está válido"
            className="w-full rounded-2xl bg-[#F8FAFC] text-[#0F172A] placeholder-[#94A3B8] p-4 text-sm border border-[#E2E8F0] focus:outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* 4 sugestões de atalho */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#64748B] mr-1">Atalhos:</span>
              {SUGESTOES_ATALHO.map((sug) => {
                const isAtivo = submittedQuery === sug;
                return (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => handleSelectShortcut(sug)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      isAtivo
                        ? 'bg-[#0A192F] text-white border border-[#0A192F]'
                        : 'bg-white hover:border-[#94A3B8] text-[#334155] border border-[#E2E8F0]'
                    }`}
                  >
                    {sug}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {submittedQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText('');
                    setSubmittedQuery('');
                  }}
                  className="px-3.5 py-2 rounded-full hover:bg-[#F1F5F9] text-xs font-medium text-[#475569] transition-colors cursor-pointer"
                >
                  Ver todos
                </button>
              )}
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Perguntar</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 3. OS 3 KPIs / ATALHOS DE NAVEGAÇÃO (Clicáveis, abrem e rolam até o Painel) */}
      <nav aria-label="Atalhos de Pendências do dia" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI 1: Contratos em revisão */}
        <div
          className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 transition-all ${
            painelAtivo === 'CONTRATOS'
              ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15'
              : 'border-[#CBD5E1]'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#475569] uppercase">
              <FileText className="w-4 h-4 text-[#1E3A8A]" />
              <span>contratos em revisão</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-editorial font-semibold text-[#0A192F] tabular-nums">
                {totalContratosEmRevisao}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1F2] text-[#E11D48] text-[11px] font-bold whitespace-nowrap">
                1 vence em 9d
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-expanded={painelAtivo === 'CONTRATOS'}
            aria-controls="spinal-painel-revisao"
            onClick={() => {
              setPainelAtivo('CONTRATOS');
              document
                .getElementById('spinal-painel-revisao')
                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              painelAtivo === 'CONTRATOS'
                ? 'bg-[#0A192F] text-white'
                : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A]'
            }`}
          >
            Ver lista
          </button>
        </div>

        {/* KPI 2: Clientes */}
        <div
          className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 transition-all ${
            painelAtivo === 'CLIENTES'
              ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15'
              : 'border-[#CBD5E1]'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#475569] uppercase">
              <Users className="w-4 h-4 text-[#1E3A8A]" />
              <span>clientes</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-editorial font-semibold text-[#0A192F] tabular-nums">
                {totalClientes}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] text-[11px] font-semibold whitespace-nowrap">
                4 carteiras ativas
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-expanded={painelAtivo === 'CLIENTES'}
            aria-controls="spinal-painel-revisao"
            onClick={() => {
              setPainelAtivo('CLIENTES');
              document
                .getElementById('spinal-painel-revisao')
                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              painelAtivo === 'CLIENTES'
                ? 'bg-[#0A192F] text-white'
                : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A]'
            }`}
          >
            Ver clientes e contratos
          </button>
        </div>

        {/* KPI 3: Alertas de revisão */}
        <div
          className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 transition-all ${
            painelAtivo === 'ALERTAS'
              ? 'border-[#E11D48] ring-2 ring-[#E11D48]/15'
              : 'border-[#CBD5E1]'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#475569] uppercase">
              <AlertCircle className="w-4 h-4 text-[#E11D48]" />
              <span>alertas de revisão</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-editorial font-semibold text-[#E11D48] tabular-nums">
                {todosItensAlerta.length}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[11px] font-bold whitespace-nowrap">
                {totalPendenciasCriticas} pendências
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-expanded={painelAtivo === 'ALERTAS'}
            aria-controls="spinal-painel-revisao"
            onClick={() => {
              setPainelAtivo('ALERTAS');
              document
                .getElementById('spinal-painel-revisao')
                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              painelAtivo === 'ALERTAS'
                ? 'bg-[#E11D48] text-white'
                : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#E11D48]'
            }`}
          >
            Ver contratos com alerta
          </button>
        </div>
      </nav>

      {/* 4. CHAT: Pergunta do usuário, resposta curta (baseada nos contratos) e cards de alerta */}
      <section
        aria-live="polite"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#0A192F] text-white text-xs font-semibold">
              Consulta: {submittedQuery || 'Todos os contratos em revisão'}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1E3A8A]">
              {textoResumoLocal}
            </span>
          </div>
          <span className="px-3 py-0.5 rounded-full bg-[#F1F5F9] text-[11px] font-medium text-[#475569]">
            Origem: com base nos contratos listados
          </span>
        </div>

        {/* Resposta curta (até 6 frases, sem markdown, citando contrato e cláusula) */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Síntese da Revisão Spinal</span>
          </div>
          <p className="text-sm text-[#0F172A] leading-relaxed">{streamedAnswer}</p>
        </div>

        {/* Cards de Alerta dos Contratos Encontrados */}
        {resultadoBusca.contratos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {resultadoBusca.contratos.flatMap(({ contrato, clienteObj, itensFiltrados }) =>
              itensFiltrados.map((item, idx) => {
                const copyId = `${contrato.id}_${item.clausula}_${idx}`;
                const needsReadingConf = item.leitura < 0.8;

                return (
                  <div
                    key={copyId}
                    className={`rounded-2xl border p-4 flex flex-col justify-between space-y-3 transition-all ${
                      item.tipo === 'invalida' || item.tipo === 'ausente'
                        ? 'bg-[#FFF1F2]/40 border-[#FDA4AF]'
                        : item.tipo === 'atencao'
                        ? 'bg-[#FFFBEB]/50 border-[#FCD34D]'
                        : 'bg-[#ECFDF5]/40 border-[#6EE7B7]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      {/* Linha de tags pill */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {renderTipoPill(item.tipo)}
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${getClientTagStyle(
                              clienteObj.id
                            )}`}
                          >
                            {clienteObj.nome}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#CBD5E1] text-[11px] font-mono font-semibold text-[#0A192F]">
                            {contrato.id} · Cláusula {item.clausula}
                          </span>
                        </div>

                        {needsReadingConf && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateToReadingQueue && onNavigateToReadingQueue()
                            }
                            className="px-2.5 py-0.5 rounded-full bg-[#4F46E5] text-white text-[11px] font-bold cursor-pointer"
                          >
                            conferir ({Math.round(item.leitura * 100)}%)
                          </button>
                        )}
                      </div>

                      {/* Título e Fornecedor */}
                      <div>
                        <div className="text-sm font-semibold text-[#0A192F]">
                          {item.tema}{' '}
                          <span className="text-xs font-normal text-[#475569]">
                            ({contrato.fornecedor} · {formatarBrlAnual(contrato.valor_anual)})
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#1E293B] leading-relaxed">
                          <strong>O que não vale:</strong> {item.problema}
                        </p>
                      </div>

                      {/* Sugestão de alteração */}
                      <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] leading-relaxed">
                        <span className="font-bold text-[#1E3A8A]">O que alterar: </span>
                        {item.alterar}
                      </div>

                      {/* Prazo e Estimativa de Exceção */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FCD34D] text-[#B45309] font-semibold inline-flex items-center gap-1">
                          <CalendarClock className="w-3 h-3" />
                          <span>{item.prazo_nota || contrato.prazo_revisao}</span>
                        </span>

                        {item.chance && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] font-semibold tabular-nums">
                            Chance de exceção: {Math.round(item.chance.media * 100)}% (
                            {Math.round(item.chance.lo * 100)}%–{Math.round(item.chance.hi * 100)}
                            %)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Ações: Ver no documento (#c-ID) e Copiar sugestão */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                      <button
                        type="button"
                        onClick={() => abrirDocumentoContrato(contrato.id, item.trecho)}
                        className="px-3.5 py-1.5 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileSearch className="w-3.5 h-3.5" />
                        <span>Abrir e decidir</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopiarSugestao(copyId, item.alterar)}
                        className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#F1F5F9] text-[#0A192F] border border-[#CBD5E1] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {copiedKey === copyId ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#059669]" />
                            <span className="text-[#059669]">Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar sugestão</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-2">
            <div className="text-sm font-semibold text-[#0A192F]">
              Nenhuma pendência encontrada para "{submittedQuery}"
            </div>
            <button
              type="button"
              onClick={() => handleSelectShortcut('Alfa Alimentos: o que não está válido?')}
              className="px-4 py-1.5 rounded-full bg-[#0A192F] text-white text-xs font-semibold cursor-pointer"
            >
              Restaurar busca padrão
            </button>
          </div>
        )}
      </section>

      {/* 5. AVISO DE PLAYBOOK (Posições afetadas por mudança de lei — ex.: Lei 14.905) */}
      {posicoesSuspeitas.length > 0 && (
        <section className="bg-[#FFFBEB] rounded-2xl border border-[#FCD34D] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-0.5 rounded-full bg-[#D97706] text-white text-xs font-bold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Aviso de Playbook · Mudança de Lei</span>
              </span>
              {posicoesSuspeitas.map((p) => (
                <span
                  key={p.codigo}
                  className="px-3 py-0.5 rounded-full bg-white border border-[#FCD34D] text-xs font-semibold text-[#92400E]"
                >
                  {p.codigo} · {p.titulo} ({p.leis.join(', ')})
                </span>
              ))}
            </div>
            <p className="text-xs text-[#78350F] leading-relaxed">
              {posicoesSuspeitas[0].resumoMudanca}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectShortcut('Juros de mora e Lei 14.905 nos contratos')}
              className="px-4 py-2 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer"
            >
              Filtrar contratos afetados
            </button>
            {onNavigateToPlaybook && (
              <button
                type="button"
                onClick={onNavigateToPlaybook}
                className="px-4 py-2 rounded-full bg-white hover:bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] text-xs font-semibold cursor-pointer"
              >
                Abrir Teses e legislação →
              </button>
            )}
          </div>
        </section>
      )}

      {/* 6. PAINEL EXPANSÍVEL (Contratos em revisão | Clientes e seus contratos | Alertas com filtro por cliente) */}
      {painelAtivo && (
        <section
          id="spinal-painel-revisao"
          className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5"
        >
          {/* Seletor rápido de abas dentro do Painel */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPainelAtivo('CONTRATOS')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  painelAtivo === 'CONTRATOS'
                    ? 'bg-[#0A192F] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0A192F]'
                }`}
              >
                Contratos em revisão ({totalContratosEmRevisao})
              </button>
              <button
                type="button"
                onClick={() => setPainelAtivo('CLIENTES')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  painelAtivo === 'CLIENTES'
                    ? 'bg-[#0A192F] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0A192F]'
                }`}
              >
                Clientes e contratos ({totalClientes})
              </button>
              <button
                type="button"
                onClick={() => setPainelAtivo('ALERTAS')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  painelAtivo === 'ALERTAS'
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-[#FFF1F2] text-[#E11D48]'
                }`}
              >
                Alertas de revisão ({todosItensAlerta.length})
              </button>
            </div>

            <span className="text-xs text-[#64748B]">
              Clique em qualquer contrato para abrir o PDF anotado (#c-ID)
            </span>
          </div>

          {/* MODO A: LISTA DE CONTRATOS EM REVISÃO */}
          {painelAtivo === 'CONTRATOS' && (
            <div className="divide-y divide-[#E2E8F0]">
              {contratosOrdenadosPorPendencia.map((c) => {
                const cli =
                  SPINAL_DATA.clientes.find((cl) => cl.id === c.cliente) ||
                  SPINAL_DATA.clientes[0];
                const numPendencias = c.itens.filter(
                  (i) => i.tipo === 'invalida' || i.tipo === 'ausente'
                ).length;
                const numNeedsConf = c.itens.filter((i) => i.leitura < 0.8).length;

                return (
                  <div
                    key={c.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col max-[700px]:grid max-[700px]:grid-cols-2 min-[701px]:flex-row min-[701px]:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0A192F] text-white text-xs font-mono font-bold">
                          {c.id}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${getClientTagStyle(
                            cli.id
                          )}`}
                        >
                          {cli.nome}
                        </span>
                        <span className="text-sm font-semibold text-[#0A192F]">
                          {c.fornecedor}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-xs text-[#334155]">
                          {c.categoria} · {formatarBrlAnual(c.valor_anual)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1 ${
                            c.dias_para_vencer <= 10
                              ? 'bg-[#E11D48] text-white'
                              : 'bg-[#FFFBEB] text-[#B45309] border border-[#FCD34D]'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          <span>{c.prazo_revisao}</span>
                        </span>

                        {numPendencias > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1F2] text-[#E11D48] border border-[#FDA4AF] font-bold">
                            {numPendencias}{' '}
                            {numPendencias === 1 ? 'pendência crítica' : 'pendências críticas'}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FCD34D] font-semibold">
                            Em atenção
                          </span>
                        )}

                        {numNeedsConf > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#4F46E5] border border-[#C7D2FE] font-semibold">
                            {numNeedsConf} leitura(s) p/ conferir
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => abrirDocumentoContrato(c.id)}
                        className="px-4 py-2 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <span>Abrir PDF (#{c.id})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MODO B: CLIENTES E SEUS CONTRATOS */}
          {painelAtivo === 'CLIENTES' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SPINAL_DATA.clientes.map((cli) => {
                const contratosCli = SPINAL_DATA.contratos.filter((c) => c.cliente === cli.id);
                const valorTotal = contratosCli.reduce((acc, c) => acc + c.valor_anual, 0);

                return (
                  <div
                    key={cli.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span
                          className={`px-3 py-0.5 rounded-full border text-xs font-bold ${getClientTagStyle(
                            cli.id
                          )}`}
                        >
                          {cli.nome}
                        </span>
                        <div className="mt-1 text-xs text-[#475569]">
                          Domicílio: {cli.domicilio} · Volume: {formatarBrlAnual(valorTotal)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectShortcut(`${cli.nome}: o que não está válido?`)
                        }
                        className="px-3 py-1 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0A192F] text-xs font-semibold text-[#0A192F] cursor-pointer"
                      >
                        Validar no chat
                      </button>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                      {contratosCli.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between gap-2"
                        >
                          <div className="text-xs">
                            <div className="font-semibold text-[#0A192F]">
                              {c.id} · {c.fornecedor}
                            </div>
                            <div className="text-[11px] text-[#B45309] font-medium">
                              {c.prazo_revisao}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => abrirDocumentoContrato(c.id)}
                            className="px-3 py-1 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] text-xs font-semibold cursor-pointer"
                          >
                            Ver PDF
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MODO C: ALERTAS DE REVISÃO COM FILTRO POR CLIENTE */}
          {painelAtivo === 'ALERTAS' && (
            <div className="space-y-4">
              {/* Filtro por cliente com aria-pressed */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#475569]">Filtrar por cliente:</span>
                <button
                  type="button"
                  aria-pressed={filtroClienteAlertas === 'TODOS'}
                  onClick={() => setFiltroClienteAlertas('TODOS')}
                  className={`px-3.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    filtroClienteAlertas === 'TODOS'
                      ? 'bg-[#0A192F] text-white'
                      : 'bg-[#F1F5F9] text-[#475569]'
                  }`}
                >
                  Todos ({todosItensAlerta.length})
                </button>
                {SPINAL_DATA.clientes.map((cli) => {
                  const countCli = todosItensAlerta.filter(
                    (a) => a.cliente.id === cli.id
                  ).length;
                  return (
                    <button
                      key={cli.id}
                      type="button"
                      aria-pressed={filtroClienteAlertas === cli.id}
                      onClick={() => setFiltroClienteAlertas(cli.id)}
                      className={`px-3.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        filtroClienteAlertas === cli.id
                          ? 'bg-[#1E3A8A] text-white'
                          : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {cli.nome} ({countCli})
                    </button>
                  );
                })}
              </div>

              <div className="divide-y divide-[#E2E8F0]">
                {todosItensAlerta
                  .filter(
                    (a) =>
                      filtroClienteAlertas === 'TODOS' ||
                      a.cliente.id === filtroClienteAlertas
                  )
                  .map(({ contrato, cliente, item }, idx) => (
                    <div
                      key={`${contrato.id}_${item.clausula}_${idx}`}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {renderTipoPill(item.tipo)}
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${getClientTagStyle(
                              cliente.id
                            )}`}
                          >
                            {cliente.nome}
                          </span>
                          <span className="text-xs font-semibold text-[#0A192F]">
                            {contrato.id} ({contrato.fornecedor}) · Cláusula {item.clausula} —{' '}
                            {item.tema}
                          </span>
                        </div>
                        <p className="text-xs text-[#475569]">{item.problema}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => abrirDocumentoContrato(contrato.id, item.trecho)}
                        className="px-3.5 py-1.5 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Ver no documento
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 7. RODAPÉ OFICIAL HACKATHON BLIS II */}
      <footer className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
        <p>
          Escritório, clientes, contratos e decisões são fictícios, criados para o Hackathon BLIS
          II.
        </p>
        <span>{SPINAL_DATA.escritorio} · Spinal v2.6</span>
      </footer>
    </div>
  );
};
