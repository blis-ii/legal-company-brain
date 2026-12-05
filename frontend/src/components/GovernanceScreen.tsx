import React, { useState } from 'react';
import {
  Shield,
  Check,
  Lock,
  UserCheck,
  History,
  SlidersHorizontal,
  AlertTriangle,
  EyeOff,
  Eye,
  RefreshCw,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import {
  GovernanceState,
  PERSONA_PROFILES,
  RoleId,
  getActiveCalibration,
  calculateClopperPearsonInterval95,
} from '../engine/governanceEngine';

interface GovernanceScreenProps {
  state: GovernanceState;
  onSelectRole: (role: RoleId) => void;
  onSubmitBlindAudit: (auditoriaId: string, blindReviewerValue: string) => void;
  onTriggerCalibrationEvent: (
    triggerKey: 'troca_modelo_ou_prompt' | 'novo_tipo_contrato'
  ) => void;
  onRunRecalibration: () => void;
}

const ROLE_ORDER: RoleId[] = [
  'SOCIO_APROVADOR',
  'ADVOGADO_SENIOR',
  'ADVOGADO_JUNIOR',
  'COMERCIAL',
];

export const GovernanceScreen: React.FC<GovernanceScreenProps> = ({
  state,
  onSelectRole,
  onSubmitBlindAudit,
  onTriggerCalibrationEvent,
  onRunRecalibration,
}) => {
  const activeProfile = PERSONA_PROFILES[state.activeRole];
  const activeCalibration = getActiveCalibration(state);

  const [selectedBlindOption, setSelectedBlindOption] = useState<Record<string, string>>({});

  // Quarterly evaluation metrics: Tendência estimada vs. Decisão do Sócio
  const totalDecisions = state.decisoes_socio.length;
  const approvedDecisions = state.decisoes_socio.filter(
    (d) => d.decisao === 'aprovar' || d.decisao === 'aprovar_com_prazo'
  ).length;
  const avgPredictedApproval =
    totalDecisions > 0
      ? state.decisoes_socio.reduce((acc, d) => acc + d.chance_aprovacao_prevista, 0) /
        totalDecisions
      : 0;
  const actualInterval = calculateClopperPearsonInterval95(
    approvedDecisions,
    Math.max(1, totalDecisions)
  );

  const anyTriggerActive =
    activeCalibration.triggers_ativos.troca_modelo_ou_prompt ||
    activeCalibration.triggers_ativos.novo_tipo_contrato ||
    activeCalibration.triggers_ativos.limite_200_rotulos ||
    activeCalibration.triggers_ativos.erro_amostral_acima_meta;

  const verifiedAccuracyPct = ((1 - activeCalibration.clopper_pearson_upper_95) * 100).toFixed(1);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-editorial font-semibold text-[#0A192F]">
            Auditoria e qualidade
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Qualidade da leitura automática, revisão por amostragem e perfis de acesso.
          </p>
        </div>
        <div className="px-3.5 py-1.5 rounded-full bg-white border border-[#CBD5E1] text-xs text-[#475569]">
          Clique em qualquer perfil abaixo para alternar a visão em tempo real
        </div>
      </div>

      {/* SECTION 1: PAINEL DE QUALIDADE DA IA (LAYMAN-FRIENDLY) */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-editorial font-semibold text-[#0A192F]">
              <SlidersHorizontal className="w-4 h-4 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
              <span>Padrão de Segurança Ativo ({activeCalibration.n_leituras_avaliadas} cláusulas verificadas pela equipe)</span>
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">Termômetro de Confiança da Leitura Automática</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeProfile.canManageCalibrationAndBlindAudit ? (
              <>
                <button
                  type="button"
                  onClick={() => onTriggerCalibrationEvent('troca_modelo_ou_prompt')}
                  className="px-3.5 py-1.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] hover:border-[#0A192F] text-xs font-medium text-[#0A192F] cursor-pointer"
                >
                  Simular Atualização da IA
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerCalibrationEvent('novo_tipo_contrato')}
                  className="px-3.5 py-1.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] hover:border-[#0A192F] text-xs font-medium text-[#0A192F] cursor-pointer"
                >
                  Simular Novo Modelo de Contrato
                </button>
                <button
                  type="button"
                  onClick={onRunRecalibration}
                  className="px-4 py-1.5 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Atualizar Padrão de Qualidade</span>
                </button>
              </>
            ) : (
              <div className="px-3.5 py-1.5 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-xs text-[#475569] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#1E3A8A]" />
                <span>Ajustes de qualidade exclusivos do Sócio Gestor (Dr. Henrique)</span>
              </div>
            )}
          </div>
        </div>

        {/* Automatic Protection Banner when sample error exceeds threshold */}
        {activeCalibration.protecao_automatica_ativa && (
          <div className="p-4 rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] text-[#9F1239] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase">
                <AlertTriangle className="w-4 h-4 text-[#E11D48]" />
                <span>
                  MODO DE SEGURANÇA MÁXIMA ATIVADO — Exigindo 5 de 5 leituras iguais (100% de consenso)
                </span>
              </div>
              <p className="text-xs leading-relaxed">
                Foi encontrada uma divergência durante o sorteio semanal de qualidade. Por segurança, o sistema passou a exigir unanimidade nas 5 leituras da IA antes de aprovar qualquer cláusula sozinho, até que o Sócio atualize o padrão.
              </p>
            </div>
          </div>
        )}

        {/* Layman-Friendly Quality Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[11px] font-semibold uppercase text-[#475569]">
              PRECISÃO VERIFICADA DA IA
            </div>
            <div className="mt-1 text-2xl font-editorial font-semibold text-[#047857] tabular-nums">
              {verifiedAccuracyPct}% de acerto
            </div>
            <div className="mt-1 text-[11px] text-[#475569]">
              {activeCalibration.n_erros === 0
                ? `Zero falhas em ${activeCalibration.n_leituras_avaliadas} revisões`
                : `${activeCalibration.n_erros} divergência(s) em ${activeCalibration.n_leituras_avaliadas} revisões`}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[11px] font-semibold uppercase text-[#475569]">
              CONSENSO EXIGIDO PARA APROVAR SOZINHO
            </div>
            <div className="mt-1 text-2xl font-editorial font-semibold text-[#0A192F] tabular-nums">
              {Math.round(activeCalibration.limite_concordancia * 5)} de 5 leituras iguais
            </div>
            <div className="mt-1 text-[11px] text-[#475569]">
              Cláusulas críticas (LGPD) exigem 5 de 5
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[11px] font-semibold uppercase text-[#475569]">
              CLÁUSULAS LIDAS SEM PRECISAR DE HUMANO
            </div>
            <div className="mt-1 text-2xl font-editorial font-semibold text-[#1E3A8A] tabular-nums">
              {(activeCalibration.taxa_aceite_auto * 100).toFixed(0)}% automáticas
            </div>
            <div className="mt-1 text-[11px] text-[#475569]">
              Restante vai para Conferência Humana Simples
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[11px] font-semibold uppercase text-[#475569]">
              META PARA PRÓXIMA ATUALIZAÇÃO DA IA
            </div>
            <div className="mt-1 text-2xl font-editorial font-semibold text-[#0A192F] tabular-nums">
              {activeCalibration.rotulos_desde_calibracao} / 200 revisões
            </div>
            <div className="mt-2 w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all ${
                  activeCalibration.rotulos_desde_calibracao >= 200
                    ? 'bg-[#D97706]'
                    : 'bg-[#1E3A8A]'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    (activeCalibration.rotulos_desde_calibracao / 200) * 100
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* 4 Recalibration Checkpoints in Plain Language */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div
            className={`p-4 rounded-xl border ${
              activeCalibration.triggers_ativos.troca_modelo_ou_prompt
                ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                : 'bg-white border-[#E2E8F0] text-[#475569]'
            }`}
          >
            <div className="font-semibold text-[#0A192F]">
              1. Atualização de Versão da IA
            </div>
            <div className="mt-1.5">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  activeCalibration.triggers_ativos.troca_modelo_ou_prompt
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#ECFDF5] text-[#047857]'
                }`}
              >
                {activeCalibration.triggers_ativos.troca_modelo_ou_prompt
                  ? 'Revisão Recomendada'
                  : 'Em Dia · Versão Estável'}
              </span>
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              activeCalibration.triggers_ativos.novo_tipo_contrato
                ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                : 'bg-white border-[#E2E8F0] text-[#475569]'
            }`}
          >
            <div className="font-semibold text-[#0A192F]">
              2. Novo Tipo de Contrato no Escritório
            </div>
            <div className="mt-1.5">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  activeCalibration.triggers_ativos.novo_tipo_contrato
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#ECFDF5] text-[#047857]'
                }`}
              >
                {activeCalibration.triggers_ativos.novo_tipo_contrato
                  ? 'Novo Modelo Detectado'
                  : 'Coberto (MSA / SaaS)'}
              </span>
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              activeCalibration.triggers_ativos.limite_200_rotulos
                ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                : 'bg-white border-[#E2E8F0] text-[#475569]'
            }`}
          >
            <div className="font-semibold text-[#0A192F]">
              3. Ciclo de 200 Conferências da Equipe
            </div>
            <div className="mt-1.5">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  activeCalibration.triggers_ativos.limite_200_rotulos
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#EFF6FF] text-[#1E3A8A]'
                }`}
              >
                {activeCalibration.triggers_ativos.limite_200_rotulos
                  ? '200 Revisões Atingidas!'
                  : `Faltam ${Math.max(0, 200 - activeCalibration.rotulos_desde_calibracao)} conferência(s)`}
              </span>
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              activeCalibration.triggers_ativos.erro_amostral_acima_meta
                ? 'bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]'
                : 'bg-white border-[#E2E8F0] text-[#475569]'
            }`}
          >
            <div className="font-semibold text-[#0A192F]">
              4. Sorteio Semanal de Qualidade
            </div>
            <div className="mt-1.5">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  activeCalibration.triggers_ativos.erro_amostral_acima_meta
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-[#ECFDF5] text-[#047857]'
                }`}
              >
                {activeCalibration.triggers_ativos.erro_amostral_acima_meta
                  ? 'Segurança Máxima (5/5) Ativa'
                  : '100% Dentro da Meta'}
              </span>
            </div>
          </div>
        </div>

        {anyTriggerActive && (
          <div className="px-4 py-2.5 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] text-xs font-medium text-[#92400E]">
            ⚡ Há um aviso de atualização de qualidade ativo. O Sócio Gestor pode clicar em <strong>"Atualizar Padrão de Qualidade"</strong> acima para renovar o ciclo de segurança.
          </div>
        )}
      </div>

      {/* SECTION 2: REVISÃO DE QUALIDADE ÀS CEGAS (SORTEIO SEMANAL DE SEGURANÇA) */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-editorial font-semibold text-[#0A192F]">
              <EyeOff className="w-4 h-4 shrink-0 text-[#4F46E5]" aria-hidden="true" />
              <span>Teste de Qualidade às Cegas — Garantia Contra Erros Ocultos da IA</span>
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">Auditoria por Sorteio Semanal (5% das Cláusulas Automáticas)</p>
            <p className="text-xs text-[#475569]">
              Para ter certeza de que a IA não errou, o advogado lê o trecho original sem ver a resposta do sistema e marca sua conclusão. Depois, o sistema compara as duas respostas.
            </p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-semibold text-[#4F46E5] shrink-0">
            {state.auditorias_amostrais.filter((a) => a.status_auditoria === 'PENDENTE_CEGO').length}{' '}
            teste(s) pendente(s)
          </span>
        </div>

        <div className="divide-y divide-[#E2E8F0]">
          {state.auditorias_amostrais.map((aud) => {
            const currentOption =
              selectedBlindOption[aud.auditoria_id] || aud.opcoes_padrao_revisor[0];

            return (
              <div key={aud.auditoria_id} className="py-5 first:pt-0 last:pb-0 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-[#F1F5F9] text-[#0A192F] font-semibold">
                      Sorteio {aud.semana_ref}
                    </span>
                    <span className="font-semibold text-[#0A192F]">
                      {aud.contrato_titulo} › {aud.clausula_numero}
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full font-semibold ${
                      aud.status_auditoria === 'PENDENTE_CEGO'
                        ? 'bg-[#D97706] text-white'
                        : aud.erro_detectado
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#ECFDF5] text-[#047857] border border-[#6EE7B7]'
                    }`}
                  >
                    {aud.status_auditoria === 'PENDENTE_CEGO'
                      ? 'AGUARDANDO CONFERÊNCIA ÀS CEGAS'
                      : aud.erro_detectado
                      ? 'DIVERGÊNCIA DETECTADA • PROTEÇÃO ATIVADA'
                      : 'CONFERIDO • IA ACERTOU 100%'}
                  </span>
                </div>

                {/* Original Document Excerpt */}
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-serif text-xs text-[#1E293B] leading-relaxed">
                  <strong>Trecho Original do Contrato:</strong> “{aud.trecho_documento}”
                </div>

                {aud.status_auditoria === 'PENDENTE_CEGO' ? (
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#0A192F] font-semibold">
                        Qual é a regra correta segundo o texto acima? (A resposta da IA está oculta para não influenciar):
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#4F46E5] font-semibold flex items-center gap-1">
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Resposta da IA Oculta</span>
                      </span>
                    </div>

                    <div className="space-y-2">
                      {aud.opcoes_padrao_revisor.map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                            currentOption === opt
                              ? 'bg-[#EFF6FF] border-[#1E3A8A] font-semibold text-[#0A192F]'
                              : 'bg-white border-[#E2E8F0] text-[#334155] hover:border-[#94A3B8]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`blind_${aud.auditoria_id}`}
                            checked={currentOption === opt}
                            onChange={() =>
                              setSelectedBlindOption((prev) => ({
                                ...prev,
                                [aud.auditoria_id]: opt,
                              }))
                            }
                            className="accent-[#1E3A8A]"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>

                    <div className="flex justify-end">
                      {activeProfile.canManageCalibrationAndBlindAudit ? (
                        <button
                          type="button"
                          onClick={() => onSubmitBlindAudit(aud.auditoria_id, currentOption)}
                          className="px-5 py-2 rounded-full bg-[#0A192F] hover:bg-[#1E3A8A] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Confirmar Minha Leitura &amp; Comparar com a IA
                        </button>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-[#F1F5F9] text-xs text-[#475569]">
                          🔒 Somente o Sócio Gestor pode concluir o teste de qualidade
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] flex items-center gap-1 uppercase">
                        <Eye className="w-3.5 h-3.5 text-[#1E3A8A]" />
                        <span>O QUE A IA HAVIA ENTENDIDO SOZINHA:</span>
                      </div>
                      <div className="mt-1 font-semibold text-[#0A192F]">
                        {aud.valor_aceito_auto}
                      </div>
                    </div>
                    <div
                      className={`p-4 rounded-xl border ${
                        aud.erro_detectado
                          ? 'bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]'
                          : 'bg-[#ECFDF5] border-[#6EE7B7] text-[#047857]'
                      }`}
                    >
                      <div className="text-[10px] font-semibold uppercase">
                        O QUE O REVISOR HUMANO MARCOU ({aud.revisor_id} • {aud.timestamp}):
                      </div>
                      <div className="mt-1 font-semibold">{aud.valor_revisor_cego}</div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: HISTÓRICO DE DECISÕES DO SÓCIO (TENDÊNCIA VS. DECISÃO REAL) */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-editorial font-semibold text-[#0A192F]">
              <BarChart3 className="w-4 h-4 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
              <span>Tendência Estimada pelo Histórico vs. Decisões Reais do Sócio</span>
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">Alinhamento com o Critério do Sócio Gestor</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="px-4 py-2 rounded-full bg-[#EFF6FF] border border-[#BFDBFE]">
              <span className="text-[#1E3A8A]">Tendência Média Estimada: </span>
              <strong className="text-[#0A192F] tabular-nums">
                {(avgPredictedApproval * 100).toFixed(0)}% de aprovação
              </strong>
            </div>
            <div className="px-4 py-2 rounded-full bg-[#ECFDF5] border border-[#6EE7B7]">
              <span className="text-[#047857]">Aprovações Reais do Sócio: </span>
              <strong className="text-[#047857] tabular-nums">
                {(actualInterval.rate * 100).toFixed(0)}% ({approvedDecisions} de {totalDecisions})
              </strong>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                <th className="py-3 px-4">Protocolo</th>
                <th className="py-3 px-4">Cliente &amp; Contrato</th>
                <th className="py-3 px-4">Diretriz &amp; Valor</th>
                <th className="py-3 px-4">Tendência Histórica</th>
                <th className="py-3 px-4">Decisão do Sócio</th>
                <th className="py-3 px-4">Prazo de Validade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {state.decisoes_socio.map((dec) => (
                <tr key={dec.decisao_id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3.5 px-4 font-mono font-semibold text-[#0A192F]">
                    {dec.decisao_id}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-[#1E293B]">
                    {dec.cliente_id} › {dec.contrato_titulo}
                  </td>
                  <td className="py-3.5 px-4 text-[#475569]">
                    #{dec.posicao_playbook_id} · {dec.valor_contrato} ({dec.categoria_fornecedor})
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] font-semibold tabular-nums">
                      {(dec.chance_aprovacao_prevista * 100).toFixed(0)}% favorável
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                        dec.decisao === 'recusar'
                          ? 'bg-[#FFF1F2] text-[#BE123C] border border-[#FDA4AF]'
                          : 'bg-[#ECFDF5] text-[#047857] border border-[#6EE7B7]'
                      }`}
                    >
                      {dec.decisao === 'aprovar_com_prazo'
                        ? 'APROVADO COM PRAZO'
                        : dec.decisao.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[#475569] font-medium">
                    {dec.data_validade ? `Válida até ${dec.data_validade} · ` : ''}
                    {dec.timestamp}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 4: ACCOUNT PROFILE MATRIX (RBAC) */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1E3A8A]" />
            <h2 className="text-base font-editorial font-semibold text-[#0A192F]">
              Níveis de Acesso da Equipe — Nogueira, Bastos &amp; Associados
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1E3A8A] text-xs font-semibold">
            Permissões por Carteira &amp; Alçada
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]/60 text-xs font-semibold text-[#475569]">
                <th className="py-3.5 px-5 border-r border-[#E2E8F0] whitespace-nowrap">
                  Profissional &amp; Cargo
                </th>
                <th className="py-3.5 px-4 border-r border-[#E2E8F0] whitespace-nowrap">
                  Clientes Autorizados
                </th>
                <th className="py-3.5 px-3 text-center border-r border-[#E2E8F0] whitespace-nowrap">
                  Conferir Leituras da IA
                </th>
                <th className="py-3.5 px-3 text-center border-r border-[#E2E8F0] whitespace-nowrap">
                  Gerenciar Alertas
                </th>
                <th className="py-3.5 px-3 text-center border-r border-[#E2E8F0] whitespace-nowrap">
                  Aprovar Exceções
                </th>
                <th className="py-3.5 px-3 text-center whitespace-nowrap">Simular Visão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {ROLE_ORDER.map((roleId) => {
                const p = PERSONA_PROFILES[roleId];
                const isActive = state.activeRole === roleId;

                return (
                  <tr
                    key={roleId}
                    onClick={() => onSelectRole(roleId)}
                    className={`transition-colors cursor-pointer ${
                      isActive ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td className="py-4 px-5 border-r border-[#E2E8F0]">
                      <div className="flex items-center gap-2">
                        <span className="font-editorial font-semibold text-sm text-[#0A192F] whitespace-nowrap">
                          {p.name}
                        </span>
                        {isActive && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#1E3A8A] text-white text-[10px] font-semibold whitespace-nowrap">
                            PERFIL ATIVO
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#475569] whitespace-nowrap">
                        {p.roleLabel}
                      </div>
                    </td>

                    <td className="py-4 px-4 border-r border-[#E2E8F0] font-medium text-[#1E293B] whitespace-nowrap">
                      {p.allowedClients.includes('*')
                        ? 'Todos os Clientes (Alpha, Beta, Gama)'
                        : p.assignedContractIds
                        ? 'Apenas Contrato MSA — Cliente Alpha'
                        : p.allowedClients.join(', ')}
                    </td>

                    <td className="py-4 px-3 text-center border-r border-[#E2E8F0] whitespace-nowrap">
                      {p.canReviewReadings ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#6EE7B7] font-semibold text-[11px] whitespace-nowrap">
                          <Check className="w-3 h-3 shrink-0" /> Liberado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] font-medium text-[11px] whitespace-nowrap">
                          <Lock className="w-3 h-3 shrink-0" /> Bloqueado
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-3 text-center border-r border-[#E2E8F0] whitespace-nowrap">
                      {p.canRegisterCentralEvents ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#6EE7B7] font-semibold text-[11px] whitespace-nowrap">
                          <Check className="w-3 h-3 shrink-0" /> Resolver / Adiar
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] font-medium text-[11px] whitespace-nowrap">
                          <Lock className="w-3 h-3 shrink-0" /> Apenas Consulta
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-3 text-center border-r border-[#E2E8F0] whitespace-nowrap">
                      {p.canDecideExceptionDrafts ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE] font-semibold text-[11px] whitespace-nowrap">
                          <CheckCircle2 className="w-3 h-3 shrink-0" /> Alçada do Sócio
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FCD34D] font-medium text-[11px] whitespace-nowrap">
                          <Lock className="w-3 h-3 shrink-0" /> Requer Sócio
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRole(roleId);
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-[#0A192F] text-white'
                            : 'bg-white border border-[#CBD5E1] text-[#0A192F] hover:border-[#0A192F]'
                        }`}
                      >
                        {isActive ? 'Em Uso' : 'Usar Perfil'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 5: IMMUTABLE AUDIT TRAIL TIMELINE */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#0A192F]" />
            <h2 className="text-base font-editorial font-semibold text-[#0A192F]">
              Histórico Completo de Ações (Registro de Auditoria)
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#F1F5F9] text-xs font-semibold text-[#475569] tabular-nums">
            {state.auditLogs.length} registros
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]/50 font-semibold text-[#475569]">
                <th className="py-3 px-4 border-r border-[#E2E8F0] w-[110px]">Horário</th>
                <th className="py-3 px-4 border-r border-[#E2E8F0] w-[220px]">Responsável</th>
                <th className="py-3 px-4 border-r border-[#E2E8F0] w-[190px]">Tipo de Ação</th>
                <th className="py-3 px-4 border-r border-[#E2E8F0]">Resumo da Ação</th>
                <th className="py-3 px-4 w-[130px]">Referência</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {state.auditLogs.map((log) => {
                const badgeStyle =
                  log.severity === 'CRITICAL'
                    ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]'
                    : log.severity === 'WARNING'
                    ? 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]'
                    : log.severity === 'SUCCESS'
                    ? 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]'
                    : 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]';

                return (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 border-r border-[#E2E8F0] font-mono tabular-nums text-[#64748B]">
                      {log.timestamp}
                    </td>
                    <td className="py-3 px-4 border-r border-[#E2E8F0] font-semibold text-[#0A192F] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" />
                      <span>{log.actor}</span>
                    </td>
                    <td className="py-3 px-4 border-r border-[#E2E8F0]">
                      <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${badgeStyle}`}>
                        {log.eventType}
                      </span>
                    </td>
                    <td className="py-3 px-4 border-r border-[#E2E8F0] text-[#1E293B]">
                      {log.summary}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#1E3A8A] font-semibold">
                      {log.ruleReference}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
