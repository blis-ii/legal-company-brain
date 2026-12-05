import React, { useState } from 'react';
import { Clock, Lock, Filter, CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';
import {
  GovernanceState,
  CLAUSE_COLUMNS,
  ClauseKey,
  CellStatus,
  canProfileAccessContractRow,
  evaluateCell,
  EvaluatedCell,
  PERSONA_PROFILES,
} from '../engine/governanceEngine';

interface MatrixScreenProps {
  state: GovernanceState;
  selectedCellKey: { contractId: string; clauseKey: ClauseKey } | null;
  onSelectCell: (cell: EvaluatedCell) => void;
}

export const MatrixScreen: React.FC<MatrixScreenProps> = ({
  state,
  selectedCellKey,
  onSelectCell,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | CellStatus>('ALL');
  const activeProfile = PERSONA_PROFILES[state.activeRole];

  const visibleContracts = state.contracts.filter((c) =>
    canProfileAccessContractRow(state.activeRole, c)
  );

  const isCommercial = state.activeRole === 'COMERCIAL';

  const cellContainerStyles: Record<CellStatus, string> = {
    VIGENTE: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7] hover:bg-[#D1FAE5]',
    EXCECAO: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D] hover:bg-[#FEF3C7]',
    QUEBRADO: 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF] hover:bg-[#FFE4E6]',
    RESTRITO: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] border-dashed hover:bg-[#E2E8F0]',
    AGUARDANDO_CONFIRMACAO_LEITURA:
      'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE] hover:bg-[#E0E7FF]',
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-editorial font-semibold text-[#0A192F]">
            Situação dos contratos
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">Visão por cláusula. Clique em uma célula para ver o detalhe.</p>
        </div>

        {/* Interactive Filter Segmented Control (Pill Format) */}
        <div
          role="group"
          aria-label="Filtrar por status da célula"
          className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-full bg-white border border-[#E2E8F0] self-start lg:self-auto shadow-2xs"
        >
          <span className="px-2.5 text-xs font-semibold text-[#475569] flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-[#1E3A8A]" />
            <span>Filtrar:</span>
          </span>
          {(
            [
              { id: 'ALL', label: 'Todas' },
              { id: 'QUEBRADO', label: 'Alertas / Desatualizadas' },
              { id: 'EXCECAO', label: 'Exceções' },
              { id: 'AGUARDANDO_CONFIRMACAO_LEITURA', label: 'Aguardando Conferência' },
              { id: 'VIGENTE', label: 'Vigentes' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#0A192F] text-white shadow-2xs'
                  : 'text-[#475569] hover:text-[#0A192F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Profile Scope Notice Banner */}
      <div className="px-5 py-3.5 rounded-2xl bg-white border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shadow-2xs">
        <div className="flex items-center gap-2 text-[#0F172A]">
          <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] font-bold">
            ESCOPO ({activeProfile.shortRole})
          </span>
          <span>{activeProfile.scopeDescription}</span>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#F1F5F9] font-semibold text-[#0A192F] whitespace-nowrap shrink-0">
          {visibleContracts.length} de {state.contracts.length} contratos visíveis
        </span>
      </div>

      {/* Main Matrix Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <th className="py-4 px-5 text-xs font-bold uppercase text-[#0A192F] w-[260px] border-r border-[#E2E8F0]">
                Contrato / Cliente &amp; Prazo
              </th>
              {CLAUSE_COLUMNS.map((col) => (
                <th
                  key={col.key}
                  className="py-4 px-4 text-xs font-semibold text-[#0A192F] border-r last:border-r-0 border-[#E2E8F0] min-w-[210px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial text-sm font-semibold text-[#0A192F]">
                      {col.label}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[11px] font-semibold text-[#1E3A8A]">
                      {col.playbookCode}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {visibleContracts.map((contract) => (
              <tr key={contract.id} className="hover:bg-[#F8FAFC] transition-colors">
                {/* Contract Column with Deadline Highlight */}
                <td className="py-4 px-5 border-r border-[#E2E8F0] align-top space-y-1.5">
                  <div className="font-editorial font-semibold text-base text-[#0A192F]">
                    {contract.title}
                  </div>
                  <div className="text-xs text-[#475569] tabular-nums">
                    Revisão: {contract.lastReviewFormatted} · {contract.contractValue}
                  </div>
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FCD34D] text-[11px] font-semibold text-[#B45309]">
                    <Clock className="w-3 h-3" />
                    <span>{contract.renewalNoticeWindow}</span>
                  </div>
                </td>

                {/* Clause Smart Cells */}
                {CLAUSE_COLUMNS.map((col) => {
                  const evaluated = evaluateCell(state, contract.id, col.key);
                  const isSelected =
                    selectedCellKey?.contractId === contract.id &&
                    selectedCellKey?.clauseKey === col.key;
                  const isDimmedByFilter =
                    statusFilter !== 'ALL' && evaluated.status !== statusFilter;

                  if (isCommercial) {
                    const isBlocked =
                      evaluated.status === 'QUEBRADO' ||
                      evaluated.status === 'RESTRITO' ||
                      evaluated.status === 'AGUARDANDO_CONFIRMACAO_LEITURA';
                    return (
                      <td
                        key={col.key}
                        className="p-3 border-r last:border-r-0 border-[#E2E8F0] align-top"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectCell(evaluated)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                            isBlocked
                              ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]'
                              : 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]'
                          }`}
                        >
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isBlocked
                                ? 'bg-[#E11D48] text-white'
                                : 'bg-[#10B981] text-white'
                            }`}
                          >
                            {isBlocked ? 'EM REVISÃO JURÍDICA' : 'LIBERADO'}
                          </span>
                          <div className="mt-1.5 text-xs font-medium opacity-90">
                            {isBlocked ? 'Aguardando validação jurídica' : 'Semáforo Verde'}
                          </div>
                        </button>
                      </td>
                    );
                  }

                  return (
                    <td
                      key={col.key}
                      className={`p-3 border-r last:border-r-0 border-[#E2E8F0] align-top transition-opacity ${
                        isDimmedByFilter ? 'opacity-30' : 'opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectCell(evaluated)}
                        aria-label={`${contract.title} - ${col.label}: ${evaluated.badgeText} (${evaluated.sourceTag})`}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                          cellContainerStyles[evaluated.status]
                        } ${
                          isSelected
                            ? 'ring-2 ring-[#1D4ED8] ring-offset-1'
                            : ''
                        }`}
                      >
                        {/* Row 1: Pill Status Badge + Date Conflict Clock Icon */}
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight ${
                              evaluated.status === 'QUEBRADO'
                                ? 'bg-[#E11D48] text-white'
                                : evaluated.status === 'EXCECAO'
                                ? 'bg-[#D97706] text-white'
                                : evaluated.status === 'AGUARDANDO_CONFIRMACAO_LEITURA'
                                ? 'bg-[#4F46E5] text-white'
                                : evaluated.status === 'VIGENTE'
                                ? 'bg-[#10B981] text-white'
                                : 'bg-[#64748B] text-white'
                            }`}
                          >
                            {evaluated.status === 'VIGENTE' && (
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                            )}
                            {evaluated.status === 'EXCECAO' && (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            )}
                            {evaluated.status === 'QUEBRADO' && (
                              <AlertCircle className="w-3 h-3 shrink-0" />
                            )}
                            {evaluated.status === 'RESTRITO' && (
                              <Lock className="w-3 h-3 shrink-0" />
                            )}
                            {evaluated.status === 'AGUARDANDO_CONFIRMACAO_LEITURA' && (
                              <Clock className="w-3 h-3 shrink-0" />
                            )}
                            <span>{evaluated.badgeText}</span>
                          </span>

                          {evaluated.hasDateConflict && (
                            <span
                              title="Prazo superado por nova lei"
                              className="flex items-center gap-0.5 text-[11px] font-bold"
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>

                        {/* Row 2: Source Label */}
                        <div className="mt-2.5 flex items-center justify-between text-xs font-medium">
                          <span>{evaluated.sourceTag}</span>
                          <span className="text-[11px] font-semibold underline opacity-85">
                            {evaluated.status === 'AGUARDANDO_CONFIRMACAO_LEITURA'
                              ? 'Conferir →'
                              : 'Abrir →'}
                          </span>
                        </div>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend Footer with Pill Tags */}
      <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4 text-xs text-[#475569] shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[#0A192F] font-bold">LEGENDA DE STATUS:</span>
          <span className="px-3 py-1 rounded-full bg-[#D1FAE5] text-[#047857] font-semibold">
            ● Em Dia / Vigente
          </span>
          <span className="px-3 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] font-semibold">
            ● Exceção Aprovada c/ Prazo
          </span>
          <span className="px-3 py-1 rounded-full bg-[#FFE4E6] text-[#BE123C] font-semibold">
            ● Alerta: Desatualizada pela Lei
          </span>
          <span className="px-3 py-1 rounded-full bg-[#EEF2FF] text-[#4338CA] font-semibold">
            ● Aguardando Conferência Humana
          </span>
          <span className="px-3 py-1 rounded-full bg-[#F1F5F9] text-[#475569] font-semibold">
            ● Restrito ao Perfil
          </span>
        </div>
      </div>
    </div>
  );
};
