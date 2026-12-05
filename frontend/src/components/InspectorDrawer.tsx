import React, { useState } from 'react';
import {
  X,
  Scale,
  FileText,
  MessageSquare,
  Mail,
  ChevronDown,
  ChevronUp,
  Check,
  Lock,
  GitBranch,
  ShieldAlert,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  EvaluatedCell,
  GovernanceState,
  PERSONA_PROFILES,
  buildAIContextPayload,
} from '../engine/governanceEngine';

interface InspectorDrawerProps {
  cell: EvaluatedCell | null;
  state: GovernanceState;
  onClose: () => void;
  onApprovePlaybook: (playbookId: string, cell: EvaluatedCell) => void;
  onEscalateToPartner: (playbookId: string, cell: EvaluatedCell) => void;
  onResetPlaybookDate: (playbookId: string) => void;
  onOpenContractExcerpt: (contractId: string, clauseKey: 'JUROS_MORA' | 'INCIDENTE_LGPD' | 'MULTA_RESCISORIA' | 'LIMITE_RESP') => void;
  onOpenInvestigativeAgent: (contractId: string, question?: string) => void;
  onOpenReadingQueue?: (cellId: string) => void;
}

type DrawerTab = 'REGRA_FONTES' | 'AGENTE_IA' | 'GRAFO_IMPACTO';

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  cell,
  state,
  onClose,
  onApprovePlaybook,
  onEscalateToPartner,
  onResetPlaybookDate,
  onOpenContractExcerpt,
  onOpenInvestigativeAgent,
  onOpenReadingQueue,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('REGRA_FONTES');
  const [showContextJson, setShowContextJson] = useState<boolean>(false);
  const [selectedEvidence, setSelectedEvidence] = useState<'PLAYBOOK' | 'NORMA' | 'EXCECAO'>('PLAYBOOK');

  if (!cell) return null;

  const activeProfile = PERSONA_PROFILES[state.activeRole];
  const aiContextPayload = buildAIContextPayload(state, cell);

  const statusStyles = {
    VIGENTE: 'bg-[#D1FAE5] text-[#047857] border-[#6EE7B7]',
    EXCECAO: 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]',
    QUEBRADO: 'bg-[#FFE4E6] text-[#BE123C] border-[#FDA4AF]',
    RESTRITO: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] border-dashed',
    AGUARDANDO_CONFIRMACAO_LEITURA:
      'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]',
  };

  const isPlaybookAlreadyRevalidated =
    cell.playbookPosition.id === 'P01' && cell.playbookPosition.lastReviewDate >= '2024-07-01';

  return (
    <aside
      aria-label="Inspetor de Contexto e Agente IA"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[560px] bg-white border-l border-[#E2E8F0] shadow-2xl flex flex-col rounded-l-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
              <span className="font-semibold text-[#0A192F]">{cell.clientName}</span>
              <span aria-hidden="true">›</span>
              <span>{cell.contractTitle} ({cell.contractVersion})</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] font-semibold">
                {cell.clauseNumber}
              </span>
              <span className={`px-3 py-0.5 rounded-full border text-[11px] font-bold ${statusStyles[cell.status]}`}>
                {cell.badgeText}
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-editorial font-semibold text-[#0A192F]">
              {cell.playbookPosition.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Inspetor"
            className="p-2 rounded-full text-[#475569] hover:text-[#0A192F] hover:bg-[#E2E8F0]/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interconnected Deep-Link Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {cell.status === 'AGUARDANDO_CONFIRMACAO_LEITURA' && onOpenReadingQueue && (
            <button
              type="button"
              onClick={() => onOpenReadingQueue(cell.cellId)}
              className="px-3.5 py-1.5 rounded-full bg-[#4F46E5] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#4338CA] transition-colors cursor-pointer"
            >
              <span>Confirmar Leitura da Cláusula →</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenContractExcerpt(cell.contractId, cell.clauseKey)}
            className="px-3.5 py-1.5 rounded-full bg-[#0A192F] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#1E3A8A] transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Abrir Trecho no Contrato ({cell.clauseNumber})</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenInvestigativeAgent(
                cell.contractId,
                `Qual é o histórico do problema na ${cell.clauseNumber} (${cell.clauseTitle}) deste cliente?`
              )
            }
            className="px-3.5 py-1.5 rounded-full bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] text-[#1D4ED8] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Linha do Tempo</span>
          </button>
        </div>
      </div>

      {/* 3 Tabs */}
      <div
        role="tablist"
        aria-label="Abas do Inspetor"
        className="grid grid-cols-3 border-b border-[#E2E8F0] bg-white px-6"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'REGRA_FONTES'}
          onClick={() => setActiveTab('REGRA_FONTES')}
          className={`py-3.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'REGRA_FONTES'
              ? 'border-[#1E3A8A] text-[#1E3A8A] font-semibold'
              : 'border-transparent text-[#64748B] hover:text-[#0A192F]'
          }`}
        >
          1. Regra & Fontes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'AGENTE_IA'}
          onClick={() => setActiveTab('AGENTE_IA')}
          className={`py-3.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'AGENTE_IA'
              ? 'border-[#1E3A8A] text-[#1E3A8A] font-semibold'
              : 'border-transparent text-[#64748B] hover:text-[#0A192F]'
          }`}
        >
          2. Agente IA & Ação
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'GRAFO_IMPACTO'}
          onClick={() => setActiveTab('GRAFO_IMPACTO')}
          className={`py-3.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'GRAFO_IMPACTO'
              ? 'border-[#1E3A8A] text-[#1E3A8A] font-semibold'
              : 'border-transparent text-[#64748B] hover:text-[#0A192F]'
          }`}
        >
          3. Grafo de Impacto
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {activeTab === 'REGRA_FONTES' && (
          <>
            {/* Deterministic Rule Proof Block */}
            <div className="border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-[#0A192F]">
                  {cell.ruleId}
                </span>
                <span className="text-[11px] font-mono text-[#64748B]">
                  Avaliação Determinística • 100% Auditável
                </span>
              </div>
              <div className="p-3 bg-white border border-[#E2E8F0] font-mono text-xs text-[#0F172A] leading-relaxed">
                <div>{cell.ruleExpression}</div>
                <div className="mt-2 pt-2 border-t border-[#E2E8F0] font-semibold">
                  Resultado: {cell.ruleResultText}
                </div>
              </div>
            </div>

            {/* Side-by-side / Clickable Evidence Cards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-editorial font-semibold text-[#0A192F]">
                  Evidências Documentais Vinculadas
                </h3>
                <div className="flex items-center gap-1 bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setSelectedEvidence('PLAYBOOK')}
                    className={`px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer ${
                      selectedEvidence === 'PLAYBOOK'
                        ? 'bg-[#0A192F] text-white'
                        : 'text-[#64748B] hover:text-[#0A192F]'
                    }`}
                  >
                    Playbook {cell.playbookPosition.code}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEvidence('NORMA')}
                    className={`px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer ${
                      selectedEvidence === 'NORMA'
                        ? 'bg-[#0A192F] text-white'
                        : 'text-[#64748B] hover:text-[#0A192F]'
                    }`}
                  >
                    {cell.linkedNorm.code}
                  </button>
                  {cell.linkedException && (
                    <button
                      type="button"
                      onClick={() => setSelectedEvidence('EXCECAO')}
                      className={`px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer ${
                        selectedEvidence === 'EXCECAO'
                          ? 'bg-[#0A192F] text-white'
                          : 'text-[#64748B] hover:text-[#0A192F]'
                      }`}
                    >
                      {cell.linkedException.code}
                    </button>
                  )}
                </div>
              </div>

              {/* Side-by-side comparison grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Card 1: Playbook */}
                <div
                  onClick={() => setSelectedEvidence('PLAYBOOK')}
                  className={`p-4 border transition-colors cursor-pointer ${
                    selectedEvidence === 'PLAYBOOK'
                      ? 'border-[#0A192F] bg-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono text-[#64748B]">
                    <span className="flex items-center gap-1.5 font-semibold text-[#0A192F]">
                      <FileText className="w-3.5 h-3.5" />
                      {cell.playbookPosition.code} ({cell.playbookPosition.versionLabel})
                    </span>
                    <span>Rev: {cell.playbookPosition.formattedReviewDate}</span>
                  </div>
                  <p className="mt-2.5 text-xs text-[#0F172A] leading-relaxed">
                    {cell.playbookPosition.standardText}
                  </p>
                  <div className="mt-3 pt-2 border-t border-[#E2E8F0] text-[11px] font-mono text-[#64748B]">
                    Dono da tese: {cell.playbookPosition.owner}
                  </div>
                </div>

                {/* Card 2: Norma */}
                <div
                  onClick={() => setSelectedEvidence('NORMA')}
                  className={`p-4 border transition-colors cursor-pointer ${
                    selectedEvidence === 'NORMA'
                      ? 'border-[#0A192F] bg-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono text-[#64748B]">
                    <span className="flex items-center gap-1.5 font-semibold text-[#1E3A8A]">
                      <Scale className="w-3.5 h-3.5" />
                      {cell.linkedNorm.code}
                    </span>
                    <span>Vigência: {cell.linkedNorm.formattedDate}</span>
                  </div>
                  <p className="mt-2.5 text-xs text-[#0F172A] leading-relaxed">
                    {state.lei14905Active || cell.linkedNorm.id !== 'NORM_406'
                      ? cell.linkedNorm.currentText
                      : cell.linkedNorm.previousText}
                  </p>
                  <div className="mt-3 pt-2 border-t border-[#E2E8F0] text-[11px] font-mono text-[#64748B]">
                    Fonte: {cell.linkedNorm.title}
                  </div>
                </div>
              </div>

              {/* Card 3: Exception Card if present */}
              {cell.linkedException && (
                <div className="p-4 border border-[#FDE68A] bg-[#FFFBEB] space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-[#92400E]">
                    <span className="flex items-center gap-1.5 font-semibold">
                      {cell.linkedException.channel === 'WHATSAPP' ? (
                        <MessageSquare className="w-3.5 h-3.5" />
                      ) : (
                        <Mail className="w-3.5 h-3.5" />
                      )}
                      {cell.linkedException.code} • Capturado em {cell.linkedException.capturedAt}
                    </span>
                    <span>Validade: {cell.linkedException.formattedValidUntil}</span>
                  </div>
                  <blockquote className="p-2.5 bg-white border border-[#FDE68A] text-xs italic text-[#0F172A]">
                    "{cell.linkedException.messageQuote}"
                  </blockquote>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#92400E]">
                    <span>Autorizador: {cell.linkedException.owner}</span>
                    <span>Escopo: Apenas {cell.linkedException.targetClient}</span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'AGENTE_IA' && (
          <>
            {/* Expander: Ver Contexto Enviado à IA */}
            <div className="border border-[#E2E8F0] bg-[#F8FAFC]">
              <button
                type="button"
                onClick={() => setShowContextJson(!showContextJson)}
                aria-expanded={showContextJson}
                className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-mono text-[#0A192F] hover:bg-[#E2E8F0]/30 transition-colors cursor-pointer"
              >
                <span className="font-semibold">
                  Ver Contexto Enviado à IA (Filtro Pré-IA: {activeProfile.shortRole})
                </span>
                <span className="flex items-center gap-1.5 text-[#1E3A8A]">
                  <span>{showContextJson ? 'Ocultar JSON' : 'Inspecionar JSON'}</span>
                  {showContextJson ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
              {showContextJson && (
                <div className="p-4 border-t border-[#E2E8F0] bg-[#0A192F] text-[#F8FAFC] max-h-48 overflow-y-auto overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-[#A7F3D0]">
                    <span>✓ Zero Alucinação • Escopo RBAC Aplicado Antes do Prompt</span>
                    <span>Perfil: {activeProfile.id}</span>
                  </div>
                  <pre className="text-[11px] font-mono leading-relaxed">
                    {JSON.stringify(aiContextPayload, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Parecer da IA */}
            <div className="border border-[#E2E8F0] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-editorial font-semibold text-[#0A192F]">
                  Parecer Fundamentado do Agente
                </h3>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {cell.aiCitations.map((cit) => (
                    <span
                      key={cit}
                      className="px-2 py-0.5 bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-mono text-[#1E3A8A]"
                    >
                      [{cit}]
                    </span>
                  ))}
                </div>
              </div>
              <p className="text-xs text-[#0F172A] leading-relaxed">{cell.aiAnalysis}</p>
            </div>

            {/* Visual Diff Block (Antes vs. Depois) */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-editorial font-semibold text-[#0A192F]">
                Proposta de Redação Contratual (Diff Auditável)
              </h3>
              <div className="border border-[#FECACA] bg-[#FEF2F2] p-3.5 space-y-1">
                <div className="text-[11px] font-mono font-semibold text-[#991B1B]">
                  — REDAÇÃO ANTERIOR / EM REVISÃO
                </div>
                <p className="text-xs text-[#991B1B] line-through leading-relaxed">
                  {cell.beforeText}
                </p>
              </div>
              <div className="border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 space-y-1">
                <div className="text-[11px] font-mono font-semibold text-[#065F46]">
                  + REDAÇÃO RECOMENDADA PELA GOVERNANÇA
                </div>
                <p className="text-xs text-[#065F46] leading-relaxed font-medium">
                  {cell.afterText}
                </p>
              </div>
            </div>
          </>
        )}

        {activeTab === 'GRAFO_IMPACTO' && (
          <div className="space-y-5">
            <div className="border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#0A192F]">
                <GitBranch className="w-4 h-4 text-[#1E3A8A]" />
                <span>Cadeia de Dependência Temporal</span>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Mapeamento determinístico entre a fonte normativa primária, a tese do Playbook, as exceções no cofre e as minutas ativas.
              </p>
            </div>

            {/* Visual Connected Node Chain */}
            <div className="border border-[#E2E8F0] bg-white p-5 space-y-4">
              {/* Node 1: Norma */}
              <div className="p-3.5 border border-[#1E3A8A]/40 bg-[#F8FAFC] flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-[#1E3A8A] font-semibold">
                    NÓ PRIMÁRIO • FONTE NORMATIVA
                  </div>
                  <div className="text-sm font-editorial font-semibold text-[#0A192F]">
                    [{cell.dependencyNodes.normNode}] — {cell.linkedNorm.title}
                  </div>
                </div>
                <span className="text-xs font-mono text-[#64748B]">
                  Vigência: {cell.linkedNorm.formattedDate}
                </span>
              </div>

              <div className="flex justify-center">
                <div className="h-5 w-px bg-[#0A192F]" />
              </div>

              {/* Node 2: Playbook */}
              <div className="p-3.5 border border-[#0A192F] bg-white flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-[#64748B]">
                    NÓ INTERMEDIÁRIO • TESE DO ESCRITÓRIO
                  </div>
                  <div className="text-sm font-editorial font-semibold text-[#0A192F]">
                    [{cell.dependencyNodes.playbookNode}]
                  </div>
                </div>
                <span className="text-xs font-mono text-[#64748B]">
                  Revisão: {cell.playbookPosition.formattedReviewDate}
                </span>
              </div>

              <div className="flex justify-center">
                <div className="h-5 w-px bg-[#0A192F]" />
              </div>

              {/* Node 3: Downstream Dependents */}
              <div className="space-y-2">
                <div className="text-[11px] font-mono text-[#64748B] uppercase">
                  Impacto Rastreado nas Pontas (Contratos & Exceções):
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {cell.dependencyNodes.exceptionNode && (
                    <div className="p-3 border border-[#FDE68A] bg-[#FFFBEB] flex items-center justify-between text-xs font-mono text-[#92400E]">
                      <span>Exceção Vinculada: [{cell.dependencyNodes.exceptionNode}]</span>
                      <span>Exceções aprovadas</span>
                    </div>
                  )}
                  {cell.dependencyNodes.affectedContracts.map((contractName) => (
                    <div
                      key={contractName}
                      className={`p-3 border flex items-center justify-between text-xs font-mono ${statusStyles[cell.status]}`}
                    >
                      <span className="font-semibold">[{contractName}]</span>
                      <span>Status: {cell.badgeText}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Action Footer by Profile */}
      <div className="p-5 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
          <span>Perfil Ativo: {activeProfile.name} ({activeProfile.shortRole})</span>
          <span>Alçada: {activeProfile.canApprovePlaybook ? 'Aprovador Global' : 'Restrita'}</span>
        </div>

        {activeProfile.canApprovePlaybook ? (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onApprovePlaybook(cell.playbookPosition.id, cell)}
              className="w-full py-3 px-4 bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 text-[#A7F3D0]" />
              <span>Confirmar Atualização & Revalidar Matriz</span>
            </button>
            {isPlaybookAlreadyRevalidated && (
              <button
                type="button"
                onClick={() => onResetPlaybookDate('P01')}
                className="w-full py-2 px-3 bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#64748B] text-xs font-mono flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar Revisão para 01/03/2024 (Repetir Demo)</span>
              </button>
            )}
          </div>
        ) : state.activeRole === 'COMERCIAL' ? (
          <div className="p-3 bg-white border border-[#E2E8F0] text-xs text-[#64748B] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#1E3A8A] shrink-0" />
            <span>
              Perfil Comercial visualiza apenas o semáforo executivo. Aprovação de teses é privativa do Sócio Gestor.
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onEscalateToPartner(cell.playbookPosition.id, cell)}
              className="w-full py-3 px-4 bg-[#1E3A8A] hover:bg-[#0A192F] text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Solicitar Aprovação ao Sócio (Dr. Henrique)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <p className="text-[11px] font-mono text-[#64748B] text-center">
              Alçada insuficiente para alterar o Playbook {cell.playbookPosition.code}. A solicitação será registrada na Trilha de Auditoria.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
