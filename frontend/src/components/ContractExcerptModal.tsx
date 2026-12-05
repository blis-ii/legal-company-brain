import React from 'react';
import {
  X,
  Scale,
  BookOpen,
  MessageSquare,
  Mail,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  ChevronRight,
  Sparkles,
  Check,
  Lock,
  ArrowUpRight,
} from 'lucide-react';
import {
  GovernanceState,
  ClauseKey,
  CLAUSE_COLUMNS,
  evaluateCell,
  EvaluatedCell,
  PERSONA_PROFILES,
} from '../engine/governanceEngine';

interface ContractExcerptModalProps {
  isOpen: boolean;
  contractId: string | null;
  focusedClauseKey: ClauseKey;
  state: GovernanceState;
  onClose: () => void;
  onChangeFocusedClause: (clauseKey: ClauseKey) => void;
  onNavigateToRadarClient: (clientName: string, contractId?: string) => void;
  onNavigateToPlaybook: (playbookId: string) => void;
  onNavigateToException: (exceptionId: string) => void;
  onOpenInvestigativeAgent: (contractId: string, presetQuestion?: string) => void;
  onApprovePlaybook: (playbookId: string, cell: EvaluatedCell) => void;
  onEscalateToPartner: (playbookId: string, cell: EvaluatedCell) => void;
}

export const ContractExcerptModal: React.FC<ContractExcerptModalProps> = ({
  isOpen,
  contractId,
  focusedClauseKey,
  state,
  onClose,
  onChangeFocusedClause,
  onNavigateToRadarClient,
  onNavigateToPlaybook,
  onNavigateToException,
  onOpenInvestigativeAgent,
  onApprovePlaybook,
  onEscalateToPartner,
}) => {
  if (!isOpen || !contractId) return null;

  const contract = state.contracts.find((c) => c.id === contractId);
  if (!contract) return null;

  const focusedCell = evaluateCell(state, contract.id, focusedClauseKey);
  const focusedDraft = contract.clauses[focusedClauseKey];
  const activeProfile = PERSONA_PROFILES[state.activeRole];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Visualizador de Contrato no Trecho Exato: ${contract.title}`}
      className="fixed inset-0 z-50 bg-[#0A192F]/65 backdrop-blur-xs flex items-center justify-center p-4 md:p-6"
    >
      <div className="bg-[#F4F7FB] rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-[1280px] max-h-[90vh] flex flex-col overflow-hidden">
        {/* Top Bar with Deep-Link Breadcrumbs */}
        <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <nav
              aria-label="Breadcrumb de Deep-Linking"
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#475569]"
            >
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToRadarClient('ALL');
                }}
                className="hover:text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Radar Executivo
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToRadarClient(contract.clientName);
                }}
                className="hover:text-[#1D4ED8] hover:underline cursor-pointer"
              >
                {contract.clientName}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToRadarClient(contract.clientName, contract.id);
                }}
                className="hover:text-[#1D4ED8] hover:underline cursor-pointer"
              >
                {contract.versionLabel}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] font-semibold text-[#1E3A8A]">
                {focusedDraft.clauseNumber} ({focusedCell.clauseTitle})
              </span>
            </nav>
            <h2 className="text-xl font-editorial font-semibold text-[#0A192F]">
              Visualização no Trecho Exato — {contract.title} ({contract.versionLabel})
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInvestigativeAgent(
                  contract.id,
                  `Por que a ${focusedDraft.clauseNumber} (${focusedCell.clauseTitle}) do ${contract.title} exige atenção?`
                );
              }}
              className="px-4 py-2 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1E3A8A] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Ver Linha do Tempo</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Visualizador de Contrato"
              className="p-2 rounded-full text-[#475569] hover:text-[#0A192F] hover:bg-[#E2E8F0]/50 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main 2-Column Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
          {/* Left 7 Cols */}
          <div className="lg:col-span-7 p-6 bg-white space-y-5 overflow-y-auto">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
              <div>
                INSTRUMENTO: <strong className="text-[#0A192F]">{contract.contractType}</strong>
              </div>
              <div>
                PRAZO: <strong className="text-[#B45309]">{contract.renewalNoticeWindow}</strong> · VALOR:{' '}
                <strong className="text-[#0A192F]">{contract.contractValue}</strong>
              </div>
            </div>

            {/* Quick Clause Jump Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-[#E2E8F0]">
              <span className="text-xs font-semibold text-[#475569] mr-1">Ir para trecho:</span>
              {CLAUSE_COLUMNS.map((col) => {
                const cEval = evaluateCell(state, contract.id, col.key);
                const cDraft = contract.clauses[col.key];
                const isFocused = col.key === focusedClauseKey;
                const hasOtherAlert = Boolean(cDraft.otherAlertTrigger);

                return (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => onChangeFocusedClause(col.key)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                      isFocused
                        ? 'bg-[#0A192F] text-white border-[#0A192F]'
                        : cEval.status === 'QUEBRADO'
                        ? 'bg-[#FFE4E6] text-[#BE123C] border-[#FDA4AF]'
                        : cEval.status === 'EXCECAO' || hasOtherAlert
                        ? 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]'
                        : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:text-[#0A192F]'
                    }`}
                  >
                    {col.clauseNumber} ({col.label})
                  </button>
                );
              })}
            </div>

            {/* Contract Clauses rendered in document context */}
            <div className="space-y-4">
              {CLAUSE_COLUMNS.map((col) => {
                const cell = evaluateCell(state, contract.id, col.key);
                const draft = contract.clauses[col.key];
                const isFocused = col.key === focusedClauseKey;
                const otherAlert = draft.otherAlertTrigger;

                let highlightBoxClass = 'border-[#E2E8F0] bg-[#F8FAFC]/60 opacity-80 hover:opacity-100';
                if (isFocused) {
                  if (cell.status === 'QUEBRADO') {
                    highlightBoxClass = 'border-2 border-[#E11D48] bg-[#FFF1F2]/70 shadow-sm opacity-100';
                  } else if (otherAlert) {
                    highlightBoxClass = 'border-2 border-[#4F46E5] bg-[#EEF2FF]/70 shadow-sm opacity-100';
                  } else if (cell.status === 'EXCECAO') {
                    highlightBoxClass = 'border-2 border-[#D97706] bg-[#FFFBEB]/80 shadow-sm opacity-100';
                  } else {
                    highlightBoxClass = 'border-2 border-[#1E3A8A] bg-white shadow-sm opacity-100';
                  }
                }

                return (
                  <div
                    key={col.key}
                    onClick={() => onChangeFocusedClause(col.key)}
                    className={`p-5 rounded-2xl border transition-all cursor-pointer ${highlightBoxClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0A192F]">
                          {draft.clauseNumber.toUpperCase()}
                        </span>
                        <span className="text-sm font-editorial font-semibold text-[#0A192F]">
                          — {cell.playbookPosition.title}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isFocused && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#1E3A8A] text-white text-[10px] font-bold">
                            TRECHO EM FOCO
                          </span>
                        )}
                        {cell.status === 'QUEBRADO' && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[11px] font-bold flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            <span>DESATUALIZADA PELA LEI</span>
                          </span>
                        )}
                        {cell.status === 'EXCECAO' && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-white text-[11px] font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            <span>EXCEÇÃO ({cell.sourceTag})</span>
                          </span>
                        )}
                        {otherAlert && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#4F46E5] text-white text-[11px] font-bold flex items-center gap-1">
                            <FileWarning className="w-3 h-3" />
                            <span>CLÁUSULA OMITIDA / DIVERGENTE</span>
                          </span>
                        )}
                        {cell.status === 'VIGENTE' && !otherAlert && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] border border-[#6EE7B7] text-[11px] font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>VIGENTE</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Clause Text Body */}
                    <div className="mt-3 text-xs text-[#0F172A] leading-relaxed font-serif">
                      {cell.status === 'RESTRITO' ? (
                        <div className="p-3 bg-[#F4F4F5] border border-dashed border-[#D4D4D8] font-mono text-[#52525B]">
                          🔒 Trecho confidencial da {contract.portfolioLabel} ocultado para o perfil {activeProfile.shortRole}.
                        </div>
                      ) : (
                        <p
                          className={
                            cell.status === 'QUEBRADO'
                              ? 'p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] line-through'
                              : 'p-3 bg-white border border-[#E2E8F0]'
                          }
                        >
                          {draft.currentDraftText}
                        </p>
                      )}
                    </div>

                    {/* Specific Visual Highlight for Altered, Excluded, or Exception Clause when focused */}
                    {isFocused && cell.status !== 'RESTRITO' && (
                      <div className="mt-3 space-y-2.5">
                        {cell.status === 'QUEBRADO' && (
                          <div className="p-3.5 bg-[#ECFDF5] border border-[#A7F3D0] space-y-1">
                            <div className="text-[11px] font-mono font-semibold text-[#065F46]">
                              + REDAÇÃO EXIGIDA PELA LEI 14.905/2024 (SUBSTITUIÇÃO RECOMENDADA):
                            </div>
                            <p className="text-xs text-[#065F46] leading-relaxed">
                              {cell.afterText}
                            </p>
                          </div>
                        )}

                        {otherAlert && (
                          <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] space-y-1">
                            <div className="text-[11px] font-mono font-semibold text-[#991B1B]">
                              ! LACUNA / TRECHO EXCLUÍDO OU CONFLITANTE DETECTADO ({otherAlert.sourceLabel}):
                            </div>
                            <p className="text-xs text-[#991B1B] leading-relaxed">
                              {otherAlert.missingOrDivergentText}
                            </p>
                          </div>
                        )}

                        {cell.linkedException && (
                          <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-between text-xs font-mono text-[#92400E]">
                            <span>
                              ✓ Amparado por {cell.linkedException.code} ({cell.linkedException.owner} em {cell.linkedException.capturedAt})
                            </span>
                            <span>Válida até {cell.linkedException.formattedValidUntil}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 5 Cols: Synchronized Side Panel (Verifiable Source + Cross-Links + Profile Action) */}
          <div className="lg:col-span-5 p-6 bg-[#F8FAFC] flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div>
                <div className="text-[11px] font-mono text-[#1E3A8A] font-semibold">
                  PAINEL LATERAL SINCRONIZADO AO TRECHO
                </div>
                <h3 className="mt-0.5 text-lg font-editorial font-semibold text-[#0A192F]">
                  Fonte Verificável & Diagnóstico ({focusedDraft.clauseNumber})
                </h3>
              </div>

              {/* Rule Evaluation Box */}
              <div className="p-4 bg-white border border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-semibold text-[#0A192F]">{focusedCell.ruleId}</span>
                  <span className="text-[#64748B]">{focusedCell.sourceTag}</span>
                </div>
                <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#0F172A]">
                  {focusedCell.ruleExpression}
                </div>
                <div className="text-xs font-mono font-semibold text-[#0A192F]">
                  {focusedCell.ruleResultText}
                </div>
              </div>

              {/* Verifiable Trigger Source Cards (Law + Playbook + Exception) */}
              <div className="space-y-3">
                {/* Norm Card */}
                <div className="p-4 bg-white border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="flex items-center gap-1.5 font-semibold text-[#1E3A8A]">
                      <Scale className="w-3.5 h-3.5" />
                      <span>Norma Base: {focusedCell.linkedNorm.code}</span>
                    </span>
                    <span>Vigência: {focusedCell.linkedNorm.formattedDate}</span>
                  </div>
                  <p className="text-xs text-[#0F172A] leading-relaxed">
                    {focusedCell.linkedNorm.currentText}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateToPlaybook(focusedCell.playbookPosition.id);
                    }}
                    className="pt-1 text-xs font-mono text-[#1E3A8A] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Abrir Norma e Playbook {focusedCell.playbookPosition.code}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Playbook Position Card */}
                <div className="p-4 bg-white border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="flex items-center gap-1.5 font-semibold text-[#0A192F]">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Tese Oficial: Playbook {focusedCell.playbookPosition.code}</span>
                    </span>
                    <span>Rev: {focusedCell.playbookPosition.formattedReviewDate}</span>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {focusedCell.aiAnalysis}
                  </p>
                </div>

                {/* Exception Card if applicable */}
                {focusedCell.linkedException && (
                  <div className="p-4 bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono text-[#92400E]">
                      <span className="flex items-center gap-1.5 font-semibold">
                        {focusedCell.linkedException.channel === 'WHATSAPP' ? (
                          <MessageSquare className="w-3.5 h-3.5" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                        <span>Evidência Capturada: {focusedCell.linkedException.code}</span>
                      </span>
                      <span>{focusedCell.linkedException.capturedAt}</span>
                    </div>
                    <blockquote className="p-2.5 bg-white border border-[#FDE68A] text-xs italic text-[#0F172A]">
                      "{focusedCell.linkedException.messageQuote}"
                    </blockquote>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateToException(focusedCell.linkedException!.id);
                      }}
                      className="text-xs font-mono text-[#92400E] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Ver ficha em Exceções aprovadas</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Profile-Aware Action Footer */}
            <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                <span>Perfil Logado: {activeProfile.name} ({activeProfile.shortRole})</span>
                <span>Alçada: {activeProfile.canApprovePlaybook ? 'Sócio Aprovador' : 'Restrita'}</span>
              </div>

              {activeProfile.canApprovePlaybook ? (
                <button
                  type="button"
                  onClick={() => onApprovePlaybook(focusedCell.playbookPosition.id, focusedCell)}
                  className="w-full py-3 px-4 bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4 text-[#A7F3D0]" />
                  <span>Confirmar Atualização da Cláusula & Revalidar Matriz</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onEscalateToPartner(focusedCell.playbookPosition.id, focusedCell)}
                  className="w-full py-3 px-4 bg-[#1E3A8A] hover:bg-[#0A192F] text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Solicitar Aprovação ao Sócio (Dr. Henrique)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
