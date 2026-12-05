import React from 'react';
import { Scale, BookOpen, Zap, CheckCircle2, AlertCircle, CalendarClock } from 'lucide-react';
import { GovernanceState } from '../engine/governanceEngine';

interface PlaybookScreenProps {
  state: GovernanceState;
  onToggleLei14905: (active: boolean) => void;
  onInspectPlaybookInMatrix: (clauseKey: 'JUROS_MORA' | 'INCIDENTE_LGPD' | 'MULTA_RESCISORIA' | 'LIMITE_RESP') => void;
}

export const PlaybookScreen: React.FC<PlaybookScreenProps> = ({
  state,
  onToggleLei14905,
  onInspectPlaybookInMatrix,
}) => {
  return (
    <div className="space-y-8">
      {/* Header + Legislative Event Simulator Control */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#E2E8F0] pb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-editorial font-semibold text-[#0A192F]">
            Teses e legislação
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">Padrões do escritório com data de validade e prazo de revisão.</p>
        </div>

        {/* Simulador de Evento Legislativo (Estado A vs Estado B) */}
        <div className="p-3 bg-white rounded-2xl border border-[#E2E8F0] shadow-sm flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0A192F] pl-1">
            <Zap className="w-4 h-4 text-[#E11D48]" />
            <span>Simulador de Nova Lei:</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#F8FAFC] p-1 rounded-full border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => onToggleLei14905(false)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !state.lei14905Active
                  ? 'bg-[#0A192F] text-white font-semibold shadow-sm'
                  : 'text-[#475569] hover:text-[#0A192F]'
              }`}
            >
              Antes da Lei (Art. 406 Antigo)
            </button>
            <button
              type="button"
              onClick={() => onToggleLei14905(true)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.lei14905Active
                  ? 'bg-[#E11D48] text-white font-semibold shadow-sm'
                  : 'text-[#475569] hover:text-[#0A192F]'
              }`}
            >
              Lei 14.905/2024 em Vigor (01/07/2024)
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Editorial Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Posições do Playbook */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-lg font-editorial font-semibold text-[#0A192F] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1E3A8A]" />
              <span>Diretrizes Oficiais do Escritório (Playbook)</span>
            </h2>
            <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE] text-xs font-semibold">
              4 Diretrizes Monitoradas
            </span>
          </div>

          {state.playbookPositions.map((pos) => {
            const norm = state.norms.find((n) => n.id === pos.linkedNormId)!;
            const isOutdated =
              pos.id === 'P01' && state.lei14905Active && norm.effectiveDate > pos.lastReviewDate;

            return (
              <div
                key={pos.id}
                className={`bg-white rounded-2xl border p-5 space-y-4 transition-all shadow-sm ${
                  isOutdated
                    ? 'border-[#FDA4AF] border-l-4 border-l-[#E11D48]'
                    : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0A192F] text-white font-mono font-semibold">
                        {pos.code}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#334155] font-medium">
                        {pos.versionLabel}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] font-medium">
                        Base Legal: {norm.code}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-editorial font-semibold text-[#0A192F]">
                      {pos.title}
                    </h3>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                      isOutdated
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#ECFDF5] text-[#047857] border border-[#6EE7B7]'
                    }`}
                  >
                    {isOutdated ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>DESATUALIZADA PELA LEI</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>DIRETRIZ EM DIA</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#1E293B] leading-relaxed">
                  {pos.standardText}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] text-xs text-[#475569]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      Responsável: <strong className="text-[#0A192F]">{pos.owner}</strong>
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-semibold ${
                        isOutdated
                          ? 'bg-[#FFF1F2] text-[#BE123C] border border-[#FDA4AF]'
                          : 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]'
                      }`}
                    >
                      Última Revisão: {pos.formattedReviewDate}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectPlaybookInMatrix(pos.clauseColumnKey)}
                    className="px-3.5 py-1.5 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] font-semibold transition-colors cursor-pointer"
                  >
                    Ver Contratos na Matriz →
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column (5 cols): Feed de Normas Monitoradas */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-lg font-editorial font-semibold text-[#0A192F] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#E11D48]" />
              <span>Radar de Legislação &amp; Prazos Legais</span>
            </h2>
            <span className="px-3 py-1 rounded-full bg-[#F1F5F9] text-[#475569] text-xs font-medium">
              Monitoramento Contínuo
            </span>
          </div>

          {state.norms.map((norm) => {
            const isLaw406 = norm.id === 'NORM_406';
            const displayEffectiveDate =
              isLaw406 && !state.lei14905Active ? '10/01/2002' : norm.formattedDate;

            return (
              <div
                key={norm.id}
                className={`bg-white rounded-2xl border p-5 space-y-3 shadow-sm ${
                  isLaw406 && state.lei14905Active
                    ? 'border-[#FDA4AF] border-l-4 border-l-[#E11D48] bg-[#FFF1F2]/30'
                    : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="px-3 py-1 rounded-full bg-[#0A192F] text-white font-semibold">
                    {norm.code}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full font-semibold ${
                      isLaw406 && state.lei14905Active
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#EFF6FF] text-[#1E3A8A]'
                    }`}
                  >
                    Em vigor desde: {displayEffectiveDate}
                  </span>
                </div>

                <h3 className="text-base font-editorial font-semibold text-[#0A192F]">
                  {isLaw406 && !state.lei14905Active
                    ? 'Art. 406 do Código Civil (Redação Anterior — 2002)'
                    : norm.title}
                </h3>

                <p className="text-xs text-[#1E293B] leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                  {isLaw406 && !state.lei14905Active ? norm.previousText : norm.currentText}
                </p>

                <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] font-semibold text-[#0A192F]">
                    Impacta Diretriz: #{norm.linkedPlaybookIds.join(', #')}
                  </span>
                  <span className="font-medium text-[#1E3A8A]">{norm.impactSummary}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
