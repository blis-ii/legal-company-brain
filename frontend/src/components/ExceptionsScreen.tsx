import React from 'react';
import {
  MessageSquare,
  Mail,
  Lock,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FlaskConical,
  ArrowRight,
  CalendarClock,
} from 'lucide-react';
import {
  GovernanceState,
  PERSONA_PROFILES,
  isExceptionVisibleToProfile,
} from '../engine/governanceEngine';

interface ExceptionsScreenProps {
  state: GovernanceState;
  onToggleSimulateExpired: (exceptionId: string) => void;
  onToggleSimulateWrongClient: (exceptionId: string) => void;
  onInspectExceptionInMatrix: (contractId: string, clauseKey: 'MULTA_RESCISORIA' | 'LIMITE_RESP') => void;
  onOpenContractExcerpt: (contractId: string, clauseKey: 'MULTA_RESCISORIA' | 'LIMITE_RESP') => void;
  onNavigateToClientRadar: (clientName: string, contractId: string) => void;
}

export const ExceptionsScreen: React.FC<ExceptionsScreenProps> = ({
  state,
  onToggleSimulateExpired,
  onToggleSimulateWrongClient,
  onInspectExceptionInMatrix,
  onOpenContractExcerpt,
  onNavigateToClientRadar,
}) => {
  const activeProfile = PERSONA_PROFILES[state.activeRole];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-editorial font-semibold text-[#0A192F]">
            Exceções aprovadas
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">Aprovações especiais com prazo de validade e controle de vencimento.</p>
        </div>
        <div className="px-3.5 py-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">
          Visão filtrada para: <strong className="font-semibold">{activeProfile.name}</strong> ({activeProfile.shortRole})
        </div>
      </div>

      {/* Exception Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {state.exceptions.map((exc) => {
          const isVisible = isExceptionVisibleToProfile(state.activeRole, exc);

          if (!isVisible) {
            return (
              <div
                key={exc.id}
                className="bg-[#F1F5F9] rounded-2xl border border-dashed border-[#94A3B8] p-6 flex flex-col justify-between space-y-5"
              >
                <div className="flex items-center justify-between text-xs text-[#475569]">
                  <span className="flex items-center gap-1.5 font-semibold text-[#0A192F]">
                    <Lock className="w-4 h-4 text-[#1E3A8A]" />
                    <span>ACORDO CONFIDENCIAL • {exc.code}</span>
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white border border-[#CBD5E1] text-[11px] font-semibold text-[#334155]">
                    RESTRITO AO SÓCIO
                  </span>
                </div>

                <div className="p-5 rounded-xl bg-white/90 border border-[#CBD5E1] space-y-2">
                  <div className="text-sm font-editorial font-semibold text-[#0A192F] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#475569] shrink-0" />
                    <span>
                      Exceção confidencial — Carteira {exc.targetClient}. Oculta para o seu perfil.
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    O perfil <strong>{activeProfile.name} ({activeProfile.roleLabel})</strong> possui acesso apenas a{' '}
                    <strong>{activeProfile.allowedClients.join(', ')}</strong>. Esta aprovação especial nunca entra nas respostas do assistente para o seu usuário.
                  </p>
                </div>

                <div className="pt-3 border-t border-[#CBD5E1] flex items-center justify-between text-[11px] text-[#475569]">
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#CBD5E1] font-medium">
                    Proteção de Sigilo Ativa
                  </span>
                  <span>Alterne para Sócio Gestor no topo para visualizar</span>
                </div>
              </div>
            );
          }

          const isBroken = Boolean(exc.simulatedExpired || exc.simulatedWrongClient);

          return (
            <div
              key={exc.id}
              className={`bg-white rounded-2xl border p-6 flex flex-col justify-between space-y-5 shadow-sm ${
                isBroken
                  ? 'border-[#FDA4AF] border-l-4 border-l-[#E11D48]'
                  : exc.daysUntilExpiration <= 15
                  ? 'border-[#FCD34D] border-l-4 border-l-[#F59E0B]'
                  : 'border-[#E2E8F0]'
              }`}
            >
              {/* Top Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] flex items-center gap-1.5 font-semibold">
                      {exc.channel === 'WHATSAPP' ? (
                        <MessageSquare className="w-3.5 h-3.5 text-[#047857]" />
                      ) : (
                        <Mail className="w-3.5 h-3.5 text-[#1E3A8A]" />
                      )}
                      {exc.code}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#334155] font-medium">
                      Diretriz #{exc.playbookId}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-editorial font-semibold text-[#0A192F]">
                    {exc.exceptionRuleSummary}
                  </h2>
                </div>

                {isBroken ? (
                  <span className="px-3 py-1 rounded-full bg-[#E11D48] text-white text-xs font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>
                      {exc.simulatedExpired ? 'PRAZO VENCIDO • BLOQUEADA' : 'CLIENTE NÃO AUTORIZADO'}
                    </span>
                  </span>
                ) : exc.id === 'EXC_WPP_42' ? (
                  <span className="px-3 py-1 rounded-full bg-[#D97706] text-white text-xs font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>VENCE EM {exc.daysUntilExpiration} DIAS • ATENÇÃO</span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#6EE7B7] text-xs font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>EM DIA • VENCE EM {exc.daysUntilExpiration} DIAS</span>
                  </span>
                )}
              </div>

              {/* Verifiable Origin (WhatsApp / Email Miniature) */}
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#475569]">
                  <span className="font-semibold text-[#0A192F]">
                    {exc.channel === 'WHATSAPP'
                      ? 'Mensagem de WhatsApp Verificada'
                      : exc.channel === 'DECISAO_SOCIO'
                      ? 'Aprovação Direta no Painel'
                      : 'E-mail Arquivado'}{' '}
                    • {exc.sender} ({exc.senderRole})
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px]">
                    {exc.capturedAt}
                  </span>
                </div>
                <blockquote className="text-xs italic text-[#1E293B] leading-relaxed border-t border-[#E2E8F0] pt-2">
                  "{exc.messageQuote}"
                </blockquote>
              </div>

              {/* Structured Metadata Grid (With Clickable Interlinked Nodes & Strong Deadline Focus) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
                <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FCD34D]">
                  <div className="text-[10px] font-semibold text-[#B45309] uppercase">
                    PRAZO DE VALIDADE
                  </div>
                  <div
                    className={`mt-0.5 font-semibold tabular-nums ${
                      exc.simulatedExpired ? 'text-[#E11D48]' : 'text-[#92400E]'
                    }`}
                  >
                    {exc.simulatedExpired ? '15/01/2024 (Vencida)' : `Até ${exc.formattedValidUntil}`}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="text-[10px] font-semibold text-[#64748B]">APROVADO POR</div>
                  <div className="mt-0.5 font-semibold text-[#0A192F]">{exc.owner}</div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateToClientRadar(exc.targetClient, exc.targetContractId)}
                  className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#1E3A8A] text-left transition-colors cursor-pointer"
                >
                  <div className="text-[10px] font-semibold text-[#64748B]">CLIENTE AUTORIZADO ↗</div>
                  <div
                    className={`mt-0.5 font-semibold underline ${
                      exc.simulatedWrongClient ? 'text-[#E11D48]' : 'text-[#1E3A8A]'
                    }`}
                  >
                    {exc.simulatedWrongClient
                      ? 'Tentativa: Cliente Gama'
                      : `Apenas ${exc.targetClient}`}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenContractExcerpt(
                      exc.targetContractId,
                      exc.clauseKey === 'MULTA_RESCISORIA' ? 'MULTA_RESCISORIA' : 'LIMITE_RESP'
                    )
                  }
                  className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0A192F] text-left transition-colors cursor-pointer"
                >
                  <div className="text-[10px] font-semibold text-[#64748B]">CLÁUSULA NO CONTRATO ↗</div>
                  <div className="mt-0.5 font-semibold text-[#0A192F] underline">
                    {exc.clauseKey === 'MULTA_RESCISORIA' ? 'Cláusula 14.1 (Multa)' : 'Cláusula 16.3 (Cap)'}
                  </div>
                </button>
              </div>

              {/* Direct Deep-Link Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() =>
                    onOpenContractExcerpt(
                      exc.targetContractId,
                      exc.clauseKey === 'MULTA_RESCISORIA' ? 'MULTA_RESCISORIA' : 'LIMITE_RESP'
                    )
                  }
                  className="px-4 py-2 rounded-full bg-[#0A192F] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#1E3A8A] transition-colors cursor-pointer"
                >
                  <span>Abrir Cláusula no Contrato</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onInspectExceptionInMatrix(
                      exc.targetContractId,
                      exc.clauseKey === 'MULTA_RESCISORIA' ? 'MULTA_RESCISORIA' : 'LIMITE_RESP'
                    )
                  }
                  className="px-3.5 py-1.5 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1E3A8A] transition-colors cursor-pointer"
                >
                  Ver na Situação dos contratos →
                </button>
              </div>

              {/* Quick Simulator for Exception #42 (Client Alpha) */}
              {exc.id === 'EXC_WPP_42' && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#0A192F]">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <FlaskConical className="w-3.5 h-3.5 text-[#1E3A8A]" />
                      <span>Testar Bloqueio Automático de Prazo e Cliente:</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleSimulateExpired(exc.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        exc.simulatedExpired
                          ? 'bg-[#E11D48] text-white border-[#E11D48]'
                          : 'bg-white text-[#0A192F] border-[#CBD5E1] hover:border-[#0A192F]'
                      }`}
                    >
                      {exc.simulatedExpired
                        ? '✓ Prazo Vencido Simulado (Restaurar)'
                        : 'Simular Vencimento do Prazo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSimulateWrongClient(exc.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        exc.simulatedWrongClient
                          ? 'bg-[#E11D48] text-white border-[#E11D48]'
                          : 'bg-white text-[#0A192F] border-[#CBD5E1] hover:border-[#0A192F]'
                      }`}
                    >
                      {exc.simulatedWrongClient
                        ? '✓ Uso em Outro Cliente Simulado (Restaurar)'
                        : 'Simular Uso em Cliente Não Autorizado'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
