import React, { useState, useEffect } from 'react';
import {
  Inbox,
  FileCheck2,
  LayoutGrid,
  MessagesSquare,
  BookOpen,
  BadgeCheck,
  ShieldCheck,
  Zap,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react';
import { SpinalLogo } from './components/brand/SpinalLogo';
import {
  createInitialGovernanceState,
  GovernanceState,
  RoleId,
  PERSONA_PROFILES,
  ClauseKey,
  AlertCategory,
  CentralEventAction,
  PartnerDecisionType,
  OperationMode,
  evaluateCell,
  EvaluatedCell,
  computeRadarMetrics,
  calculateClopperPearsonUpper95,
  calculateExceptionApprovalChance,
} from './engine/governanceEngine';
import { RadarScreen, RadarDrilldownTab } from './components/RadarScreen';
import { ReadingReviewScreen } from './components/ReadingReviewScreen';
import { MatrixScreen } from './components/MatrixScreen';
import { PlaybookScreen } from './components/PlaybookScreen';
import { ExceptionsScreen } from './components/ExceptionsScreen';
import { GovernanceScreen } from './components/GovernanceScreen';
import { InspectorDrawer } from './components/InspectorDrawer';
import { ContractExcerptModal } from './components/ContractExcerptModal';
import { InvestigativeAgentPanel } from './components/InvestigativeAgentPanel';

type ScreenId =
  | 'RADAR'
  | 'REVISAO_LEITURA'
  | 'MATRIZ'
  | 'PLAYBOOK'
  | 'EXCECOES'
  | 'AGENTE'
  | 'GOVERNANCA';

interface AppProps {
  userEmail: string;
  onLogout: () => void;
}

export default function App({ userEmail, onLogout }: AppProps) {
  const [state, setState] = useState<GovernanceState>(() => createInitialGovernanceState());
  const [activeScreen, setActiveScreen] = useState<ScreenId>('RADAR');
  const [navOpen, setNavOpen] = useState(false);
  const [radarInitialDrilldown, setRadarInitialDrilldown] = useState<RadarDrilldownTab | undefined>(
    undefined
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeScreen]);

  // Radar Client filter & expanded contract accordion state
  const [radarClientFilter, setRadarClientFilter] = useState<string | 'ALL'>('ALL');
  const [expandedContractId, setExpandedContractId] = useState<string | null>('CTR_ALPHA');

  // Selected Cell in Reading Review Queue (5x LLM)
  const [selectedReadingCellId, setSelectedReadingCellId] = useState<string | null>(
    'CTR_ALPHA__INCIDENTE_LGPD'
  );

  // Matrix / Right Inspector Drawer state
  const [selectedCellCoord, setSelectedCellCoord] = useState<{
    contractId: string;
    clauseKey: ClauseKey;
  } | null>(null);

  // Deep-Linked Contract Excerpt Viewer Modal state
  const [excerptModalState, setExcerptModalState] = useState<{
    isOpen: boolean;
    contractId: string | null;
    clauseKey: ClauseKey;
  }>({
    isOpen: false,
    contractId: null,
    clauseKey: 'JUROS_MORA',
  });

  // Investigative Agent anchored contract & question state
  const [agentAnchor, setAgentAnchor] = useState<{
    contractId: string;
    question?: string;
  }>({
    contractId: 'CTR_ALPHA',
    question: 'Por que o contrato MSA do Cliente Alpha está bloqueado para assinatura?',
  });

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    detail: string;
    type: 'ALERT' | 'SUCCESS' | 'INFO';
  } | null>(null);

  const activeProfile = PERSONA_PROFILES[state.activeRole];
  const radarMetrics = computeRadarMetrics(state);

  const showToast = (
    title: string,
    detail: string,
    type: 'ALERT' | 'SUCCESS' | 'INFO' = 'INFO'
  ) => {
    setToastMessage({ title, detail, type });
  };

  const formatNowTime = () => {
    const now = new Date();
    return now.toTimeString().split(' ')[0];
  };

  // Navigate to Reading Review Queue (5x LLM)
  const handleNavigateToReadingQueue = (cellId?: string) => {
    setSelectedCellCoord(null);
    if (cellId) {
      setSelectedReadingCellId(cellId);
    }
    setActiveScreen('REVISAO_LEITURA');
  };

  // Confirm 5x LLM Reading in the Gatekeeper Queue -> unlocks deterministic rule
  const handleConfirmReading = (
    cellId: string,
    valorConfirmado: string,
    chosenRunIndex: number | 'MANUAL',
    hasRuleConflictAfterConfirmation: boolean
  ) => {
    setState((prev) => {
      const existing = prev.leituras_clausula[cellId];
      if (!existing) return prev;

      const updatedReadings = {
        ...prev.leituras_clausula,
        [cellId]: {
          ...existing,
          status_leitura: 'confirmado_humano' as const,
          valor_final: valorConfirmado,
          revisado_por: `${activeProfile.name} (${activeProfile.shortRole})`,
          timestamp_confirmacao: `Hoje, ${formatNowTime().slice(0, 5)}`,
          hasRuleConflictAfterConfirmation,
        },
      };

      const updatedCalibrations = prev.calibracoes.map((cal) => {
        if (cal.status !== 'ativa') return cal;
        const nextLabelsCount = cal.rotulos_desde_calibracao + 1;
        return {
          ...cal,
          rotulos_desde_calibracao: nextLabelsCount,
          triggers_ativos: {
            ...cal.triggers_ativos,
            limite_200_rotulos: nextLabelsCount >= 200,
          },
        };
      });

      return {
        ...prev,
        leituras_clausula: updatedReadings,
        calibracoes: updatedCalibrations,
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: `${activeProfile.name} (${activeProfile.shortRole})`,
            actorRole: prev.activeRole,
            eventType: 'PORTAO_ESTATISTICO',
            summary: `Leitura confirmada (${
              chosenRunIndex === 'MANUAL' ? 'Edição Manual' : `Execução #${chosenRunIndex}`
            }) para ${cellId} → status_leitura = "confirmado_humano". Regra determinística executada.`,
            ruleReference: 'GATE #G01',
            severity: 'SUCCESS',
          },
          ...prev.auditLogs,
        ],
      };
    });

    showToast(
      'Leitura Confirmada no Portão Estatístico (5x LLM)',
      `status_leitura atualizado para "confirmado_humano". O motor determinístico avaliou a cláusula instantaneamente.`,
      'SUCCESS'
    );
  };

  // Switch operation mode feature flag (simulacao | piloto_sombra | producao)
  const handleChangeOperationMode = (mode: OperationMode) => {
    setState((prev) => ({
      ...prev,
      modo_operacao: mode,
      calibracoes: prev.calibracoes.map((c) =>
        c.status === 'ativa' ? { ...c, origem: mode } : c
      ),
      auditLogs: [
        {
          id: `LOG_${Date.now()}`,
          timestamp: formatNowTime(),
          actor: `${activeProfile.name} (${activeProfile.shortRole})`,
          actorRole: prev.activeRole,
          eventType: 'PORTAO_ESTATISTICO',
          summary:
            mode === 'piloto_sombra'
              ? 'Modo Sombra (piloto_sombra) ativado: 100% das cláusulas não confirmadas exigem revisão humana'
              : `Modo de operação alterado para "${mode}" (aceite automático quando concordância ≥ limite calibrado)`,
          ruleReference: 'FLAG #M01',
          severity: mode === 'piloto_sombra' ? 'WARNING' : 'INFO',
        },
        ...prev.auditLogs,
      ],
    }));

    showToast(
      `Modo de Operação: ${mode.toUpperCase()}`,
      mode === 'piloto_sombra'
        ? 'No Modo Sombra, 100% das extrações não confirmadas passam pela Fila de Revisão 5x.'
        : 'O Portão Estatístico aceita automaticamente leituras com concordância ≥ limite calibrado.',
      'INFO'
    );
  };

  // Record Central Alert Event (`resolvido` | `nao_se_aplica` | `adiado`)
  const handleRegisterCentralEvent = (
    alertId: string,
    category: AlertCategory,
    playbookId: string,
    action: CentralEventAction
  ) => {
    setState((prev) => ({
      ...prev,
      eventos_central: [
        {
          evento_id: `EVT_${Date.now()}`,
          alerta_id: alertId,
          tipo_alerta: category,
          posicao_playbook_id: playbookId,
          acao: action,
          usuario_id: activeProfile.name,
          perfil: prev.activeRole,
          timestamp: `Hoje, ${formatNowTime().slice(0, 5)}`,
        },
        ...prev.eventos_central,
      ],
      auditLogs: [
        {
          id: `LOG_${Date.now()}`,
          timestamp: formatNowTime(),
          actor: `${activeProfile.name} (${activeProfile.shortRole})`,
          actorRole: prev.activeRole,
          eventType: 'EVENTO_CENTRAL',
          summary: `Alerta ${alertId} marcado como [${action.toUpperCase()}] — pesos de priorização recalculados em tempo real`,
          ruleReference: 'PRIO #E01',
          severity: action === 'resolvido' ? 'SUCCESS' : 'INFO',
        },
        ...prev.auditLogs,
      ],
    }));

    showToast(
      `Evento Registrado na Central: ${action.toUpperCase()}`,
      `O peso da posição #${playbookId} e a ordem da fila na Central foram recalculados em tempo real.`,
      'INFO'
    );
  };

  // Atomic Partner Decision on Exception Draft (`aprovar` | `aprovar_com_prazo` | `recusar`)
  const handleDecideExceptionDraft = (
    rascunhoId: string,
    decision: PartnerDecisionType,
    validUntilDate?: string
  ) => {
    const draft = state.rascunhos_excecao.find((r) => r.rascunho_id === rascunhoId);
    if (!draft || !activeProfile.canDecideExceptionDrafts) return;

    const chance = calculateExceptionApprovalChance(state, draft);
    const decisaoId = `DEC_SOCIO_${Date.now().toString().slice(-4)}`;
    const newExcId = `EXC_SOCIO_${Date.now().toString().slice(-3)}`;
    const effectiveValidUntil = validUntilDate || '2026-12-31';
    const [y, m, d] = effectiveValidUntil.split('-');
    const formattedDate = y && m && d ? `${d}/${m}/${y}` : '31/12/2026';

    setState((prev) => {
      const isApproved = decision === 'aprovar' || decision === 'aprovar_com_prazo';

      // 1. Update draft status
      const updatedDrafts = prev.rascunhos_excecao.map((r) =>
        r.rascunho_id === rascunhoId
          ? {
              ...r,
              status:
                decision === 'aprovar'
                  ? ('APROVADO' as const)
                  : decision === 'aprovar_com_prazo'
                  ? ('APROVADO_COM_PRAZO' as const)
                  : ('RECUSADO' as const),
              decisao_vinculada_id: decisaoId,
            }
          : r
      );

      // 2. Append to `decisoes_socio`
      const newDecisionRecord = {
        decisao_id: decisaoId,
        rascunho_id: rascunhoId,
        contrato_id: draft.contrato_id,
        contrato_titulo: draft.contrato_titulo,
        posicao_playbook_id: draft.posicao_playbook_id,
        cliente_id: draft.cliente_id,
        valor_contrato: draft.valor_contrato,
        categoria_fornecedor: draft.categoria_fornecedor,
        decisao: decision,
        data_validade: isApproved ? formattedDate : undefined,
        excecao_criada_id: isApproved ? newExcId : undefined,
        chance_aprovacao_prevista: Number(chance.predictedChance.toFixed(2)),
        socio_id: activeProfile.name,
        timestamp: `15/05/2026 ${formatNowTime().slice(0, 5)}`,
      };

      // 3. If approved, atomically create governed exception in the Vault and bind it to the contract clause
      const updatedExceptions = isApproved
        ? [
            {
              id: newExcId,
              code: `Decisão Sócio #${decisaoId.slice(-4)}`,
              channel: 'DECISAO_SOCIO' as const,
              sender: activeProfile.name,
              senderRole: activeProfile.roleLabel,
              capturedAt: `15/05/2026, ${formatNowTime().slice(0, 5)}`,
              messageQuote: `Exceção aprovada atomicamente pelo Sócio Gestor: "${draft.redacao_solicitada}".`,
              owner: activeProfile.name,
              targetClient: draft.cliente_id,
              targetContractId: draft.contrato_id,
              clauseKey: draft.clause_key,
              playbookId: draft.posicao_playbook_id,
              validUntil: effectiveValidUntil,
              formattedValidUntil: formattedDate,
              daysUntilExpiration: 230,
              exceptionRuleSummary: draft.redacao_solicitada,
              proposedClauseText: draft.redacao_solicitada,
            },
            ...prev.exceptions,
          ]
        : prev.exceptions;

      const updatedContracts = isApproved
        ? prev.contracts.map((c) =>
            c.id === draft.contrato_id
              ? {
                  ...c,
                  clauses: {
                    ...c.clauses,
                    [draft.clause_key]: {
                      ...c.clauses[draft.clause_key],
                      exceptionId: newExcId,
                      otherAlertTrigger: undefined,
                    },
                  },
                }
              : c
          )
        : prev.contracts;

      return {
        ...prev,
        rascunhos_excecao: updatedDrafts,
        decisoes_socio: [newDecisionRecord, ...prev.decisoes_socio],
        exceptions: updatedExceptions,
        contracts: updatedContracts,
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: `${activeProfile.name} (SÓCIO)`,
            actorRole: prev.activeRole,
            eventType: 'DECISAO_SOCIO',
            summary: isApproved
              ? `Decisão atômica [${decision.toUpperCase()}] no rascunho ${rascunhoId}: exceção ${newExcId} criada até ${formattedDate} e regra determinística reexecutada`
              : `Rascunho de exceção ${rascunhoId} RECUSADO pelo Sócio Gestor — exigido padrão do Playbook #${draft.posicao_playbook_id}`,
            ruleReference: 'REGRA #R02',
            severity: isApproved ? 'SUCCESS' : 'WARNING',
          },
          ...prev.auditLogs,
        ],
      };
    });

    showToast(
      `Decisão do Sócio Registrada (${decision.toUpperCase()})`,
      decision === 'recusar'
        ? `Pedido recusado e gravado em decisoes_socio para avaliação trimestral.`
        : `Ação atômica concluída: exceção criada no Cofre com validade ${formattedDate} e cláusula revalidada.`,
      decision === 'recusar' ? 'ALERT' : 'SUCCESS'
    );
  };

  // Blind 5% Weekly Sample Audit submission
  const handleSubmitBlindAudit = (auditoriaId: string, blindReviewerValue: string) => {
    setState((prev) => {
      const targetAudit = prev.auditorias_amostrais.find((a) => a.auditoria_id === auditoriaId);
      if (!targetAudit) return prev;

      const isErrorDetected =
        blindReviewerValue.trim().toLowerCase() !==
        targetAudit.valor_aceito_auto.trim().toLowerCase();

      const updatedAudits = prev.auditorias_amostrais.map((a) =>
        a.auditoria_id === auditoriaId
          ? {
              ...a,
              valor_revisor_cego: blindReviewerValue,
              status_auditoria: 'CONCLUIDA' as const,
              erro_detectado: isErrorDetected,
              revisor_id: activeProfile.name,
              timestamp: `Hoje, ${formatNowTime().slice(0, 5)}`,
            }
          : a
      );

      const updatedCalibrations = prev.calibracoes.map((cal) => {
        if (cal.status !== 'ativa') return cal;
        const newN = cal.n_leituras_avaliadas + 1;
        const newK = cal.n_erros + (isErrorDetected ? 1 : 0);
        const newUpper95 = calculateClopperPearsonUpper95(newK, newN);
        const triggerError = isErrorDetected || newUpper95 > cal.meta_erro_maximo;

        return {
          ...cal,
          n_leituras_avaliadas: newN,
          n_erros: newK,
          clopper_pearson_upper_95: Number(newUpper95.toFixed(4)),
          // Automatic Protection: raise agreement threshold from 0.80 -> 1.00 if error detected
          limite_concordancia: triggerError ? 1.0 : cal.limite_concordancia,
          protecao_automatica_ativa: triggerError ? true : cal.protecao_automatica_ativa,
          triggers_ativos: {
            ...cal.triggers_ativos,
            erro_amostral_acima_meta: triggerError,
          },
        };
      });

      return {
        ...prev,
        auditorias_amostrais: updatedAudits,
        calibracoes: updatedCalibrations,
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: `${activeProfile.name} (AUDITOR CEGO)`,
            actorRole: prev.activeRole,
            eventType: 'AUDITORIA_AMOSTRAL',
            summary: isErrorDetected
              ? `Erro unânime 5/5 detectado na auditoria cega ${auditoriaId}! Proteção automática acionada: limite_concordancia elevado de 80% para 100%.`
              : `Auditoria amostral cega ${auditoriaId} concluída sem divergência frente ao aceite automático.`,
            ruleReference: 'CLOPPER #CP95',
            severity: isErrorDetected ? 'CRITICAL' : 'SUCCESS',
          },
          ...prev.auditLogs,
        ],
      };
    });

    showToast(
      'Auditoria Amostral Cega Concluída',
      'O valor aceito automaticamente pelo LLM foi revelado e o intervalo Clopper-Pearson (IC 95%) foi atualizado.',
      'INFO'
    );
  };

  // Simulate calibration trigger #1 or #2
  const handleTriggerCalibrationEvent = (
    triggerKey: 'troca_modelo_ou_prompt' | 'novo_tipo_contrato'
  ) => {
    setState((prev) => ({
      ...prev,
      calibracoes: prev.calibracoes.map((c) =>
        c.status === 'ativa'
          ? {
              ...c,
              triggers_ativos: {
                ...c.triggers_ativos,
                [triggerKey]: true,
              },
            }
          : c
      ),
    }));
    showToast(
      'Gatilho de Recalibração Disparado',
      `O monitor de calibração sinalizou o gatilho "${triggerKey}".`,
      'ALERT'
    );
  };

  // Execute Recalibration (creates new active calibration, archives old one, resets triggers)
  const handleRunRecalibration = () => {
    setState((prev) => {
      const nextNum = prev.calibracoes.length + 3;
      const newCalId = `CAL_2026_0${nextNum}_CP95`;
      const newUpper = calculateClopperPearsonUpper95(0, 200);

      const archived = prev.calibracoes.map((c) => ({
        ...c,
        status: 'arquivada' as const,
      }));

      return {
        ...prev,
        calibracoes: [
          {
            calibracao_id: newCalId,
            modelo_id: 'gemini-2.5-pro-legal-ptbr',
            prompt_versao: `v4.${nextNum}-extrator-clausulas`,
            tipo_contrato: 'MSA / SaaS / Fornecimento Global',
            limite_concordancia: 0.8,
            limites_por_posicao: { P01: 0.8, P02: 0.8, P03: 0.8, P04: 0.8 },
            taxa_aceite_auto: 0.91,
            n_leituras_avaliadas: 200,
            n_erros: 0,
            clopper_pearson_upper_95: Number(newUpper.toFixed(4)),
            meta_erro_maximo: 0.05,
            rotulos_desde_calibracao: 0,
            origem: prev.modo_operacao,
            status: 'ativa',
            protecao_automatica_ativa: false,
            triggers_ativos: {
              troca_modelo_ou_prompt: false,
              novo_tipo_contrato: false,
              limite_200_rotulos: false,
              erro_amostral_acima_meta: false,
            },
          },
          ...archived,
        ],
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: `${activeProfile.name} (SÓCIO)`,
            actorRole: prev.activeRole,
            eventType: 'RECALIBRACAO',
            summary: `Nova calibração ${newCalId} homologada (k=0, n=200, erro máx ≤ ${(
              newUpper * 100
            ).toFixed(2)}% IC 95%). Limite de concordância restabelecido em 80%.`,
            ruleReference: 'CLOPPER #CP95',
            severity: 'SUCCESS',
          },
          ...prev.auditLogs,
        ],
      };
    });

    showToast(
      'Recalibração Clopper-Pearson Homologada',
      'Nova calibração ativa com 0 erros em 200 leituras (Erro máx ≤ 1,49% IC 95%).',
      'SUCCESS'
    );
  };

  // Open the Deep-Linked Contract Excerpt Viewer at the exact relevant clause
  const handleOpenContractExcerpt = (contractId: string, clauseKey: ClauseKey) => {
    const contract = state.contracts.find((c) => c.id === contractId);
    setExcerptModalState({
      isOpen: true,
      contractId,
      clauseKey,
    });
    if (contract) {
      setState((prev) => ({
        ...prev,
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: `${activeProfile.name} (${activeProfile.shortRole})`,
            actorRole: prev.activeRole,
            eventType: 'DEEP_LINK_INSPECAO',
            summary: `Deep-link acionado em ${contract.title} (${contract.versionLabel}) › ${contract.clauses[clauseKey].clauseNumber}`,
            ruleReference: 'UX #DL01',
            severity: 'INFO',
          },
          ...prev.auditLogs,
        ],
      }));
    }
  };

  // Open the Investigative Agent with problem timeline anchored to a contract
  const handleOpenInvestigativeAgent = (contractId: string, presetQuestion?: string) => {
    setSelectedCellCoord(null);
    setAgentAnchor({
      contractId,
      question: presetQuestion,
    });
    setActiveScreen('AGENTE');
  };

  // Switch active persona profile
  const handleSelectRole = (newRole: RoleId) => {
    if (newRole === state.activeRole) return;
    const nextProfile = PERSONA_PROFILES[newRole];

    setRadarClientFilter('ALL');
    setState((prev) => ({
      ...prev,
      activeRole: newRole,
      auditLogs: [
        {
          id: `LOG_${Date.now()}`,
          timestamp: formatNowTime(),
          actor: `${nextProfile.name} (${nextProfile.shortRole})`,
          actorRole: newRole,
          eventType: 'TROCA_PERFIL',
          summary: `Contexto Pré-IA recalibrado para ${nextProfile.scopeLabel}`,
          ruleReference: 'RBAC #R04',
          severity: 'INFO',
        },
        ...prev.auditLogs,
      ],
    }));

    showToast(
      `Perfil Alternado: ${nextProfile.name}`,
      `Escopo de dados e alçadas ajustados para ${nextProfile.roleLabel}.`,
      'INFO'
    );
  };

  // Toggle legislative event simulator (Lei 14.905/2024)
  const handleToggleLei14905 = (nextActive: boolean) => {
    setState((prev) => {
      const updatedPlaybooks = prev.playbookPositions.map((p) =>
        p.id === 'P01' && nextActive
          ? {
              ...p,
              lastReviewDate: '2024-03-01',
              formattedReviewDate: '01/03/2024',
            }
          : p
      );

      return {
        ...prev,
        lei14905Active: nextActive,
        playbookPositions: updatedPlaybooks,
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: 'MOTOR_VIGENCIA',
            actorRole: 'SISTEMA',
            eventType: 'ALERTA_CASCATA',
            summary: nextActive
              ? 'Lei 14.905/2024 (01/07/2024) ativada — Playbook #P01 (01/03/2024) marcado como desatualizado em 2 contratos'
              : 'Simulador: Retorno ao Estado A (Art. 406 CC redação anterior) — 0 quebras normativas',
            ruleReference: 'REGRA #R01',
            severity: nextActive ? 'CRITICAL' : 'INFO',
          },
          ...prev.auditLogs,
        ],
      };
    });

    if (nextActive) {
      showToast(
        'Alteração normativa detectada (Lei 14.905/2024)',
        '2 contratos e 1 posição do Playbook (#P01) sinalizados no Radar e na Matriz de Vigência.',
        'ALERT'
      );
    } else {
      showToast(
        'Estado A Restaurado (Antes da Lei 14.905/2024)',
        'Art. 406 CC na redação anterior. Posições de Juros de Mora restabelecidas.',
        'INFO'
      );
    }
  };

  const handleApprovePlaybook = (playbookId: string, cell: EvaluatedCell) => {
    setState((prev) => ({
      ...prev,
      playbookPositions: prev.playbookPositions.map((p) =>
        p.id === playbookId
          ? {
              ...p,
              lastReviewDate: '2026-05-15',
              formattedReviewDate: '15/05/2026',
              standardText: p.updatedProposedText,
            }
          : p
      ),
      auditLogs: [
        {
          id: `LOG_${Date.now()}`,
          timestamp: formatNowTime(),
          actor: `${activeProfile.name} (${activeProfile.shortRole})`,
          actorRole: prev.activeRole,
          eventType: 'APROVACAO_PLAYBOOK',
          summary: `Playbook ${cell.playbookPosition.code} atualizado c/ base na Lei 14.905/2024 — Células revalidadas para VIGENTE`,
          ruleReference: 'REGRA #R01',
          severity: 'SUCCESS',
        },
        ...prev.auditLogs,
      ],
    }));

    showToast(
      `Playbook ${cell.playbookPosition.code} Atualizado e Revalidado`,
      'A data de revisão foi atualizada para 15/05/2026. As células afetadas mudaram de Vermelho para Verde ao vivo.',
      'SUCCESS'
    );
  };

  const handleResetPlaybookDate = (playbookId: string) => {
    setState((prev) => ({
      ...prev,
      playbookPositions: prev.playbookPositions.map((p) =>
        p.id === playbookId
          ? {
              ...p,
              lastReviewDate: '2024-03-01',
              formattedReviewDate: '01/03/2024',
            }
          : p
      ),
    }));
    showToast(
      'Data de Revisão Restaurada (01/03/2024)',
      'Conflito temporal com a Lei 14.905/2024 reativado para demonstração.',
      'ALERT'
    );
  };

  const handleEscalateToPartner = (_playbookId: string, cell: EvaluatedCell) => {
    setState((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: `LOG_${Date.now()}`,
          timestamp: formatNowTime(),
          actor: `${activeProfile.name} (${activeProfile.shortRole})`,
          actorRole: prev.activeRole,
          eventType: 'ACAO_BLOQUEADA',
          summary: `Sem alçada para aprovar Playbook ${cell.playbookPosition.code} (${cell.contractTitle}) — escalado ao Sócio Gestor`,
          ruleReference: 'RBAC #A03',
          severity: 'WARNING',
        },
        ...prev.auditLogs,
      ],
    }));

    showToast(
      'Solicitação Escalada ao Sócio Gestor (Dr. Henrique)',
      `Registro gravado na Trilha de Auditoria. Alçada de aprovação do Playbook ${cell.playbookPosition.code} é exclusiva do Sócio.`,
      'INFO'
    );
  };

  const handleToggleSimulateExpired = (exceptionId: string) => {
    setState((prev) => {
      const target = prev.exceptions.find((e) => e.id === exceptionId);
      const nextExpired = !target?.simulatedExpired;
      return {
        ...prev,
        exceptions: prev.exceptions.map((e) =>
          e.id === exceptionId ? { ...e, simulatedExpired: nextExpired } : e
        ),
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: 'MOTOR_VIGENCIA',
            actorRole: 'SISTEMA',
            eventType: 'SIMULACAO_EXCECAO',
            summary: nextExpired
              ? 'Exceção WhatsApp #42 simulada como EXPIRADA — Multa Rescisória do MSA Cliente Alpha bloqueada'
              : 'Validade da Exceção WhatsApp #42 restaurada até 31/12/2026',
            ruleReference: 'REGRA #R02',
            severity: nextExpired ? 'CRITICAL' : 'INFO',
          },
          ...prev.auditLogs,
        ],
      };
    });
  };

  const handleToggleSimulateWrongClient = (exceptionId: string) => {
    setState((prev) => {
      const target = prev.exceptions.find((e) => e.id === exceptionId);
      const nextWrong = !target?.simulatedWrongClient;
      return {
        ...prev,
        exceptions: prev.exceptions.map((e) =>
          e.id === exceptionId ? { ...e, simulatedWrongClient: nextWrong } : e
        ),
        auditLogs: [
          {
            id: `LOG_${Date.now()}`,
            timestamp: formatNowTime(),
            actor: 'MOTOR_VIGENCIA',
            actorRole: 'SISTEMA',
            eventType: 'SIMULACAO_EXCECAO',
            summary: nextWrong
              ? 'Violação de escopo simulada na Exceção #42 (Cliente Gama ≠ Cliente Alpha) — bloqueio imediato'
              : 'Escopo de cliente da Exceção WhatsApp #42 restaurado para Cliente Alpha',
            ruleReference: 'REGRA #R02',
            severity: nextWrong ? 'CRITICAL' : 'INFO',
          },
          ...prev.auditLogs,
        ],
      };
    });
  };

  const handleRecordSuggestionDecision = (summary: string, severity: 'INFO' | 'SUCCESS' | 'WARNING') => {
    setState((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: `LOG_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: formatNowTime(),
          actor: `${activeProfile.name} (${activeProfile.shortRole})`,
          actorRole: state.activeRole,
          eventType: 'DECISAO_SUGESTAO',
          summary,
          ruleReference: 'REVISÃO DE CLÁUSULA',
          severity,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const handleRequestCommercialException = (contractTitle: string) => {
    setState((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: `LOG_${Date.now()}`,
          timestamp: formatNowTime(),
          actor: `${activeProfile.name} (COMERCIAL)`,
          actorRole: 'COMERCIAL',
          eventType: 'NOVA_EXCECAO',
          summary: `Solicitação comercial de exceção registrada para ${contractTitle} — aguardando análise do Sócio`,
          ruleReference: 'FLUXO #C01',
          severity: 'INFO',
        },
        ...prev.auditLogs,
      ],
    }));

    showToast(
      'Solicitação Comercial Enviada ao Jurídico',
      `O pedido de flexibilização para ${contractTitle} foi registrado para avaliação do Dr. Henrique.`,
      'INFO'
    );
  };

  const goToRadar = () => {
    if (window.location.hash.startsWith('#c-')) {
      history.pushState('', document.title, window.location.pathname + window.location.search);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
    setActiveScreen('RADAR');
  };

  const navGroups: {
    title: string;
    items: { id: ScreenId; label: string; icon: LucideIcon; badge?: number; urgent?: boolean }[];
  }[] = [
    {
      title: 'Dia a dia',
      items: [
        { id: 'RADAR', label: 'Pendências do dia', icon: Inbox, badge: 5, urgent: true },
        { id: 'REVISAO_LEITURA', label: 'Leituras a confirmar', icon: FileCheck2, badge: radarMetrics.pendingReadingReviewCount },
        { id: 'MATRIZ', label: 'Situação dos contratos', icon: LayoutGrid, badge: radarMetrics.quebradoCount, urgent: true },
        { id: 'AGENTE', label: 'Assistente jurídico', icon: MessagesSquare },
      ],
    },
    {
      title: 'Base do escritório',
      items: [
        { id: 'PLAYBOOK', label: 'Teses e legislação', icon: BookOpen },
        { id: 'EXCECOES', label: 'Exceções aprovadas', icon: BadgeCheck, badge: radarMetrics.excecaoCount },
      ],
    },
    {
      title: 'Controle',
      items: [{ id: 'GOVERNANCA', label: 'Auditoria e qualidade', icon: ShieldCheck }],
    },
  ];

  const currentEvaluatedCell = selectedCellCoord
    ? evaluateCell(state, selectedCellCoord.contractId, selectedCellCoord.clauseKey)
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] text-[#0F172A]">
      <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setNavOpen((open) => !open)}
            aria-expanded={navOpen}
            aria-controls="app-sidebar"
            aria-label={navOpen ? 'Fechar menu' : 'Abrir menu'}
            className="lg:hidden inline-flex w-9 h-9 items-center justify-center rounded-full border border-[#E2E8F0] text-[#0A192F] hover:border-[#CBD5E1] cursor-pointer"
          >
            {navOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Menu className="w-4 h-4" aria-hidden="true" />}
          </button>
          <button type="button" onClick={goToRadar} aria-label="Ir para Pendências do dia" className="cursor-pointer">
            <SpinalLogo size="sm" />
          </button>
          <span className="hidden md:inline-block h-5 w-px bg-[#E2E8F0]" aria-hidden="true" />
          <div className="hidden md:block min-w-0 text-xs leading-tight">
            <div className="font-medium text-[#0A192F] truncate">Lins &amp; Moraes Advogados</div>
            <div className="text-[#64748B]">05/12/2026</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleToggleLei14905(!state.lei14905Active)}
            aria-pressed={state.lei14905Active}
            className={`hidden sm:inline-flex h-9 px-3.5 rounded-full border text-xs font-medium items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              state.lei14905Active
                ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF] hover:border-[#E11D48]'
                : 'bg-white text-[#334155] border-[#E2E8F0] hover:border-[#CBD5E1]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{state.lei14905Active ? 'Lei 14.905/24 em vigor' : 'Simular Lei 14.905/24'}</span>
          </button>

          <label htmlFor="persona-select" className="sr-only">
            Perfil em uso
          </label>
          <div className="relative flex items-center h-9 rounded-full border border-[#E2E8F0] bg-white pl-3 pr-2 focus-within:ring-2 focus-within:ring-[#2563EB]/30 hover:border-[#CBD5E1]">
            <span className="w-2 h-2 rounded-full bg-[#10B981] mr-2 shrink-0" aria-hidden="true" />
            <select
              id="persona-select"
              value={state.activeRole}
              onChange={(e) => handleSelectRole(e.target.value as RoleId)}
              className="appearance-none bg-transparent text-xs font-medium text-[#0A192F] pr-5 max-w-[150px] sm:max-w-[230px] truncate focus:outline-none cursor-pointer"
            >
              <option value="SOCIO_APROVADOR">Dr. Henrique Nogueira · Sócio gestor</option>
              <option value="ADVOGADO_SENIOR">Dra. Marina Costa · Advogada sênior</option>
              <option value="ADVOGADO_JUNIOR">João Tanaka · Associado</option>
              <option value="COMERCIAL">Camila Rocha · Comercial</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B] -ml-4 pointer-events-none" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={onLogout}
            title={`Sair da conta ${userEmail}`}
            className="h-9 px-3 rounded-full text-xs font-medium text-[#334155] flex items-center gap-1.5 hover:bg-[#F1F5F9] hover:text-[#0A192F] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex">
        {navOpen && (
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setNavOpen(false)}
            className="lg:hidden fixed inset-0 top-16 z-20 bg-[#0A192F]/20"
          />
        )}
        <aside
          id="app-sidebar"
          className={`${
            navOpen ? 'flex' : 'hidden'
          } lg:flex fixed lg:sticky top-16 bottom-0 lg:h-[calc(100vh-4rem)] z-20 w-[248px] shrink-0 bg-white border-r border-[#E2E8F0] flex-col justify-between overflow-y-auto px-3 py-5`}
        >
          <nav aria-label="Navegação principal" className="space-y-6">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-3 pb-1 text-[11px] font-medium text-[#94A3B8]">{group.title}</div>
                {group.items.map(({ id, label, icon: Icon, badge, urgent }) => {
                  const isActive = activeScreen === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setNavOpen(false);
                        if (id === 'RADAR') goToRadar();
                        else setActiveScreen(id);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full h-10 px-3 rounded-xl text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0A192F] text-white font-medium'
                          : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0A192F]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#93C5FD]' : 'text-[#64748B]'}`} aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </span>
                      {badge !== undefined && badge > 0 && (
                        <span
                          className={`min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                            isActive
                              ? 'bg-white/15 text-white'
                              : urgent
                              ? 'bg-[#FFF1F2] text-[#BE123C]'
                              : 'bg-[#F1F5F9] text-[#475569]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="mt-6 pt-4 border-t border-[#E2E8F0] px-3 space-y-3 text-[11px] text-[#64748B]">
            <div>
              <div className="text-xs font-medium text-[#0A192F]">{activeProfile.name}</div>
              <div>{activeProfile.roleLabel}</div>
              <div className="mt-1 text-[#1E3A8A]">
                Carteira:{' '}
                {activeProfile.allowedClients.includes('*') ? 'todas' : activeProfile.allowedClients.join(', ')}
              </div>
            </div>
            <dl className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <dt>Revisão</dt>
                <dd className="font-medium text-[#0A192F]">
                  {state.modo_operacao === 'piloto_sombra'
                    ? '100% humana'
                    : state.modo_operacao === 'producao'
                    ? 'Automática segura'
                    : 'Teste guiado'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>Precisão da leitura</dt>
                <dd className="font-medium text-[#047857]">98,5%</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>Lei 14.905/2024</dt>
                <dd className={`font-medium ${state.lei14905Active ? 'text-[#BE123C]' : 'text-[#047857]'}`}>
                  {state.lei14905Active ? 'Em vigor' : 'Texto anterior'}
                </dd>
              </div>
            </dl>
            <div className="truncate" title={userEmail}>
              {userEmail}
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1360px]">
          {toastMessage && (
            <div
              role="status"
              className={`mb-6 p-4 rounded-2xl border flex items-center justify-between gap-4 shadow-sm ${
                toastMessage.type === 'ALERT'
                  ? 'bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]'
                  : toastMessage.type === 'SUCCESS'
                  ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                  : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
              }`}
            >
              <div className="flex items-center gap-3">
                {toastMessage.type === 'ALERT' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#E11D48]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#10B981]" />
                )}
                <div className="text-xs">
                  <span className="font-semibold">{toastMessage.title}</span>
                  <span className="mx-2">·</span>
                  <span>{toastMessage.detail}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="px-3 py-1 rounded-full bg-white/80 hover:bg-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Fechar
              </button>
            </div>
          )}

          {activeScreen === 'RADAR' && (
            <RadarScreen
              state={state}
              selectedClientFilter={radarClientFilter}
              expandedContractId={expandedContractId}
              initialDrilldown={radarInitialDrilldown}
              onSelectClientFilter={setRadarClientFilter}
              onToggleExpandContract={(contractId) =>
                setExpandedContractId((prev) => (prev === contractId ? null : contractId))
              }
              onNavigateToMatrix={() => setActiveScreen('MATRIZ')}
              onNavigateToReadingQueue={handleNavigateToReadingQueue}
              onOpenContractExcerpt={handleOpenContractExcerpt}
              onOpenInvestigativeAgent={handleOpenInvestigativeAgent}
              onNavigateToPlaybook={() => setActiveScreen('PLAYBOOK')}
              onNavigateToException={() => setActiveScreen('EXCECOES')}
              onRequestCommercialException={handleRequestCommercialException}
              onChangeOperationMode={handleChangeOperationMode}
              onRegisterCentralEvent={handleRegisterCentralEvent}
              onDecideExceptionDraft={handleDecideExceptionDraft}
              onRecordSuggestionDecision={handleRecordSuggestionDecision}
            />
          )}

          {activeScreen === 'REVISAO_LEITURA' && (
            <ReadingReviewScreen
              state={state}
              selectedCellId={selectedReadingCellId}
              onSelectCellId={setSelectedReadingCellId}
              onConfirmReading={handleConfirmReading}
              onOpenExcerptModal={handleOpenContractExcerpt}
              onNavigateToRadarAlert={() => {
                setRadarInitialDrilldown('ALERTAS_REVISAO');
                setActiveScreen('RADAR');
              }}
            />
          )}

          {activeScreen === 'MATRIZ' && (
            <MatrixScreen
              state={state}
              selectedCellKey={selectedCellCoord}
              onSelectCell={(cell) =>
                setSelectedCellCoord({
                  contractId: cell.contractId,
                  clauseKey: cell.clauseKey,
                })
              }
            />
          )}

          {activeScreen === 'AGENTE' && (
            <InvestigativeAgentPanel
              state={state}
              initialContractId={agentAnchor.contractId}
              initialQuestion={agentAnchor.question}
              onNavigateToRadar={(clientFilter) => {
                if (clientFilter) setRadarClientFilter(clientFilter);
                setActiveScreen('RADAR');
              }}
              onOpenContractExcerpt={handleOpenContractExcerpt}
              onNavigateToPlaybook={() => setActiveScreen('PLAYBOOK')}
              onNavigateToException={() => setActiveScreen('EXCECOES')}
              onNavigateToReadingQueue={handleNavigateToReadingQueue}
            />
          )}

          {activeScreen === 'PLAYBOOK' && (
            <PlaybookScreen
              state={state}
              onToggleLei14905={handleToggleLei14905}
              onInspectPlaybookInMatrix={(clauseKey) => {
                setActiveScreen('MATRIZ');
                setSelectedCellCoord({ contractId: 'CTR_ALPHA', clauseKey });
              }}
            />
          )}

          {activeScreen === 'EXCECOES' && (
            <ExceptionsScreen
              state={state}
              onToggleSimulateExpired={handleToggleSimulateExpired}
              onToggleSimulateWrongClient={handleToggleSimulateWrongClient}
              onInspectExceptionInMatrix={(contractId, clauseKey) => {
                setActiveScreen('MATRIZ');
                setSelectedCellCoord({ contractId, clauseKey });
              }}
              onOpenContractExcerpt={handleOpenContractExcerpt}
              onNavigateToClientRadar={(clientName, contractId) => {
                setRadarClientFilter(clientName);
                setExpandedContractId(contractId);
                setActiveScreen('RADAR');
              }}
            />
          )}

          {activeScreen === 'GOVERNANCA' && (
            <GovernanceScreen
              state={state}
              onSelectRole={handleSelectRole}
              onSubmitBlindAudit={handleSubmitBlindAudit}
              onTriggerCalibrationEvent={handleTriggerCalibrationEvent}
              onRunRecalibration={handleRunRecalibration}
            />
          )}
        </main>
      </div>

      {/* Right Slide-Over Inspector Drawer */}
      <InspectorDrawer
        cell={currentEvaluatedCell}
        state={state}
        onClose={() => setSelectedCellCoord(null)}
        onApprovePlaybook={handleApprovePlaybook}
        onEscalateToPartner={handleEscalateToPartner}
        onResetPlaybookDate={handleResetPlaybookDate}
        onOpenContractExcerpt={(contractId, clauseKey) => {
          setSelectedCellCoord(null);
          handleOpenContractExcerpt(contractId, clauseKey);
        }}
        onOpenInvestigativeAgent={handleOpenInvestigativeAgent}
        onOpenReadingQueue={(cellId) => {
          setSelectedCellCoord(null);
          handleNavigateToReadingQueue(cellId);
        }}
      />

      {/* Deep-Linked Contract Excerpt Viewer Modal */}
      <ContractExcerptModal
        isOpen={excerptModalState.isOpen}
        contractId={excerptModalState.contractId}
        focusedClauseKey={excerptModalState.clauseKey}
        state={state}
        onClose={() => setExcerptModalState((prev) => ({ ...prev, isOpen: false }))}
        onChangeFocusedClause={(clauseKey) =>
          setExcerptModalState((prev) => ({ ...prev, clauseKey }))
        }
        onNavigateToRadarClient={(clientName, contractId) => {
          setRadarClientFilter(clientName);
          if (contractId) setExpandedContractId(contractId);
          setActiveScreen('RADAR');
        }}
        onNavigateToPlaybook={() => setActiveScreen('PLAYBOOK')}
        onNavigateToException={() => setActiveScreen('EXCECOES')}
        onOpenInvestigativeAgent={handleOpenInvestigativeAgent}
        onApprovePlaybook={handleApprovePlaybook}
        onEscalateToPartner={handleEscalateToPartner}
      />
    </div>
  );
}
