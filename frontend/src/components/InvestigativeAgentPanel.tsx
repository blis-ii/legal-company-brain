import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Clock,
  ArrowRight,
  Scale,
  BookOpen,
  MessageSquare,
  FileText,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Shield,
} from 'lucide-react';
import {
  GovernanceState,
  ClauseKey,
  canProfileAccessContractRow,
  runInvestigativeAgentQuery,
  InvestigativeTimelineNode,
  PERSONA_PROFILES,
} from '../engine/governanceEngine';
import { perguntar, RespostaAgente } from '../api/client';

interface InvestigativeAgentPanelProps {
  state: GovernanceState;
  initialContractId?: string;
  initialQuestion?: string;
  onNavigateToRadar: (clientFilter?: string) => void;
  onOpenContractExcerpt: (contractId: string, clauseKey: ClauseKey) => void;
  onNavigateToPlaybook: (playbookId: string) => void;
  onNavigateToException: (exceptionId: string) => void;
  onNavigateToReadingQueue: (cellId?: string) => void;
}

// Perguntas sobre a base do escritório (pacote Spinal), respondidas pelo agente do backend.
const PRESET_QUESTIONS = [
  'Qual o teto de responsabilidade no contrato da Nuvem Clara?',
  'A exceção de juros de 2% com a Embalix ainda é confiável?',
  'Qual o prazo de comunicação de incidente no contrato da DataGuard?',
  'Quais contratos têm cláusula de juros afetada pela Lei 14.905/2024?',
];

export const InvestigativeAgentPanel: React.FC<InvestigativeAgentPanelProps> = ({
  state,
  initialContractId,
  initialQuestion,
  onNavigateToRadar,
  onOpenContractExcerpt,
  onNavigateToPlaybook,
  onNavigateToException,
  onNavigateToReadingQueue,
}) => {
  const visibleContracts = state.contracts.filter((c) =>
    canProfileAccessContractRow(state.activeRole, c)
  );

  const [selectedContractId, setSelectedContractId] = useState<string>(
    initialContractId && visibleContracts.some((c) => c.id === initialContractId)
      ? initialContractId
      : visibleContracts[0]?.id || 'CTR_ALPHA'
  );
  const [questionInput, setQuestionInput] = useState<string>(
    initialQuestion || PRESET_QUESTIONS[0]
  );
  const [activeQuery, setActiveQuery] = useState<string>(
    initialQuestion || PRESET_QUESTIONS[0]
  );

  useEffect(() => {
    if (initialContractId && visibleContracts.some((c) => c.id === initialContractId)) {
      setSelectedContractId(initialContractId);
    } else if (!visibleContracts.some((c) => c.id === selectedContractId)) {
      setSelectedContractId(visibleContracts[0]?.id || 'CTR_ALPHA');
    }
  }, [initialContractId, state.activeRole]);

  useEffect(() => {
    if (initialQuestion) {
      setQuestionInput(initialQuestion);
      setActiveQuery(initialQuestion);
    }
  }, [initialQuestion]);

  const [resposta, setResposta] = useState<RespostaAgente | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroApi, setErroApi] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErroApi(null);
    perguntar(activeQuery)
      .then((r) => ativo && setResposta(r))
      .catch((e: Error) => ativo && (setResposta(null), setErroApi(e.message)))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [activeQuery]);

  const activeProfile = PERSONA_PROFILES[state.activeRole];
  const agentResponse = runInvestigativeAgentQuery(state, selectedContractId, activeQuery);
  const selectedContract =
    visibleContracts.find((c) => c.id === selectedContractId) || visibleContracts[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim()) return;
    setActiveQuery(questionInput.trim());
  };

  const handleNodeAction = (node: InvestigativeTimelineNode) => {
    const target = node.linkTarget;
    if (target.type === 'OPEN_READING_QUEUE') {
      onNavigateToReadingQueue(target.cellId);
    } else if (target.type === 'OPEN_CONTRACT_EXCERPT') {
      onOpenContractExcerpt(target.contractId, target.clauseKey);
    } else if (target.type === 'OPEN_PLAYBOOK' || target.type === 'OPEN_NORM') {
      onNavigateToPlaybook(target.playbookId || 'P01');
    } else if (target.type === 'OPEN_EXCEPTION') {
      onNavigateToException(target.exceptionId || 'EXC_WPP_42');
    }
  };

  return (
    <div className="space-y-7">
      {/* Breadcrumb + Header */}
      <div className="border-b border-[#E2E8F0] pb-5 space-y-2">
        <nav
          aria-label="Breadcrumb do Agente Investigativo"
          className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-[#64748B]"
        >
          <button
            type="button"
            onClick={() => onNavigateToRadar('ALL')}
            className="hover:text-[#1E3A8A] hover:underline cursor-pointer"
          >
            Radar Executivo
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-[#A8A29E]" />
          <button
            type="button"
            onClick={() => onNavigateToRadar(selectedContract.clientName)}
            className="hover:text-[#1E3A8A] hover:underline cursor-pointer"
          >
            {selectedContract.clientName}
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-[#A8A29E]" />
          <span className="text-[#1E3A8A] font-semibold">
            Agente Investigativo ({selectedContract.title})
          </span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-editorial font-semibold text-[#0A192F]">
              Assistente jurídico
            </h1>
            <p className="mt-1 text-xs text-[#64748B]">
              O Agente consulta o Portão Estatístico antes de qualquer resposta: se a leitura estiver em `revisar`, indica a trava; se estiver confirmada/auto, reconstrói a origem da leitura e os marcos normativos.
            </p>
          </div>
          <div className="px-3 py-1.5 bg-white border border-[#E2E8F0] text-xs font-mono text-[#0A192F] flex items-center gap-2 self-start lg:self-auto">
            <Shield className="w-3.5 h-3.5 text-[#1E3A8A]" />
            <span>{agentResponse.filteredContextNote}</span>
          </div>
        </div>
      </div>

      {/* Scope Anchor Selector + Question Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="agent-contract-select"
              className="block text-xs font-bold text-[#0A192F]"
            >
              1. CONTA / CONTRATO SELECIONADO:
            </label>
            <select
              id="agent-contract-select"
              value={selectedContractId}
              onChange={(e) => setSelectedContractId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0A192F] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
            >
              {visibleContracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.clientName} — {c.title} ({c.versionLabel})
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-1.5">
            <label
              htmlFor="agent-question-input"
              className="block text-xs font-bold text-[#0A192F]"
            >
              2. PERGUNTE AO ASSISTENTE SPINAL:
            </label>
            <div className="flex gap-2">
              <input
                id="agent-question-input"
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ex.: Por que o contrato MSA do Cliente Alpha está bloqueado para assinatura?"
                className="flex-1 px-4 py-2.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Ver Linha do Tempo</span>
              </button>
            </div>
          </form>
        </div>

        <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#475569]">Perguntas rápidas:</span>
          {PRESET_QUESTIONS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setQuestionInput(preset);
                setActiveQuery(preset);
              }}
              className={`px-3.5 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                activeQuery === preset
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:border-[#1E3A8A]'
              }`}
            >
              "{preset}"
            </button>
          ))}
        </div>
      </div>

      {/* Resposta do agente do backend, sempre com as fontes citadas */}
      <section
        aria-live="polite"
        className="p-6 rounded-2xl border border-[#E2E8F0] border-l-4 border-l-[#1D4ED8] bg-white space-y-4"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-[#1E3A8A]">
          <Sparkles className="w-4 h-4" />
          <span>RESPOSTA DO SPINAL · FONTES CITADAS</span>
        </div>
        {carregando ? (
          <p className="text-sm text-[#64748B]">Consultando as fontes que você pode ver…</p>
        ) : erroApi ? (
          <p className="text-sm text-[#B91C1C]">Não foi possível consultar o agente: {erroApi}</p>
        ) : resposta ? (
          <>
            <p
              className={`text-sm leading-relaxed whitespace-pre-line ${
                resposta.abstencao ? 'text-[#92400E]' : 'text-[#0F172A]'
              }`}
            >
              {resposta.answer}
            </p>
            {resposta.sources.length > 0 && (
              <ol className="space-y-2 border-t border-[#E2E8F0] pt-3">
                {resposta.sources.map((s, i) => (
                  <li key={`${s.id}-${i}`} className="text-xs text-[#334155]">
                    <span className="font-mono font-semibold text-[#1D4ED8]">[{i + 1}]</span>{' '}
                    <span className="font-semibold">{s.title}</span>
                    {s.location ? <span className="text-[#64748B]"> · {s.location}</span> : null}
                    {s.excerpt ? (
                      <span className="block mt-0.5 text-[#64748B] italic">“{s.excerpt}”</span>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : null}
      </section>

      {/* Structured Output: Direct Executive Answer + Visual Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div
            className={`p-6 rounded-2xl border border-l-4 space-y-4 ${
              agentResponse.diagnosisSeverity === 'BLOQUEADO'
                ? 'bg-[#FFF1F2] border-[#FDA4AF] border-l-[#E11D48]'
                : agentResponse.diagnosisSeverity === 'AGUARDANDO_LEITURA' ||
                  agentResponse.diagnosisSeverity === 'ATENCAO'
                ? 'bg-[#FFFBEB] border-[#FCD34D] border-l-[#F59E0B]'
                : 'bg-[#ECFDF5] border-[#6EE7B7] border-l-[#10B981]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold flex items-center gap-1.5 text-[#0A192F]">
                <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
                <span>RESUMO DIRETO</span>
              </span>
              <span
                className={`px-3 py-0.5 rounded-full text-[11px] font-bold ${
                  agentResponse.diagnosisSeverity === 'BLOQUEADO'
                    ? 'bg-[#E11D48] text-white'
                    : agentResponse.diagnosisSeverity === 'AGUARDANDO_LEITURA' ||
                      agentResponse.diagnosisSeverity === 'ATENCAO'
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#10B981] text-white'
                }`}
              >
                {agentResponse.diagnosisSeverity === 'BLOQUEADO'
                  ? 'NÃO ENVIAR P/ ASSINATURA'
                  : agentResponse.diagnosisSeverity === 'AGUARDANDO_LEITURA'
                  ? 'CONFIRMAR LEITURA PRIMEIRO'
                  : agentResponse.diagnosisSeverity === 'ATENCAO'
                  ? 'REVISÃO NECESSÁRIA'
                  : 'LIBERADO'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-white/90 border border-[#E2E8F0] text-xs text-[#475569]">
              Pergunta: <strong className="text-[#0A192F]">"{agentResponse.questionAsked}"</strong>
            </div>

            <p className="text-sm font-editorial font-medium text-[#0A192F] leading-relaxed">
              {agentResponse.executiveDiagnosis}
            </p>

            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <div className="text-[11px] font-bold text-[#475569]">
                AÇÃO RECOMENDADA PARA {activeProfile.shortRole}:
              </div>
              <button
                type="button"
                onClick={() => {
                  if (agentResponse.suggestedNextStep.actionType === 'OPEN_READING_QUEUE') {
                    onNavigateToReadingQueue(agentResponse.suggestedNextStep.cellId);
                  } else {
                    onOpenContractExcerpt(
                      agentResponse.suggestedNextStep.contractId,
                      agentResponse.suggestedNextStep.clauseKey
                    );
                  }
                }}
                className="w-full py-3 px-4 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>{agentResponse.suggestedNextStep.label}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2.5">
            <div className="text-xs font-bold text-[#0A192F]">
              SEGURANÇA E TRANSPARÊNCIA DA RESPOSTA
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              O assistente nunca inventa diagnósticos sobre cláusulas pendentes de leitura. Todos os eventos desta linha do tempo respeitam o nível de acesso de{' '}
              <strong className="text-[#0A192F]">{activeProfile.name}</strong>.
            </p>
          </div>
        </div>

        {/* Right 7 Cols: Visual Explanatory Problem Timeline */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
            <div>
              <div className="text-xs font-bold text-[#1D4ED8] uppercase">
                PASSO A PASSO CRONOLÓGICO
              </div>
              <h2 className="text-lg font-editorial font-semibold text-[#0A192F]">
                Linha do Tempo do Contrato — {selectedContract.title}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-xs font-semibold text-[#1E3A8A]">
              {agentResponse.timelineNodes.length} eventos
            </span>
          </div>

          <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-[#CBD5E1]">
            {agentResponse.timelineNodes.map((node, index) => {
              const badgeStyles = {
                RED: 'bg-[#FFE4E6] text-[#BE123C] border-[#FDA4AF]',
                AMBER: 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]',
                GREEN: 'bg-[#D1FAE5] text-[#047857] border-[#6EE7B7]',
                SLATE: 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]',
              }[node.statusColor];

              return (
                <div key={node.id} className="relative">
                  <div
                    className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                      node.statusColor === 'RED'
                        ? 'bg-[#E11D48] text-white border-[#E11D48]'
                        : node.statusColor === 'AMBER'
                        ? 'bg-[#D97706] text-white border-[#D97706]'
                        : node.statusColor === 'GREEN'
                        ? 'bg-[#10B981] text-white border-[#10B981]'
                        : 'bg-[#0A192F] text-white border-[#0A192F]'
                    }`}
                  >
                    {index + 1}
                  </div>

                  <div className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white transition-colors space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`px-3 py-0.5 rounded-full border text-xs font-bold ${badgeStyles}`}>
                        <Clock className="w-3 h-3 inline mr-1.5 -mt-0.5" />
                        {node.dateLabel}
                      </span>

                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] flex items-center gap-1">
                        {node.nodeType === 'ORIGEM_LEITURA' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#047857]" />
                        )}
                        {node.nodeType === 'PORTAO_BLOQUEADO' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#E11D48]" />
                        )}
                        {node.nodeType === 'PLAYBOOK' && <BookOpen className="w-3.5 h-3.5 text-[#1E3A8A]" />}
                        {node.nodeType === 'EXCECAO' && <MessageSquare className="w-3.5 h-3.5 text-[#D97706]" />}
                        {node.nodeType === 'LEGISLACAO' && <Scale className="w-3.5 h-3.5 text-[#E11D48]" />}
                        {node.nodeType === 'CONFLITO_MINUTA' && (
                          node.statusColor === 'RED' ? (
                            <AlertCircle className="w-3.5 h-3.5 text-[#E11D48]" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#047857]" />
                          )
                        )}
                        {node.nodeType === 'DIVERGENCIA_OUTROS' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
                        )}
                        <span>{node.nodeType}</span>
                      </span>
                    </div>

                    <h3 className="text-base font-editorial font-semibold text-[#0A192F]">
                      {node.title}
                    </h3>

                    <p className="text-xs text-[#334155] leading-relaxed">
                      {node.description}
                    </p>

                    <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleNodeAction(node)}
                        className="px-3.5 py-1.5 rounded-full bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{node.linkLabel}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
