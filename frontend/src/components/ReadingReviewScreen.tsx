import React, { useState, useEffect } from 'react';
import {
  GovernanceState,
  PERSONA_PROFILES,
  EvaluatedCell,
  ClauseKey,
  getPendingReadingReviewsForScope,
  evaluateCell,
  getActiveCalibration,
  CLAUSE_COLUMNS,
} from '../engine/governanceEngine';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  Lock,
  Check,
  BookOpen,
  PenLine,
} from 'lucide-react';

interface ReadingReviewScreenProps {
  state: GovernanceState;
  selectedCellId: string | null;
  onSelectCellId: (cellId: string) => void;
  onConfirmReading: (
    cellId: string,
    valorConfirmado: string,
    chosenRunIndex: number | 'MANUAL',
    hasRuleConflictAfterConfirmation: boolean
  ) => void;
  onOpenExcerptModal: (contractId: string, clauseKey: ClauseKey) => void;
  onNavigateToRadarAlert: (contractId: string, clauseKey: ClauseKey) => void;
}

export const ReadingReviewScreen: React.FC<ReadingReviewScreenProps> = ({
  state,
  selectedCellId,
  onSelectCellId,
  onConfirmReading,
  onOpenExcerptModal,
  onNavigateToRadarAlert,
}) => {
  const profile = PERSONA_PROFILES[state.activeRole];
  const activeCalibration = getActiveCalibration(state);
  const pendingCells = getPendingReadingReviewsForScope(state, 'ALL');

  const confirmedEvaluations: EvaluatedCell[] = [];
  for (const contract of state.contracts) {
    for (const col of CLAUSE_COLUMNS) {
      const ev = evaluateCell(state, contract.id, col.key);
      if (ev.readingRecord.status_leitura === 'confirmado_humano') {
        confirmedEvaluations.push(ev);
      }
    }
  }

  const activeCell: EvaluatedCell | undefined =
    pendingCells.find((c) => c.cellId === selectedCellId) || pendingCells[0];

  const [selectedRunIndex, setSelectedRunIndex] = useState<number | 'MANUAL'>(1);
  const [manualText, setManualText] = useState<string>('');
  const [confirmAsRuleConflict, setConfirmAsRuleConflict] = useState<boolean>(true);
  const [lastConfirmedCellId, setLastConfirmedCellId] = useState<string | null>(null);

  useEffect(() => {
    if (activeCell) {
      setSelectedRunIndex(1);
      setManualText(activeCell.readingRecord.leituras_brutas[0]?.extractedValue || '');
      const contract = state.contracts.find((c) => c.id === activeCell.contractId);
      const draft = contract?.clauses[activeCell.clauseKey];
      setConfirmAsRuleConflict(
        Boolean(
          draft?.otherAlertTrigger ||
            activeCell.readingRecord.hasRuleConflictAfterConfirmation !== false
        )
      );
    }
  }, [activeCell?.cellId]);

  const lastConfirmed = confirmedEvaluations.find((ev) => ev.cellId === lastConfirmedCellId);

  const handleConfirm = () => {
    if (!activeCell || !profile.canReviewReadings) return;
    const chosenValue =
      selectedRunIndex === 'MANUAL'
        ? manualText.trim()
        : activeCell.readingRecord.leituras_brutas.find((r) => r.runIndex === selectedRunIndex)
            ?.extractedValue || activeCell.readingRecord.leituras_brutas[0].extractedValue;

    if (!chosenValue) return;
    setLastConfirmedCellId(activeCell.cellId);
    onConfirmReading(
      activeCell.cellId,
      chosenValue,
      selectedRunIndex,
      confirmAsRuleConflict
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner — Linguagem Simples para Público Leigo */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-editorial text-2xl md:text-3xl font-semibold text-[#0A192F]">
              Leituras a confirmar
            </h1>
            <p className="text-xs text-[#475569] mt-1 max-w-3xl leading-relaxed">
              Nenhuma regra roda sobre leitura com dúvida. Quando o texto de uma cláusula permite mais de uma interpretação nas 5 leituras automáticas, o SPINAL pausa o alerta jurídico e apresenta as opções lado a lado para você confirmar qual leitura vale.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-[#EEF2FF] rounded-2xl border border-[#C7D2FE] px-4 py-2.5">
              <div className="text-[10px] font-bold uppercase text-[#4338CA]">
                Aguardando Conferência
              </div>
              <div className="text-lg font-bold text-[#4338CA] tabular-nums">
                {pendingCells.length} {pendingCells.length === 1 ? 'cláusula' : 'cláusulas'}
              </div>
            </div>
            <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] px-4 py-2.5">
              <div className="text-[10px] font-bold uppercase text-[#475569]">
                Cláusulas Conferidas
              </div>
              <div className="text-lg font-bold text-[#0A192F] tabular-nums">
                {activeCalibration.rotulos_desde_calibracao} / 200
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Immediate Post-Confirmation Feedback Banner */}
      {lastConfirmed && (
        <div
          className={`rounded-2xl border p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 ${
            lastConfirmed.status === 'VIGENTE'
              ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#047857]'
              : 'bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              {lastConfirmed.status === 'VIGENTE' ? (
                <CheckCircle2 className="w-4 h-4 text-[#047857]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#E11D48]" />
              )}
              <span>Leitura Confirmada pelo Advogado → Regra do Contrato Atualizada!</span>
            </div>
            <div className="text-sm font-editorial font-semibold">
              {lastConfirmed.clientName} › {lastConfirmed.contractTitle} ({lastConfirmed.clauseNumber}):{' '}
              <span className="underline">
                {lastConfirmed.status === 'VIGENTE'
                  ? 'EM DIA / VIGENTE (🟢) — Nenhum alerta necessário'
                  : `ALERTA GERADO NA CENTRAL (${lastConfirmed.badgeText})`}
              </span>
            </div>
            <p className="text-xs opacity-90">
              Leitura escolhida:{' '}
              <span className="font-semibold">
                "{lastConfirmed.readingRecord.valor_final}"
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenExcerptModal(lastConfirmed.contractId, lastConfirmed.clauseKey)
              }
              className="px-3.5 py-2 rounded-full text-xs font-semibold bg-white border border-current hover:opacity-90 transition-opacity cursor-pointer"
            >
              Ver Cláusula
            </button>
            <button
              type="button"
              onClick={() =>
                onNavigateToRadarAlert(lastConfirmed.contractId, lastConfirmed.clauseKey)
              }
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#0A192F] text-white hover:bg-[#1E3A8A] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>Ir para Central de Alertas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Queue Selector Pill Tabs */}
      {pendingCells.length > 0 ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <span className="text-xs font-semibold text-[#475569] mr-2">
              Escolha a cláusula para conferir:
            </span>
            {pendingCells.map((cell) => {
              const isSelected = activeCell?.cellId === cell.cellId;
              const agreeing = Math.round(cell.readingRecord.concordancia * 5);
              return (
                <button
                  key={cell.cellId}
                  type="button"
                  onClick={() => onSelectCellId(cell.cellId)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A192F] text-white border-[#0A192F]'
                      : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#1E3A8A]'
                  }`}
                >
                  <span>{cell.clientName}</span>
                  <span className="opacity-60">·</span>
                  <span>
                    {cell.clauseNumber} ({cell.clauseTitle})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      isSelected
                        ? 'bg-[#4F46E5] text-white'
                        : 'bg-[#EEF2FF] text-[#4338CA]'
                    }`}
                  >
                    {agreeing} de 5 leituras iguais
                  </span>
                </button>
              );
            })}
          </div>

          {/* Split Screen: Left Contract Excerpt | Right 5x Readings Side-by-Side */}
          {activeCell && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Contract Excerpt & Plain-Language Explanation (5 cols) */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                  <div>
                    <h2 className="font-editorial text-xl font-semibold text-[#0A192F]">
                      {activeCell.contractTitle}
                    </h2>
                    <p className="text-xs text-[#475569] mt-0.5">Texto Original do Contrato</p>
                    <div className="text-xs text-[#475569] mt-1">
                      {activeCell.contractVersion} · Cliente: <strong>{activeCell.clientName}</strong> ·{' '}
                      {activeCell.clauseNumber}
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase bg-[#FEF3C7] text-[#B45309] border border-[#FCD34D] shrink-0">
                    PEDE CONFIRMAÇÃO
                  </span>
                </div>

                {/* Simplified Summary Cards */}
                <div className="grid grid-cols-2 gap-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-3.5 text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">
                      CONSENSO DA IA
                    </div>
                    <div className="font-bold text-[#B45309] mt-0.5">
                      {Math.round(activeCell.readingRecord.concordancia * 5)} de 5 leituras concordam
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">
                      META DE SEGURANÇA
                    </div>
                    <div className="font-bold text-[#0A192F] mt-0.5">
                      Mínimo de {Math.round(activeCalibration.limite_concordancia * 5)} de 5 iguais
                    </div>
                  </div>
                </div>

                {/* Clause verbatim text */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                    <span className="flex items-center gap-1.5 text-[#0A192F]">
                      <BookOpen className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      Trecho no Documento ({activeCell.clauseNumber})
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] text-[11px]">
                      Playbook {activeCell.playbookPosition.code}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-serif text-sm leading-relaxed text-[#0F172A]">
                    “{activeCell.beforeText}”
                  </div>
                </div>

                {/* Why the system asks for human confirmation */}
                <div className="p-4 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#3730A3]">
                    <ShieldAlert className="w-4 h-4 text-[#4F46E5]" />
                    <span>Por que o SPINAL pediu sua ajuda aqui?</span>
                  </div>
                  <p className="text-xs text-[#3730A3] leading-relaxed">
                    {state.modo_operacao === 'piloto_sombra' ? (
                      <>
                        Você ativou o modo <strong>100% Revisão Humana</strong>: todas as cláusulas passam pela confirmação do advogado antes de gerar alertas.
                      </>
                    ) : (
                      <>
                        O sistema leu esta cláusula 5 vezes para ter certeza e encontrou uma diferença de interpretação ({Math.round(activeCell.readingRecord.concordancia * 5)} leituras apontaram um sentido e {5 - Math.round(activeCell.readingRecord.concordancia * 5)} apontaram outro). Basta clicar na opção correta ao lado para liberar a análise.
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Right Column: 5 Readings Side-by-Side + Decision Action (7 cols) */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                  <div>
                    <h3 className="font-editorial text-lg font-semibold text-[#0A192F]">
                      Selecione a leitura correta ou ajuste o texto abaixo
                    </h3>
                    <p className="text-xs text-[#475569] mt-0.5">Comparativo das 5 Leituras da Cláusula</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1E3A8A] text-xs font-semibold">
                    Clique em uma opção
                  </span>
                </div>

                {/* 5 Runs List */}
                <div className="space-y-2.5">
                  {activeCell.readingRecord.leituras_brutas.map((run) => {
                    const isPicked = selectedRunIndex === run.runIndex;
                    return (
                      <div
                        key={run.runIndex}
                        onClick={() => {
                          setSelectedRunIndex(run.runIndex);
                          setManualText(run.extractedValue);
                        }}
                        className={`p-4 rounded-xl border cursor-pointer transition-all ${
                          isPicked
                            ? 'bg-[#EFF6FF]/60 border-[#1D4ED8] ring-2 ring-[#1D4ED8]/30'
                            : 'bg-white border-[#E2E8F0] hover:border-[#94A3B8]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                                isPicked
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-[#F1F5F9] text-[#0A192F]'
                              }`}
                            >
                              {run.runIndex}
                            </span>
                            <span className="text-xs font-bold text-[#0A192F]">
                              Opção de Leitura #{run.runIndex}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                run.agreesWithMajority
                                  ? 'bg-[#D1FAE5] text-[#047857] border-[#6EE7B7]'
                                  : 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]'
                              }`}
                            >
                              {run.agreesWithMajority
                                ? 'Leitura Recomendada (Maioria)'
                                : 'Interpretação Alternativa'}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-[#0F172A] pl-8">
                          {run.extractedValue}
                        </p>
                        <p className="text-[11px] text-[#475569] pl-8 mt-0.5">
                          Trecho lido: “{run.citedExcerpt}”
                        </p>
                      </div>
                    );
                  })}

                  {/* Option 6: Manual Correction */}
                  <div
                    onClick={() => setSelectedRunIndex('MANUAL')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      selectedRunIndex === 'MANUAL'
                        ? 'bg-[#EFF6FF]/60 border-[#1D4ED8] ring-2 ring-[#1D4ED8]/30'
                        : 'bg-white border-[#E2E8F0] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-[#1E3A8A]">
                        <PenLine className="w-3.5 h-3.5 inline -mt-0.5 mr-1" aria-hidden="true" />Escrever resumo da cláusula manualmente
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[10px] font-semibold text-[#475569]">
                        Personalizado pelo Advogado
                      </span>
                    </div>
                    <input
                      type="text"
                      value={manualText}
                      onChange={(e) => {
                        setSelectedRunIndex('MANUAL');
                        setManualText(e.target.value);
                      }}
                      placeholder="Digite o resumo exato da cláusula..."
                      className="w-full px-3.5 py-2 rounded-lg text-xs bg-white border border-[#CBD5E1] text-[#0A192F] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                {/* Deterministic Rule Impact Switch */}
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="text-xs font-bold text-[#0A192F]">
                    Qual é o efeito desta leitura no contrato?
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="radio"
                        checked={confirmAsRuleConflict}
                        onChange={() => setConfirmAsRuleConflict(true)}
                        className="accent-[#E11D48]"
                      />
                      <span className="font-semibold text-[#BE123C]">
                        Sinalizar Alerta de Revisão na Central (há omissão ou divergência)
                      </span>
                    </label>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="radio"
                        checked={!confirmAsRuleConflict}
                        onChange={() => setConfirmAsRuleConflict(false)}
                        className="accent-[#047857]"
                      />
                      <span className="font-semibold text-[#047857]">
                        Marcar Cláusula como Em Dia / Vigente (sem pendências)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
                  <div className="text-xs text-[#475569]">
                    Responsável pela conferência:{' '}
                    <span className="font-semibold text-[#0A192F]">
                      {profile.name} ({profile.shortRole})
                    </span>
                  </div>

                  {profile.canReviewReadings ? (
                    <button
                      type="button"
                      onClick={handleConfirm}
                      className="px-5 py-2.5 rounded-full bg-[#0A192F] text-white text-xs font-semibold hover:bg-[#1E3A8A] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        Confirmar Leitura{' '}
                        {selectedRunIndex === 'MANUAL'
                          ? '(Manual)'
                          : `(#${selectedRunIndex})`}{' '}
                        &amp; Atualizar Contrato
                      </span>
                    </button>
                  ) : (
                    <div className="px-4 py-2 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-medium text-[#475569] flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Perfil Comercial não confirma leituras jurídicas</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#047857] mx-auto" />
          <h3 className="font-editorial text-lg font-semibold text-[#0A192F]">
            Tudo conferido! Nenhuma cláusula pendente de revisão de leitura
          </h3>
          <p className="text-xs text-[#475569] max-w-lg mx-auto">
            Todas as cláusulas desta carteira já estão validadas. Se quiser revisar 100% das cláusulas manualmente, selecione o modo <strong>100% Revisão Humana</strong> no Radar Executivo.
          </p>
        </div>
      )}

      {/* History of Human-Confirmed Readings */}
      {confirmedEvaluations.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[#0A192F]">
                      Leituras Confirmadas &amp; Situação Atual no Contrato
                    </h3>
                    <p className="text-xs text-[#475569] mt-0.5">Histórico de Cláusulas Conferidas pela Equipe</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#047857] text-xs font-semibold">
              {confirmedEvaluations.length} confirmada(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-bold uppercase text-[#475569] bg-[#F8FAFC]">
                  <th className="py-3 px-4">Contrato / Cliente</th>
                  <th className="py-3 px-4">Cláusula</th>
                  <th className="py-3 px-4">Leitura Confirmada</th>
                  <th className="py-3 px-4">Conferido por</th>
                  <th className="py-3 px-4">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {confirmedEvaluations.map((ev) => (
                  <tr key={ev.cellId} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-semibold text-[#0A192F]">
                      {ev.clientName} › {ev.contractTitle} ({ev.contractVersion})
                    </td>
                    <td className="py-3 px-4 text-[#475569]">
                      {ev.clauseNumber} ({ev.clauseTitle})
                    </td>
                    <td className="py-3 px-4 text-[#0F172A] font-medium">
                      {ev.readingRecord.valor_final}
                    </td>
                    <td className="py-3 px-4 text-[#475569]">
                      {ev.readingRecord.revisado_por}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-bold border ${
                          ev.status === 'VIGENTE'
                            ? 'bg-[#D1FAE5] text-[#047857] border-[#6EE7B7]'
                            : ev.status === 'QUEBRADO'
                            ? 'bg-[#FFE4E6] text-[#BE123C] border-[#FDA4AF]'
                            : 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]'
                        }`}
                      >
                        {ev.badgeText}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
