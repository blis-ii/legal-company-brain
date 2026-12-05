export type RoleId = 'SOCIO_APROVADOR' | 'ADVOGADO_SENIOR' | 'ADVOGADO_JUNIOR' | 'COMERCIAL';

export type OperationMode = 'simulacao' | 'piloto_sombra' | 'producao';

export type ReadingStatus = 'auto' | 'revisar' | 'confirmado_humano';

export type CellStatus =
  | 'VIGENTE'
  | 'EXCECAO'
  | 'QUEBRADO'
  | 'RESTRITO'
  | 'AGUARDANDO_CONFIRMACAO_LEITURA';

export type AlertCategory = 'LEGISLACAO' | 'EXCECAO' | 'OUTROS';

export type CentralEventAction = 'resolvido' | 'nao_se_aplica' | 'adiado';

export type PartnerDecisionType = 'aprovar' | 'recusar' | 'aprovar_com_prazo';

export type ExcerptHighlightType =
  | 'CLAUSULA_ALTERADA'
  | 'CLAUSULA_EXCLUIDA'
  | 'CLAUSULA_EXCECAO'
  | 'CLAUSULA_VIGENTE'
  | 'LEITURA_INCERTA';

export interface PersonaProfile {
  id: RoleId;
  name: string;
  roleLabel: string;
  shortRole: string;
  scopeLabel: string;
  scopeDescription: string;
  allowedClients: string[]; // '*' for global
  assignedContractIds?: string[];
  canReadGlobalContext: boolean;
  canViewThirdPartyExceptions: boolean;
  canInvokeAI: boolean;
  canReviewReadings: boolean; // Associado / Revisor + Sócio can operate Fila de Revisão de Leitura
  canRegisterCentralEvents: boolean; // Resolvido / Não se aplica / Adiado
  canApprovePlaybook: boolean; // Exclusivo Sócio
  canDecideExceptionDrafts: boolean; // Exclusivo Sócio (Aprovar / Recusar / Aprovar com prazo)
  canManageCalibrationAndBlindAudit: boolean; // Exclusivo Sócio
  canCreateException: boolean;
  canSimulateLaw: boolean;
}

export interface RawLLMReadingRun {
  runIndex: number; // 1..5
  extractedValue: string;
  extractedNormalizedKey: string;
  citedExcerpt: string;
  agreesWithMajority: boolean;
  confidenceNote: string;
}

export interface ClauseReadingRecord {
  cellId: string; // `${contractId}__${clauseKey}`
  contractId: string;
  clauseKey: ClauseKey;
  status_leitura: ReadingStatus;
  leituras_brutas: RawLLMReadingRun[]; // 5 executions
  concordancia: number; // float e.g. 0.60 (3/5), 0.80 (4/5), 1.00 (5/5)
  valor_final: string;
  modelo_id: string;
  prompt_versao: string;
  calibracao_id: string;
  revisado_por?: string;
  timestamp_leitura: string;
  timestamp_confirmacao?: string;
  // What the deterministic rule outcome is once confirmed/auto
  hasRuleConflictAfterConfirmation?: boolean;
}

export interface CentralAlertEvent {
  evento_id: string;
  alerta_id: string;
  tipo_alerta: AlertCategory;
  posicao_playbook_id: string;
  acao: CentralEventAction;
  usuario_id: string;
  perfil: RoleId;
  timestamp: string;
}

export interface ExceptionDraftRequest {
  rascunho_id: string;
  contrato_id: string;
  contrato_titulo: string;
  posicao_playbook_id: string;
  clause_key: ClauseKey;
  clause_number: string;
  cliente_id: string;
  valor_contrato: string;
  valor_numerico_milhoes: number;
  categoria_fornecedor: string;
  solicitante: string;
  justificativa_comercial: string;
  redacao_solicitada: string;
  status: 'PENDENTE_SOCIO' | 'APROVADO' | 'APROVADO_COM_PRAZO' | 'RECUSADO';
  decisao_vinculada_id?: string;
}

export interface PartnerDecisionRecord {
  decisao_id: string;
  rascunho_id: string;
  contrato_id: string;
  contrato_titulo: string;
  posicao_playbook_id: string;
  cliente_id: string;
  valor_contrato: string;
  categoria_fornecedor: string;
  decisao: PartnerDecisionType;
  data_validade?: string;
  excecao_criada_id?: string;
  chance_aprovacao_prevista: number; // 0..1 snapshot at decision moment
  socio_id: string;
  timestamp: string;
}

export interface CalibrationRecord {
  calibracao_id: string;
  modelo_id: string;
  prompt_versao: string;
  tipo_contrato: string;
  posicao_playbook_id?: string;
  limite_concordancia: number; // e.g. 0.80 (or elevated to 1.00 under automatic protection)
  limites_por_posicao: Record<string, number>;
  taxa_aceite_auto: number; // e.g. 0.90
  n_leituras_avaliadas: number; // e.g. 200
  n_erros: number; // e.g. 0
  clopper_pearson_upper_95: number; // e.g. 0.0149
  meta_erro_maximo: number; // e.g. 0.05
  rotulos_desde_calibracao: number; // trigger at >= 200
  origem: OperationMode;
  status: 'ativa' | 'arquivada';
  protecao_automatica_ativa: boolean;
  triggers_ativos: {
    troca_modelo_ou_prompt: boolean;
    novo_tipo_contrato: boolean;
    limite_200_rotulos: boolean;
    erro_amostral_acima_meta: boolean;
  };
}

export interface BlindSampleAuditRecord {
  auditoria_id: string;
  semana_ref: string;
  celula_id: string;
  contrato_id: string;
  contrato_titulo: string;
  clausula_key: ClauseKey;
  clausula_numero: string;
  trecho_documento: string;
  opcoes_padrao_revisor: string[];
  valor_aceito_auto: string; // Hidden in UI while status === 'PENDENTE_CEGO'
  valor_revisor_cego?: string;
  status_auditoria: 'PENDENTE_CEGO' | 'CONCLUIDA';
  erro_detectado?: boolean;
  calibracao_id: string;
  revisor_id?: string;
  timestamp?: string;
}

export interface LegalNorm {
  id: string;
  code: string;
  shortLabel: string;
  title: string;
  effectiveDate: string;
  formattedDate: string;
  previousText: string;
  currentText: string;
  isNewLawActive: boolean;
  linkedPlaybookIds: string[];
  impactSummary: string;
}

export type ClauseKey = 'JUROS_MORA' | 'INCIDENTE_LGPD' | 'MULTA_RESCISORIA' | 'LIMITE_RESP';

export interface PlaybookPosition {
  id: string;
  code: string;
  clauseColumnKey: ClauseKey;
  title: string;
  shortTitle: string;
  owner: string;
  lastReviewDate: string;
  formattedReviewDate: string;
  versionLabel: string;
  linkedNormId: string;
  standardText: string;
  updatedProposedText: string;
  rationale: string;
}

export interface LegalException {
  id: string;
  code: string;
  channel: 'WHATSAPP' | 'EMAIL' | 'DECISAO_SOCIO';
  sender: string;
  senderRole: string;
  capturedAt: string;
  messageQuote: string;
  owner: string;
  targetClient: string;
  targetContractId: string;
  clauseKey: ClauseKey;
  playbookId: string;
  validUntil: string;
  formattedValidUntil: string;
  daysUntilExpiration: number;
  exceptionRuleSummary: string;
  proposedClauseText: string;
  simulatedExpired?: boolean;
  simulatedWrongClient?: boolean;
}

export interface ContractDeadline {
  id: string;
  contractId: string;
  contractTitle: string;
  clientName: string;
  type: 'RENOVACAO_AUTOMATICA' | 'JANELA_AVISO_PREVIO' | 'EXPIRACAO_EXCECAO' | 'REVISAO_PLAYBOOK';
  typeLabel: string;
  dueDateFormatted: string;
  daysRemaining: number;
  urgency: 'CRITICO' | 'ATENCAO' | 'NORMAL';
  description: string;
  targetClauseKey: ClauseKey;
  linkedExceptionId?: string;
  linkedPlaybookId?: string;
}

export interface CategorizedReviewAlert {
  id: string;
  category: AlertCategory;
  categoryLabel: string;
  severity: 'CRITICO' | 'ATENCAO';
  contractId: string;
  contractTitle: string;
  contractVersion: string;
  clientName: string;
  clauseKey: ClauseKey;
  clauseNumber: string;
  clauseTitle: string;
  highlightType: ExcerptHighlightType;
  title: string;
  summary: string;
  triggerSourceLabel: string;
  playbookId: string;
  normId: string;
  exceptionId?: string;
  priorityScore: number;
  priorityReason: string;
  lastEventAction?: CentralEventAction;
}

export interface ContractRow {
  id: string;
  title: string;
  contractType: string;
  versionLabel: string;
  clientName: string;
  portfolioLabel: string;
  lastReviewFormatted: string;
  lastReviewDate: string;
  assignedLawyer: string;
  contractValue: string;
  effectivePeriod: string;
  renewalNoticeWindow: string;
  clauses: Record<
    ClauseKey,
    {
      clauseNumber: string;
      currentDraftText: string;
      exceptionId?: string;
      otherAlertTrigger?: {
        highlightType: ExcerptHighlightType;
        title: string;
        summary: string;
        sourceLabel: string;
        missingOrDivergentText: string;
      };
    }
  >;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  eventType:
    | 'ALERTA_CASCATA'
    | 'ACAO_BLOQUEADA'
    | 'APROVACAO_PLAYBOOK'
    | 'SIMULACAO_EXCECAO'
    | 'TROCA_PERFIL'
    | 'NOVA_EXCECAO'
    | 'DEEP_LINK_INSPECAO'
    | 'CONSULTA_AGENTE'
    | 'PORTAO_ESTATISTICO'
    | 'EVENTO_CENTRAL'
    | 'DECISAO_SOCIO'
    | 'AUDITORIA_AMOSTRAL'
    | 'RECALIBRACAO'
    | 'DECISAO_SUGESTAO';
  summary: string;
  ruleReference: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'SUCCESS';
}

export interface EvaluatedCell {
  cellId: string;
  contractId: string;
  contractTitle: string;
  contractVersion: string;
  clientName: string;
  clauseKey: ClauseKey;
  clauseNumber: string;
  clauseTitle: string;
  status: CellStatus;
  status_juridico:
    | 'VIGENTE'
    | 'EXCECAO'
    | 'QUEBRADO'
    | 'RESTRITO'
    | 'AGUARDANDO_CONFIRMACAO_LEITURA';
  readingRecord: ClauseReadingRecord;
  effectiveReadingStatus: ReadingStatus;
  badgeText: string;
  sourceTag: string;
  hasDateConflict: boolean;
  highlightType: ExcerptHighlightType;
  ruleId: string;
  ruleTitle: string;
  ruleExpression: string;
  ruleResultText: string;
  playbookPosition: PlaybookPosition;
  linkedNorm: LegalNorm;
  linkedException?: LegalException;
  isExceptionRestrictedToProfile: boolean;
  beforeText: string;
  afterText: string;
  omissionOrDivergenceNote?: string;
  aiAnalysis: string;
  aiCitations: string[];
  dependencyNodes: {
    normNode: string;
    playbookNode: string;
    exceptionNode?: string;
    affectedContracts: string[];
  };
}

export interface InvestigativeTimelineNode {
  id: string;
  dateLabel: string;
  title: string;
  description: string;
  nodeType:
    | 'ORIGEM_LEITURA'
    | 'PORTAO_BLOQUEADO'
    | 'PLAYBOOK'
    | 'EXCECAO'
    | 'LEGISLACAO'
    | 'CONFLITO_MINUTA'
    | 'DIVERGENCIA_OUTROS';
  statusColor: 'GREEN' | 'AMBER' | 'RED' | 'SLATE';
  linkLabel: string;
  linkTarget: {
    type:
      | 'OPEN_READING_QUEUE'
      | 'OPEN_PLAYBOOK'
      | 'OPEN_EXCEPTION'
      | 'OPEN_NORM'
      | 'OPEN_CONTRACT_EXCERPT';
    contractId: string;
    clauseKey: ClauseKey;
    cellId?: string;
    playbookId?: string;
    normId?: string;
    exceptionId?: string;
  };
}

export interface InvestigativeAgentResponse {
  contractId: string;
  contractTitle: string;
  clientName: string;
  questionAsked: string;
  isBlockedByStatisticalGate: boolean;
  pendingReadingCellId?: string;
  executiveDiagnosis: string;
  diagnosisSeverity: 'AGUARDANDO_LEITURA' | 'BLOQUEADO' | 'ATENCAO' | 'LIBERADO';
  filteredContextNote: string;
  timelineNodes: InvestigativeTimelineNode[];
  suggestedNextStep: {
    label: string;
    actionType:
      | 'OPEN_READING_QUEUE'
      | 'OPEN_EXCERPT_DIFF'
      | 'APPROVE_PLAYBOOK'
      | 'ESCALATE_TO_PARTNER';
    contractId: string;
    clauseKey: ClauseKey;
    cellId?: string;
    playbookId: string;
  };
}

export interface GovernanceState {
  activeRole: RoleId;
  modo_operacao: OperationMode;
  lei14905Active: boolean;
  referenceToday: string;
  playbookPositions: PlaybookPosition[];
  norms: LegalNorm[];
  exceptions: LegalException[];
  contracts: ContractRow[];
  deadlines: ContractDeadline[];
  leituras_clausula: Record<string, ClauseReadingRecord>;
  eventos_central: CentralAlertEvent[];
  rascunhos_excecao: ExceptionDraftRequest[];
  decisoes_socio: PartnerDecisionRecord[];
  calibracoes: CalibrationRecord[];
  auditorias_amostrais: BlindSampleAuditRecord[];
  auditLogs: AuditLogEntry[];
}

export const PERSONA_PROFILES: Record<RoleId, PersonaProfile> = {
  SOCIO_APROVADOR: {
    id: 'SOCIO_APROVADOR',
    name: 'Dr. Henrique Nogueira',
    roleLabel: 'Sócio Gestor',
    shortRole: 'SÓCIO',
    scopeLabel: 'Escopo Global • Nogueira, Bastos & Associados',
    scopeDescription:
      'Alçada exclusiva para aprovar ou recusar pedidos de exceção com prazo de validade, atualizar o padrão de qualidade da IA e conduzir o sorteio semanal de auditoria.',
    allowedClients: ['*'],
    canReadGlobalContext: true,
    canViewThirdPartyExceptions: true,
    canInvokeAI: true,
    canReviewReadings: true,
    canRegisterCentralEvents: true,
    canApprovePlaybook: true,
    canDecideExceptionDrafts: true,
    canManageCalibrationAndBlindAudit: true,
    canCreateException: true,
    canSimulateLaw: true,
  },
  ADVOGADO_SENIOR: {
    id: 'ADVOGADO_SENIOR',
    name: 'Dra. Marina Costa',
    roleLabel: 'Advogada Sênior / Revisora',
    shortRole: 'SÊNIOR',
    scopeLabel: 'Carteira Autorizada: Clientes Alpha & Gama',
    scopeDescription:
      'Confere cláusulas com dúvida na leitura automática e gerencia alertas da Central (Resolvido / Não se aplica / Adiado), sem alçada para aprovar exceções do Sócio.',
    allowedClients: ['Cliente Alpha', 'Cliente Gama'],
    canReadGlobalContext: false,
    canViewThirdPartyExceptions: false,
    canInvokeAI: true,
    canReviewReadings: true,
    canRegisterCentralEvents: true,
    canApprovePlaybook: false,
    canDecideExceptionDrafts: false,
    canManageCalibrationAndBlindAudit: false,
    canCreateException: false,
    canSimulateLaw: true,
  },
  ADVOGADO_JUNIOR: {
    id: 'ADVOGADO_JUNIOR',
    name: 'João Tanaka',
    roleLabel: 'Associado / Revisor de Leitura',
    shortRole: 'ASSOCIADO',
    scopeLabel: 'Escopo Restrito: Contratos Cliente Alpha + Conferência',
    scopeDescription:
      'Confere a leitura das cláusulas do Cliente Alpha e atualiza o status dos alertas, sem permissão para aprovar exceções ou alterar diretrizes do Playbook.',
    allowedClients: ['Cliente Alpha'],
    assignedContractIds: ['CTR_ALPHA', 'CTR_ALPHA_SAAS'],
    canReadGlobalContext: false,
    canViewThirdPartyExceptions: false,
    canInvokeAI: true,
    canReviewReadings: true,
    canRegisterCentralEvents: true,
    canApprovePlaybook: false,
    canDecideExceptionDrafts: false,
    canManageCalibrationAndBlindAudit: false,
    canCreateException: false,
    canSimulateLaw: true,
  },
  COMERCIAL: {
    id: 'COMERCIAL',
    name: 'Camila Rocha',
    roleLabel: 'Diretoria Comercial / Solicitante',
    shortRole: 'COMERCIAL',
    scopeLabel: 'Visão Executiva de Semáforo (Sem Teses Internas)',
    scopeDescription:
      'Visualiza exclusivamente o status executivo e submete rascunhos de pedido de exceção comercial para avaliação do Sócio Gestor.',
    allowedClients: ['Cliente Alpha', 'Cliente Gama'],
    canReadGlobalContext: false,
    canViewThirdPartyExceptions: false,
    canInvokeAI: false,
    canReviewReadings: false,
    canRegisterCentralEvents: false,
    canApprovePlaybook: false,
    canDecideExceptionDrafts: false,
    canManageCalibrationAndBlindAudit: false,
    canCreateException: true,
    canSimulateLaw: false,
  },
};

export const CLAUSE_COLUMNS: {
  key: ClauseKey;
  label: string;
  playbookCode: string;
  clauseNumber: string;
}[] = [
  { key: 'JUROS_MORA', label: 'Juros de Mora', playbookCode: '#P01', clauseNumber: 'Cláusula 8.2' },
  { key: 'INCIDENTE_LGPD', label: 'Incidente LGPD', playbookCode: '#P02', clauseNumber: 'Cláusula 11.4' },
  { key: 'MULTA_RESCISORIA', label: 'Multa Rescisória', playbookCode: '#P03', clauseNumber: 'Cláusula 14.1' },
  { key: 'LIMITE_RESP', label: 'Limite de Resp.', playbookCode: '#P04', clauseNumber: 'Cláusula 16.3' },
];

// ============================================================================
// EXACT STATISTICAL ENGINE: CLOPPER-PEARSON 95% UPPER BOUND (BINOMIAL / BETA)
// ============================================================================

function logGamma(z: number): number {
  const c = [
    76.18009172947146,
    -86.50532032941677,
    24.01409824083091,
    -1.231739572450155,
    0.001208650973866179,
    -0.000005395239384953,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) {
    y += 1;
    ser += c[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1.0;
  const qam = a - 1.0;
  let c = 1.0;
  let d = 1.0 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1.0 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1.0 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1.0 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1.0 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1.0 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1.0 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1.0 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1.0) < EPS) break;
  }
  return h;
}

/**
 * Regularized incomplete beta function I_x(a, b)
 */
export function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1.0 - x)
  );
  if (x < (a + 1.0) / (a + b + 2.0)) {
    return (bt * betacf(a, b, x)) / a;
  } else {
    return 1.0 - (bt * betacf(b, a, 1.0 - x)) / b;
  }
}

/**
 * Exact Clopper-Pearson one-sided 95% upper confidence bound for binomial error rate:
 * Equivalent to scipy.stats.beta.ppf(1 - alpha, k + 1, n - k) where confidence = 1 - alpha (default 0.95).
 * When k = 0, closed form is 1 - alpha^(1/n):
 * - k = 0, n = 60  -> 0.048706 <= 0.05 (5%)
 * - k = 0, n = 300 -> 0.009939 <= 0.01 (1%)
 */
export function calculateClopperPearsonUpper95(
  k: number,
  n: number,
  confidenceLevel = 0.95
): number {
  if (n <= 0) return 1.0;
  if (k >= n) return 1.0;
  if (k <= 0) {
    const alpha = 1.0 - confidenceLevel;
    return 1.0 - Math.pow(alpha, 1.0 / n);
  }
  const a = k + 1;
  const b = n - k;
  let low = 0.0;
  let high = 1.0;
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (low + high);
    const cdf = regularizedIncompleteBeta(mid, a, b);
    if (cdf < confidenceLevel) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return 0.5 * (low + high);
}

/**
 * Exact two-sided Clopper-Pearson 95% confidence interval [lower, upper]
 * used for partner approval probability estimation.
 */
export function calculateClopperPearsonInterval95(
  successes: number,
  trials: number
): { rate: number; lower95: number; upper95: number } {
  if (trials <= 0) {
    return { rate: 0.5, lower95: 0.1, upper95: 0.9 };
  }
  const rate = successes / trials;
  const lower95 =
    successes <= 0
      ? 0.0
      : 1.0 - calculateClopperPearsonUpper95(trials - successes, trials, 0.975);
  const upper95 =
    successes >= trials
      ? 1.0
      : calculateClopperPearsonUpper95(successes, trials, 0.975);
  return { rate, lower95, upper95 };
}

// ============================================================================
// INITIAL STATE FACTORY WITH 5x LLM READINGS, CALIBRATION, BLIND AUDITS & DRAFTS
// ============================================================================

function build5xReadingsMap(): Record<string, ClauseReadingRecord> {
  const cells: Array<{
    contractId: string;
    clauseKey: ClauseKey;
    concordancia: number;
    status_leitura: ReadingStatus;
    revisado_por?: string;
    timestamp_confirmacao?: string;
    majorityValue: string;
    minorityValue?: string;
    majorityExcerpt: string;
    minorityExcerpt?: string;
  }> = [
    // CTR_ALPHA
    {
      contractId: 'CTR_ALPHA',
      clauseKey: 'JUROS_MORA',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'IPCA + Juros de Mora de 1% a.m. (Art. 406 CC redação 2002)',
      majorityExcerpt: 'Cláusula 8.2 — incidirá correção monetária pelo IPCA acumulada com juros moratórios fixos de 1% ao mês, nos termos da redação anterior do Art. 406 do Código Civil.',
    },
    {
      contractId: 'CTR_ALPHA',
      clauseKey: 'INCIDENTE_LGPD',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Notificação ao Controlador em 24h / ANPD em 3 dias úteis (Res. ANPD 15/2024)',
      majorityExcerpt: 'Cláusula 11.4 — O Operador notificará o Controlador em até 24 horas, viabilizando a comunicação à ANPD no prazo legal de 3 dias úteis.',
    },
    {
      contractId: 'CTR_ALPHA',
      clauseKey: 'MULTA_RESCISORIA',
      concordancia: 0.8,
      status_leitura: 'confirmado_humano',
      revisado_por: 'João Tanaka (Associado)',
      timestamp_confirmacao: '15/05/2026 14:20',
      majorityValue: 'Multa compensatória reduzida para 10% sobre saldo residual (Exceção WhatsApp #42)',
      minorityValue: 'Multa compensatória de 10% sem referência expressa ao Art. 412 CC',
      majorityExcerpt: 'Cláusula 14.1 — sujeitará a Parte denunciante à multa compensatória reduzida de 10% sobre o saldo contratual, amparada pela Exceção WhatsApp #42.',
      minorityExcerpt: 'Cláusula 14.1 — multa compensatória reduzida de 10% (dez por cento).',
    },
    {
      contractId: 'CTR_ALPHA',
      clauseKey: 'LIMITE_RESP',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Cap Indenizatório de 100% do valor anual faturado (Playbook v3.2)',
      majorityExcerpt: 'Cláusula 16.3 — Limite global de indenização fixado em 100% do valor anual faturado.',
    },

    // CTR_ALPHA_SAAS — Has a 3/5 (0.60) reading divergence in INCIDENTE_LGPD -> status_leitura = "revisar"!
    {
      contractId: 'CTR_ALPHA_SAAS',
      clauseKey: 'JUROS_MORA',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Taxa Legal (SELIC deduzido IPCA) conforme Lei 14.905/2024',
      majorityExcerpt: 'Cláusula 8.2 — Juros moratórios calculados pela Taxa Legal (SELIC deduzido IPCA) conforme Lei 14.905/2024.',
    },
    {
      contractId: 'CTR_ALPHA_SAAS',
      clauseKey: 'INCIDENTE_LGPD',
      concordancia: 0.6, // 3/5 < 0.80 threshold -> BLOCKED BY STATISTICAL GATEKEEPER!
      status_leitura: 'revisar',
      majorityValue: 'Prazo de 3 dias úteis, porém OMITIDO o § 2º de controle de suboperadores internacionais (Divergência Drive vs. E-mail)',
      minorityValue: 'Cláusula 11.4 presente com notificação em 3 dias úteis (sem detecção do parágrafo suprimido no anexo)',
      majorityExcerpt: 'Cláusula 11.4 — Notificação em 3 dias úteis... [Ausência do § 2º sobre anuência prévia para suboperadores de nuvem fora do Brasil].',
      minorityExcerpt: 'Cláusula 11.4 — Notificação em 3 dias úteis nos termos da Resolução CD/ANPD nº 15/2024.',
    },
    {
      contractId: 'CTR_ALPHA_SAAS',
      clauseKey: 'MULTA_RESCISORIA',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Multa rescisória padrão de 20% sobre o saldo contratual (Playbook v3.0)',
      majorityExcerpt: 'Cláusula 14.1 — Multa rescisória padrão de 20% sobre o saldo contratual.',
    },
    {
      contractId: 'CTR_ALPHA_SAAS',
      clauseKey: 'LIMITE_RESP',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Cap Indenizatório padrão de 100% sobre faturamento anual',
      majorityExcerpt: 'Cláusula 16.3 — Cap indenizatório padrão de 100% sobre o faturamento anual (Playbook v3.2).',
    },

    // CTR_BETA
    {
      contractId: 'CTR_BETA',
      clauseKey: 'JUROS_MORA',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Art. 406 CC redação anterior (1% a.m.) + IPCA mensal',
      majorityExcerpt: 'Cláusula 8.2 — Juros moratórios segundo o Art. 406 do Código Civil (redação anterior à Lei 14.905/2024), c/c IPCA mensal.',
    },
    {
      contractId: 'CTR_BETA',
      clauseKey: 'INCIDENTE_LGPD',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Reporte em 3 dias úteis (Res. ANPD 15/2024) sob sigilo M&A Beta',
      majorityExcerpt: 'Cláusula 11.4 — Comunicação de incidente de dados em 3 dias úteis sob sigilo reforçado da carteira M&A Beta.',
    },
    {
      contractId: 'CTR_BETA',
      clauseKey: 'MULTA_RESCISORIA',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Multa rescisória padrão de 20% sobre valor da obrigação principal',
      majorityExcerpt: 'Cláusula 14.1 — Multa rescisória padrão de 20% sobre o valor da obrigação principal nos termos do Playbook v3.0.',
    },
    {
      contractId: 'CTR_BETA',
      clauseKey: 'LIMITE_RESP',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Cap de Responsabilidade reduzido a 50% (Exceção Sigilosa E-mail #19)',
      majorityExcerpt: 'Cláusula 16.3 — Limite global de responsabilidade reduzido a 50% conforme Exceção Sigilosa E-mail #19.',
    },

    // CTR_GAMA — Has a 3/5 (0.60) reading divergence in LIMITE_RESP -> status_leitura = "revisar"!
    {
      contractId: 'CTR_GAMA',
      clauseKey: 'JUROS_MORA',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Taxa Legal vigente na data do adimplemento (Lei 14.905/2024)',
      majorityExcerpt: 'Cláusula 8.2 — Encargos moratórios alinhados ao Playbook revisado, aplicando-se a taxa legal vigente.',
    },
    {
      contractId: 'CTR_GAMA',
      clauseKey: 'INCIDENTE_LGPD',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Prazo de 3 dias úteis para reporte à ANPD (Res. CD/ANPD nº 15/2024)',
      majorityExcerpt: 'Cláusula 11.4 — Prazo de 3 dias úteis para reporte de incidente relevante à ANPD.',
    },
    {
      contractId: 'CTR_GAMA',
      clauseKey: 'MULTA_RESCISORIA',
      concordancia: 1.0,
      status_leitura: 'auto',
      majorityValue: 'Penalidade rescisória padrão de 20% sobre saldo vincendo',
      majorityExcerpt: 'Cláusula 14.1 — Penalidade rescisória padrão de 20% sobre o saldo contratual vincendo.',
    },
    {
      contractId: 'CTR_GAMA',
      clauseKey: 'LIMITE_RESP',
      concordancia: 0.6, // 3/5 < 0.80 -> BLOCKED BY STATISTICAL GATEKEEPER!
      status_leitura: 'revisar',
      majorityValue: 'Conflito documental: Corpo principal prevê Cap de 100%, mas Aditivo Comercial #02 reduz teto para 75% sem aprovação no Cofre',
      minorityValue: 'Cap de Responsabilidade de 100% do valor anual conforme Cláusula 16.3 do instrumento principal',
      majorityExcerpt: 'Cláusula 16.3 (c/c Anexo Comercial #02, item 4) — Sub-limite indenizatório fixado em 75% do faturamento anual.',
      minorityExcerpt: 'Cláusula 16.3 — Responsabilidade limitada a 100% do valor anual do contrato de fornecimento.',
    },
  ];

  const map: Record<string, ClauseReadingRecord> = {};
  for (const item of cells) {
    const cellId = `${item.contractId}__${item.clauseKey}`;
    const agreeingCount = Math.round(item.concordancia * 5);
    const runs: RawLLMReadingRun[] = [];
    for (let i = 1; i <= 5; i++) {
      const agrees = i <= agreeingCount;
      runs.push({
        runIndex: i,
        extractedValue: agrees ? item.majorityValue : item.minorityValue || item.majorityValue,
        extractedNormalizedKey: agrees ? 'LEITURA_MAIORIA' : 'LEITURA_DIVERGENTE',
        citedExcerpt: agrees ? item.majorityExcerpt : item.minorityExcerpt || item.majorityExcerpt,
        agreesWithMajority: agrees,
        confidenceNote: agrees
          ? `Execução #${i} extraiu valor convergente (${agreeingCount}/5)`
          : `Execução #${i} divergiu no escopo do anexo/parágrafo (${5 - agreeingCount}/5)`,
      });
    }

    map[cellId] = {
      cellId,
      contractId: item.contractId,
      clauseKey: item.clauseKey,
      status_leitura: item.status_leitura,
      leituras_brutas: runs,
      concordancia: item.concordancia,
      valor_final: item.majorityValue,
      modelo_id: 'gemini-2.5-pro-legal-v2',
      prompt_versao: 'prompt_extracao_v3.4',
      calibracao_id: 'CAL_2026_Q2_v1',
      revisado_por: item.revisado_por,
      timestamp_leitura: '15/05/2026 14:10',
      timestamp_confirmacao: item.timestamp_confirmacao,
      hasRuleConflictAfterConfirmation: item.status_leitura === 'revisar',
    };
  }
  return map;
}

export function createInitialGovernanceState(): GovernanceState {
  const nEvaluated = 200;
  const nErrors = 0;
  const cpUpper95 = calculateClopperPearsonUpper95(nErrors, nEvaluated, 0.95); // ~0.014866 (1.5%)

  return {
    activeRole: 'SOCIO_APROVADOR',
    modo_operacao: 'producao',
    lei14905Active: true,
    referenceToday: '2026-05-15',
    norms: [
      {
        id: 'NORM_406',
        code: 'Art. 406 CC',
        shortLabel: 'Art. 406 CC ↗',
        title: 'Lei 14.905/2024 (Alteração do Art. 406 do Código Civil)',
        effectiveDate: '2024-07-01',
        formattedDate: '01/07/2024',
        previousText:
          'Art. 406 (Redação 2002): Quando os juros moratórios não forem convencionados, serão fixados segundo a taxa que estiver em vigor para a mora do pagamento de impostos devidos à Fazenda Nacional (interpretação histórica: 1% a.m. ou SELIC bruta).',
        currentText:
          'Art. 406, § 1º (Lei 14.905/2024 — Vigência 01/07/2024): A taxa legal corresponderá à taxa referencial do Sistema Especial de Liquidação e de Custódia (Selic), deduzido o índice de atualização monetária (IPCA), conforme metodologia do Conselho Monetário Nacional.',
        isNewLawActive: true,
        linkedPlaybookIds: ['P01'],
        impactSummary: '1 Posição do Playbook (#P01) • 1 Exceção de WhatsApp (#42) • 2 Contratos em revisão',
      },
      {
        id: 'NORM_ANPD15',
        code: 'Res. ANPD 15',
        shortLabel: 'Res. ANPD 15',
        title: 'Resolução CD/ANPD nº 15/2024 c/c Art. 48 da LGPD',
        effectiveDate: '2024-04-26',
        formattedDate: '26/04/2024',
        previousText:
          'Orientação Preliminar ANPD: Prazo indicativo de 2 dias úteis para comunicação de incidente de segurança.',
        currentText:
          'Art. 6º (Res. CD/ANPD nº 15/2024): A comunicação de incidente de segurança com risco ou dano relevante deverá ser realizada pelo controlador no prazo de 3 (três) dias úteis contados do conhecimento, exigindo registro de suboperadores.',
        isNewLawActive: false,
        linkedPlaybookIds: ['P02'],
        impactSummary: 'Conformidade validada • Alerta de omissão de parágrafo no Aditivo SaaS',
      },
      {
        id: 'NORM_412',
        code: 'Art. 412 CC',
        shortLabel: 'Art. 412 CC',
        title: 'Art. 412 do Código Civil — Limite da Cláusula Penal',
        effectiveDate: '2003-01-11',
        formattedDate: '11/01/2003',
        previousText: 'Art. 412 CC: O valor da cominação imposta na cláusula penal não pode exceder o da obrigação principal.',
        currentText: 'Art. 412 CC: O valor da cominação imposta na cláusula penal não pode exceder o da obrigação principal, admitida redução equitativa pelo juiz (Art. 413 CC).',
        isNewLawActive: false,
        linkedPlaybookIds: ['P03'],
        impactSummary: 'Estável • Regra padrão de 20% com 1 exceção ativa via WhatsApp (#42)',
      },
      {
        id: 'NORM_944',
        code: 'Art. 944 CC',
        shortLabel: 'Playbook v3.2',
        title: 'Art. 944 do Código Civil — Limitação Negocial de Indenização',
        effectiveDate: '2003-01-11',
        formattedDate: '11/01/2003',
        previousText: 'Art. 944 CC: A indenização mede-se pela extensão do dano.',
        currentText:
          'Art. 944 CC (Enunciado CJF): Admite-se cláusula limitativa de responsabilidade civil em contratos empresariais paritários, ressalvados dolo e culpa grave.',
        isNewLawActive: false,
        linkedPlaybookIds: ['P04'],
        impactSummary: 'Estável • 1 exceção confidencial para carteira M&A (Cliente Beta)',
      },
    ],
    playbookPositions: [
      {
        id: 'P01',
        code: '#P01',
        clauseColumnKey: 'JUROS_MORA',
        title: 'Cláusula de Juros de Mora e Atualização Monetária',
        shortTitle: 'Juros de Mora',
        owner: 'Dr. Henrique Nogueira',
        lastReviewDate: '2024-03-01',
        formattedReviewDate: '01/03/2024',
        versionLabel: 'Playbook v2.4',
        linkedNormId: 'NORM_406',
        standardText:
          'Cláusula 8.2 — Em caso de atraso no pagamento, incidirá correção monetária pelo IPCA acumulada com juros moratórios fixos de 1% (um por cento) ao mês pro rata die, nos termos da redação anterior do Art. 406 do Código Civil.',
        updatedProposedText:
          'Cláusula 8.2 — Em caso de inadimplemento, incidirá atualização monetária pelo IPCA acrescida da Taxa Legal prevista no Art. 406, § 1º do Código Civil (Lei nº 14.905/2024), equivalente à Taxa SELIC deduzido o índice IPCA, vedada a cumulação em bis in idem.',
        rationale:
          'A Lei 14.905/2024 padronizou a Taxa Legal como SELIC menos IPCA. Manter IPCA + 1% a.m. invocando o Art. 406 CC cria ambiguidade interpretativa e risco de impugnação judicial.',
      },
      {
        id: 'P02',
        code: '#P02',
        clauseColumnKey: 'INCIDENTE_LGPD',
        title: 'Notificação de Incidente de Segurança de Dados (LGPD)',
        shortTitle: 'Incidente LGPD',
        owner: 'Dra. Marina Costa',
        lastReviewDate: '2024-05-10',
        formattedReviewDate: '10/05/2024',
        versionLabel: 'Res. ANPD 15',
        linkedNormId: 'NORM_ANPD15',
        standardText:
          'Cláusula 11.4 — O Operador notificará o Controlador acerca de qualquer incidente de segurança confirmado em até 24 (vinte e quatro) horas, viabilizando a comunicação à ANPD e aos titulares no prazo legal de 3 (três) dias úteis (Resolução CD/ANPD nº 15/2024), mantendo inventário auditável de suboperadores.',
        updatedProposedText:
          'Cláusula 11.4 — O Operador notificará o Controlador acerca de qualquer incidente de segurança confirmado em até 24 (vinte e quatro) horas, viabilizando a comunicação à ANPD e aos titulares no prazo legal de 3 (três) dias úteis (Resolução CD/ANPD nº 15/2024), mantendo inventário auditável de suboperadores.',
        rationale: 'Playbook revisado em 10/05/2024, data posterior à Resolução CD/ANPD nº 15/2024 (26/04/2024).',
      },
      {
        id: 'P03',
        code: '#P03',
        clauseColumnKey: 'MULTA_RESCISORIA',
        title: 'Multa Rescisória por Denúncia Imotivada',
        shortTitle: 'Multa Rescisória',
        owner: 'Dr. Henrique Nogueira',
        lastReviewDate: '2024-04-15',
        formattedReviewDate: '15/04/2024',
        versionLabel: 'Playbook v3.0',
        linkedNormId: 'NORM_412',
        standardText:
          'Cláusula 14.1 — A rescisão imotivada antes do termo final sujeitará a Parte denunciante à multa compensatória não-cumulativa equivalente a 20% (vinte por cento) do saldo contratual vincendo (Art. 412 CC).',
        updatedProposedText:
          'Cláusula 14.1 (Com Exceção #42 — Cliente Alpha) — A rescisão imotivada antes do termo final sujeitará a Parte denunciante à multa compensatória reduzida de 10% (dez por cento) do saldo contratual vincendo, conforme alçada aprovada para o Cliente Alpha até 31/12/2026.',
        rationale: 'Padrão do escritório exige 20%, admitida redução a 10% exclusivamente mediante Exceção Governada dentro do prazo e cliente vinculado.',
      },
      {
        id: 'P04',
        code: '#P04',
        clauseColumnKey: 'LIMITE_RESP',
        title: 'Limite Global de Responsabilidade Civil (Cap Indenizatório)',
        shortTitle: 'Limite de Resp.',
        owner: 'Dr. Henrique Nogueira',
        lastReviewDate: '2024-06-01',
        formattedReviewDate: '01/06/2024',
        versionLabel: 'Playbook v3.2',
        linkedNormId: 'NORM_944',
        standardText:
          'Cláusula 16.3 — A responsabilidade agregada de cada Parte por danos diretos fica limitada a 100% (cem por cento) do valor total faturado nos 12 (doze) meses anteriores ao evento danoso.',
        updatedProposedText:
          'Cláusula 16.3 (Exceção E-mail #19 — Cliente Beta) — A responsabilidade agregada fica limitada a 50% (cinquenta por cento) do valor anual do contrato, conforme exceção confidencial de M&A aprovada para o Cliente Beta.',
        rationale: 'Teto padrão de 100% do valor anual para proteger a margem de risco das operações B2B.',
      },
    ],
    exceptions: [
      {
        id: 'EXC_WPP_42',
        code: 'WhatsApp #42',
        channel: 'WHATSAPP',
        sender: 'Dr. Henrique Nogueira',
        senderRole: 'Sócio Gestor',
        capturedAt: '14/05/2024 às 17:12',
        messageQuote:
          'Pode reduzir a multa para 10% só para o Cliente Alpha até dez/2026. Registrar no cofre como alçada da renovação do MSA.',
        owner: 'Dr. Henrique Nogueira',
        targetClient: 'Cliente Alpha',
        targetContractId: 'CTR_ALPHA',
        clauseKey: 'MULTA_RESCISORIA',
        playbookId: 'P03',
        validUntil: '2026-12-31',
        formattedValidUntil: '31/12/2026',
        daysUntilExpiration: 12,
        exceptionRuleSummary: 'Redução de Multa Rescisória de 20% para 10% restrita ao Cliente Alpha',
        proposedClauseText:
          'Cláusula 14.1 — Multa rescisória ajustada excepcionalmente em 10% (dez por cento) sobre o saldo residual do contrato, vinculada à Exceção #42 (válida até 31/12/2026 exclusivamente para Cliente Alpha).',
        simulatedExpired: false,
        simulatedWrongClient: false,
      },
      {
        id: 'EXC_EMAIL_19',
        code: 'E-mail #19',
        channel: 'EMAIL',
        sender: 'Dr. Henrique Nogueira',
        senderRole: 'Sócio Gestor',
        capturedAt: '02/06/2024 às 09:45',
        messageQuote:
          'De: henrique@nogueirabastos.adv.br • Assunto: [SIGILOSO M&A] NDA Cliente Beta — Autorizo reduzir o Cap de Responsabilidade para 50% exclusivamente na carteira Beta até nov/2026.',
        owner: 'Dr. Henrique Nogueira',
        targetClient: 'Cliente Beta',
        targetContractId: 'CTR_BETA',
        clauseKey: 'LIMITE_RESP',
        playbookId: 'P04',
        validUntil: '2026-11-30',
        formattedValidUntil: '30/11/2026',
        daysUntilExpiration: 28,
        exceptionRuleSummary: 'Cap de Responsabilidade reduzido a 50% (Dossiê Sigiloso M&A Cliente Beta)',
        proposedClauseText:
          'Cláusula 16.3 — Responsabilidade global limitada a 50% (cinquenta por cento) do valor da operação, nos termos da Exceção Confidencial E-mail #19 (Carteira Beta).',
      },
    ],
    contracts: [
      {
        id: 'CTR_ALPHA',
        title: 'MSA — Cliente Alpha',
        contractType: 'Master Services Agreement (MSA)',
        versionLabel: 'MSA v2.4',
        clientName: 'Cliente Alpha',
        portfolioLabel: 'Carteira Alpha',
        lastReviewFormatted: '01/03/2024',
        lastReviewDate: '2024-03-01',
        assignedLawyer: 'João Tanaka',
        contractValue: 'R$ 4.800.000',
        effectivePeriod: '01/06/2024 a 31/05/2026',
        renewalNoticeWindow: 'Aviso prévio de 30 dias (vence em 9 dias)',
        clauses: {
          JUROS_MORA: {
            clauseNumber: 'Cláusula 8.2',
            currentDraftText:
              'Cláusula 8.2 — Em caso de atraso no pagamento, incidirá correção monetária pelo IPCA acumulada com juros moratórios fixos de 1% (um por cento) ao mês pro rata die, nos termos da redação anterior do Art. 406 do Código Civil.',
          },
          INCIDENTE_LGPD: {
            clauseNumber: 'Cláusula 11.4',
            currentDraftText:
              'Cláusula 11.4 — O Operador notificará o Controlador acerca de qualquer incidente de segurança confirmado em até 24 (vinte e quatro) horas, viabilizando a comunicação à ANPD e aos titulares no prazo legal de 3 (três) dias úteis (Resolução CD/ANPD nº 15/2024).',
          },
          MULTA_RESCISORIA: {
            clauseNumber: 'Cláusula 14.1',
            currentDraftText:
              'Cláusula 14.1 — A rescisão imotivada antes do termo final sujeitará a Parte denunciante à multa compensatória reduzida de 10% (dez por cento) sobre o saldo contratual, amparada pela Exceção WhatsApp #42 aprovada pelo Sócio Gestor.',
            exceptionId: 'EXC_WPP_42',
          },
          LIMITE_RESP: {
            clauseNumber: 'Cláusula 16.3',
            currentDraftText:
              'Cláusula 16.3 — Limite global de indenização fixado em 100% do valor anual faturado, em conformidade com o Playbook v3.2.',
          },
        },
      },
      {
        id: 'CTR_ALPHA_SAAS',
        title: 'Aditivo SaaS — Cliente Alpha',
        contractType: 'Aditivo de Licenciamento & Cloud SaaS',
        versionLabel: 'Aditivo v1.3 (Conflito Drive/E-mail)',
        clientName: 'Cliente Alpha',
        portfolioLabel: 'Carteira Alpha',
        lastReviewFormatted: '22/05/2024',
        lastReviewDate: '2024-05-22',
        assignedLawyer: 'Dra. Marina Costa',
        contractValue: 'R$ 1.950.000',
        effectivePeriod: '15/06/2024 a 15/06/2026',
        renewalNoticeWindow: 'Renovação automática em 22 dias',
        clauses: {
          JUROS_MORA: {
            clauseNumber: 'Cláusula 8.2',
            currentDraftText:
              'Cláusula 8.2 — Juros moratórios calculados pela Taxa Legal (SELIC deduzido IPCA) conforme Lei 14.905/2024.',
          },
          INCIDENTE_LGPD: {
            clauseNumber: 'Cláusula 11.4',
            currentDraftText:
              'Cláusula 11.4 — Notificação em 3 dias úteis nos termos da Resolução CD/ANPD nº 15/2024. [LACUNA DETECTADA: Parágrafo § 2º sobre Auditoria e Registro de Suboperadores de Cloud foi EXCLUÍDO na minuta recebida por e-mail em relação à versão do Google Drive].',
            otherAlertTrigger: {
              highlightType: 'CLAUSULA_EXCLUIDA',
              title: 'Cláusula § 2º Omitida / Divergência Drive vs. E-mail',
              summary:
                'A versão enviada por e-mail pelo cliente suprimiu a obrigação de anuência prévia para suboperadores internacionais exigida pelo Playbook #P02.',
              sourceLabel: 'Divergência Drive #D09',
              missingOrDivergentText:
                '§ 2º (Omitido na minuta do cliente) — É vedada a subcontratação de operadores de processamento em nuvem fora do território nacional sem prévia validação de transferência internacional pelo Controlador.',
            },
          },
          MULTA_RESCISORIA: {
            clauseNumber: 'Cláusula 14.1',
            currentDraftText:
              'Cláusula 14.1 — Multa rescisória padrão de 20% sobre o saldo contratual (sem aplicação da Exceção #42 exclusiva do MSA).',
          },
          LIMITE_RESP: {
            clauseNumber: 'Cláusula 16.3',
            currentDraftText:
              'Cláusula 16.3 — Cap indenizatório padrão de 100% sobre o faturamento anual (Playbook v3.2).',
          },
        },
      },
      {
        id: 'CTR_BETA',
        title: 'NDA — Cliente Beta',
        contractType: 'Acordo de Confidencialidade & Parceria M&A',
        versionLabel: 'NDA M&A v4.1',
        clientName: 'Cliente Beta',
        portfolioLabel: 'Carteira Beta',
        lastReviewFormatted: '10/02/2024',
        lastReviewDate: '2024-02-10',
        assignedLawyer: 'Dr. Henrique Nogueira',
        contractValue: 'R$ 12.500.000',
        effectivePeriod: '10/02/2024 a 30/11/2026',
        renewalNoticeWindow: 'Prazo fixo de M&A (Exceção #19 até 30/11/2026)',
        clauses: {
          JUROS_MORA: {
            clauseNumber: 'Cláusula 8.2',
            currentDraftText:
              'Cláusula 8.2 — Juros moratórios segundo o Art. 406 do Código Civil (redação anterior à Lei 14.905/2024), c/c IPCA mensal.',
          },
          INCIDENTE_LGPD: {
            clauseNumber: 'Cláusula 11.4',
            currentDraftText:
              'Cláusula 11.4 — Comunicação de incidente de dados em 3 dias úteis (Res. ANPD 15/2024) sob sigilo reforçado da carteira M&A Beta.',
          },
          MULTA_RESCISORIA: {
            clauseNumber: 'Cláusula 14.1',
            currentDraftText:
              'Cláusula 14.1 — Multa rescisória padrão de 20% sobre o valor da obrigação principal nos termos do Playbook v3.0.',
          },
          LIMITE_RESP: {
            clauseNumber: 'Cláusula 16.3',
            currentDraftText:
              'Cláusula 16.3 — Limite global de responsabilidade reduzido a 50% conforme Exceção Sigilosa E-mail #19 (Carteira Beta).',
            exceptionId: 'EXC_EMAIL_19',
          },
        },
      },
      {
        id: 'CTR_GAMA',
        title: 'Fornecimento — Cliente Gama',
        contractType: 'Contrato de Fornecimento Industrial Contínuo',
        versionLabel: 'Fornecimento v3.0',
        clientName: 'Cliente Gama',
        portfolioLabel: 'Carteira Gama',
        lastReviewFormatted: '18/04/2024',
        lastReviewDate: '2024-04-18',
        assignedLawyer: 'Dra. Marina Costa',
        contractValue: 'R$ 3.200.000',
        effectivePeriod: '01/05/2024 a 01/05/2027',
        renewalNoticeWindow: 'Revisão tarifária anual em 18 dias',
        clauses: {
          JUROS_MORA: {
            clauseNumber: 'Cláusula 8.2',
            currentDraftText:
              'Cláusula 8.2 — Encargos moratórios alinhados ao Playbook revisado, aplicando-se a taxa legal vigente na data do adimplemento.',
          },
          INCIDENTE_LGPD: {
            clauseNumber: 'Cláusula 11.4',
            currentDraftText:
              'Cláusula 11.4 — Prazo de 3 dias úteis para reporte de incidente relevante à ANPD (Res. CD/ANPD nº 15/2024).',
          },
          MULTA_RESCISORIA: {
            clauseNumber: 'Cláusula 14.1',
            currentDraftText:
              'Cláusula 14.1 — Penalidade rescisória padrão de 20% sobre o saldo contratual vincendo (Playbook v3.0).',
          },
          LIMITE_RESP: {
            clauseNumber: 'Cláusula 16.3',
            currentDraftText:
              'Cláusula 16.3 — Responsabilidade limitada a 100% do valor anual do contrato de fornecimento (Playbook v3.2). [ALERTA INTERNO: Aditivo Comercial #02 propõe teto conflitante de 75% não homologado no Playbook].',
            otherAlertTrigger: {
              highlightType: 'CLAUSULA_EXCLUIDA',
              title: 'Aditivo Comercial #02 Conflitante com Política Interna',
              summary:
                'Anexo comercial enviado pela área de Compras do Cliente Gama prevê sub-limite de 75% sem aprovação no Cofre de Exceções.',
              sourceLabel: 'Conflito Aditivo #02',
              missingOrDivergentText:
                'Política Interna v3.2 exige 100% do valor anual ou registro formal de Exceção pelo Sócio Gestor antes da assinatura.',
            },
          },
        },
      },
    ],
    deadlines: [
      {
        id: 'PRZ_01',
        contractId: 'CTR_ALPHA',
        contractTitle: 'MSA — Cliente Alpha',
        clientName: 'Cliente Alpha',
        type: 'JANELA_AVISO_PREVIO',
        typeLabel: 'Janela de Aviso Prévio / Renovação',
        dueDateFormatted: '24/05/2026',
        daysRemaining: 9,
        urgency: 'CRITICO',
        description: 'Prazo limite de 30 dias antes da renovação automática do MSA v2.4 para readequar a Cláusula 8.2 (Lei 14.905/24).',
        targetClauseKey: 'JUROS_MORA',
        linkedPlaybookId: 'P01',
      },
      {
        id: 'PRZ_02',
        contractId: 'CTR_ALPHA',
        contractTitle: 'MSA — Cliente Alpha',
        clientName: 'Cliente Alpha',
        type: 'EXPIRACAO_EXCECAO',
        typeLabel: 'Vencimento de Exceção Governada',
        dueDateFormatted: '31/12/2026',
        daysRemaining: 12,
        urgency: 'ATENCAO',
        description: 'Revisão programada da alçada WhatsApp #42 (Multa Rescisória reduzida para 10% no Cliente Alpha).',
        targetClauseKey: 'MULTA_RESCISORIA',
        linkedExceptionId: 'EXC_WPP_42',
        linkedPlaybookId: 'P03',
      },
      {
        id: 'PRZ_03',
        contractId: 'CTR_ALPHA_SAAS',
        contractTitle: 'Aditivo SaaS — Cliente Alpha',
        clientName: 'Cliente Alpha',
        type: 'RENOVACAO_AUTOMATICA',
        typeLabel: 'Renovação Automática & Reconciliação Drive',
        dueDateFormatted: '06/06/2026',
        daysRemaining: 22,
        urgency: 'ATENCAO',
        description: 'Prazo para sanar omissão do § 2º na Cláusula 11.4 (LGPD Suboperadores) antes do gatilho de renovação automática.',
        targetClauseKey: 'INCIDENTE_LGPD',
        linkedPlaybookId: 'P02',
      },
      {
        id: 'PRZ_04',
        contractId: 'CTR_BETA',
        contractTitle: 'NDA — Cliente Beta',
        clientName: 'Cliente Beta',
        type: 'REVISAO_PLAYBOOK',
        typeLabel: 'Expiração de Exceção Sigilosa M&A',
        dueDateFormatted: '30/11/2026',
        daysRemaining: 28,
        urgency: 'NORMAL',
        description: 'Termo de vigência da alçada E-mail #19 (Cap de 50% no dossiê M&A do Cliente Beta).',
        targetClauseKey: 'LIMITE_RESP',
        linkedExceptionId: 'EXC_EMAIL_19',
        linkedPlaybookId: 'P04',
      },
    ],
    leituras_clausula: build5xReadingsMap(),
    eventos_central: [
      {
        evento_id: 'EVT_01',
        alerta_id: 'AL_HIST_01',
        tipo_alerta: 'LEGISLACAO',
        posicao_playbook_id: 'P01',
        acao: 'resolvido',
        usuario_id: 'Dra. Marina Costa',
        perfil: 'ADVOGADO_SENIOR',
        timestamp: '14/05/2026 11:20',
      },
      {
        evento_id: 'EVT_02',
        alerta_id: 'AL_HIST_02',
        tipo_alerta: 'LEGISLACAO',
        posicao_playbook_id: 'P01',
        acao: 'resolvido',
        usuario_id: 'Dr. Henrique Nogueira',
        perfil: 'SOCIO_APROVADOR',
        timestamp: '14/05/2026 15:40',
      },
    ],
    rascunhos_excecao: [
      {
        rascunho_id: 'RASC_01',
        contrato_id: 'CTR_GAMA',
        contrato_titulo: 'Fornecimento — Cliente Gama',
        posicao_playbook_id: 'P04',
        clause_key: 'LIMITE_RESP',
        clause_number: 'Cláusula 16.3',
        cliente_id: 'Cliente Gama',
        valor_contrato: 'R$ 3.200.000',
        valor_numerico_milhoes: 3.2,
        categoria_fornecedor: 'Fornecedor Industrial Tier-1',
        solicitante: 'Camila Rocha (Diretoria Comercial)',
        justificativa_comercial:
          'Cliente Gama condicionou a assinatura do Aditivo Comercial #02 à redução do Cap Indenizatório de 100% para 75% do valor anual durante o ciclo 2026.',
        redacao_solicitada:
          'Cláusula 16.3 — A responsabilidade agregada por danos diretos fica excepcionalmente limitada a 75% (setenta e cinco por cento) do faturamento anual do contrato de fornecimento.',
        status: 'PENDENTE_SOCIO',
      },
      {
        rascunho_id: 'RASC_02',
        contrato_id: 'CTR_ALPHA_SAAS',
        contrato_titulo: 'Aditivo SaaS — Cliente Alpha',
        posicao_playbook_id: 'P03',
        clause_key: 'MULTA_RESCISORIA',
        clause_number: 'Cláusula 14.1',
        cliente_id: 'Cliente Alpha',
        valor_contrato: 'R$ 1.950.000',
        valor_numerico_milhoes: 1.95,
        categoria_fornecedor: 'Tecnologia & Cloud SaaS',
        solicitante: 'Camila Rocha (Diretoria Comercial)',
        justificativa_comercial:
          'Extensão da redução de Multa Rescisória de 20% para 12% também no Aditivo SaaS da conta Cliente Alpha.',
        redacao_solicitada:
          'Cláusula 14.1 — Multa compensatória fixada em 12% (doze por cento) do saldo residual para o Aditivo SaaS do Cliente Alpha.',
        status: 'PENDENTE_SOCIO',
      },
    ],
    decisoes_socio: [
      {
        decisao_id: 'DEC_HIST_01',
        rascunho_id: 'RASC_HIST_01',
        contrato_id: 'CTR_ALPHA',
        contrato_titulo: 'MSA — Cliente Alpha',
        posicao_playbook_id: 'P03',
        cliente_id: 'Cliente Alpha',
        valor_contrato: 'R$ 4.800.000',
        categoria_fornecedor: 'Tecnologia & Cloud SaaS',
        decisao: 'aprovar_com_prazo',
        data_validade: '2026-12-31',
        excecao_criada_id: 'EXC_WPP_42',
        chance_aprovacao_prevista: 0.78,
        socio_id: 'Dr. Henrique Nogueira',
        timestamp: '14/05/2024 17:12',
      },
      {
        decisao_id: 'DEC_HIST_02',
        rascunho_id: 'RASC_HIST_02',
        contrato_id: 'CTR_BETA',
        contrato_titulo: 'NDA — Cliente Beta',
        posicao_playbook_id: 'P04',
        cliente_id: 'Cliente Beta',
        valor_contrato: 'R$ 12.500.000',
        categoria_fornecedor: 'M&A Estratégico',
        decisao: 'aprovar_com_prazo',
        data_validade: '2026-11-30',
        excecao_criada_id: 'EXC_EMAIL_19',
        chance_aprovacao_prevista: 0.82,
        socio_id: 'Dr. Henrique Nogueira',
        timestamp: '02/06/2024 09:45',
      },
      {
        decisao_id: 'DEC_HIST_03',
        rascunho_id: 'RASC_HIST_03',
        contrato_id: 'CTR_GAMA',
        contrato_titulo: 'Fornecimento — Cliente Gama',
        posicao_playbook_id: 'P01',
        cliente_id: 'Cliente Gama',
        valor_contrato: 'R$ 3.200.000',
        categoria_fornecedor: 'Fornecedor Industrial Tier-1',
        decisao: 'recusar',
        chance_aprovacao_prevista: 0.32,
        socio_id: 'Dr. Henrique Nogueira',
        timestamp: '10/01/2025 16:05',
      },
      {
        decisao_id: 'DEC_HIST_04',
        rascunho_id: 'RASC_HIST_04',
        contrato_id: 'CTR_ALPHA',
        contrato_titulo: 'MSA — Cliente Alpha',
        posicao_playbook_id: 'P04',
        cliente_id: 'Cliente Alpha',
        valor_contrato: 'R$ 4.800.000',
        categoria_fornecedor: 'Tecnologia & Cloud SaaS',
        decisao: 'aprovar',
        chance_aprovacao_prevista: 0.74,
        socio_id: 'Dr. Henrique Nogueira',
        timestamp: '19/02/2025 10:15',
      },
    ],
    calibracoes: [
      {
        calibracao_id: 'CAL_2026_Q2_v1',
        modelo_id: 'gemini-2.5-pro-legal-v2',
        prompt_versao: 'prompt_extracao_v3.4',
        tipo_contrato: 'MSA / Fornecimento / NDA B2B',
        limite_concordancia: 0.8,
        limites_por_posicao: {
          P01: 0.8,
          P02: 0.8,
          P03: 0.8,
          P04: 0.8,
        },
        taxa_aceite_auto: 0.875,
        n_leituras_avaliadas: nEvaluated,
        n_erros: nErrors,
        clopper_pearson_upper_95: cpUpper95,
        meta_erro_maximo: 0.05,
        rotulos_desde_calibracao: 198, // 2 away from 200 trigger!
        origem: 'producao',
        status: 'ativa',
        protecao_automatica_ativa: false,
        triggers_ativos: {
          troca_modelo_ou_prompt: false,
          novo_tipo_contrato: false,
          limite_200_rotulos: false,
          erro_amostral_acima_meta: false,
        },
      },
    ],
    auditorias_amostrais: [
      {
        auditoria_id: 'AUD_2026_W20_01',
        semana_ref: 'Semana 20/2026 (Sorteio 5% Auto)',
        celula_id: 'CTR_ALPHA__JUROS_MORA',
        contrato_id: 'CTR_ALPHA',
        contrato_titulo: 'MSA — Cliente Alpha',
        clausula_key: 'JUROS_MORA',
        clausula_numero: 'Cláusula 8.2',
        trecho_documento:
          'Cláusula 8.2 — Em caso de atraso no pagamento, incidirá correção monetária pelo IPCA acumulada com juros moratórios fixos de 1% (um por cento) ao mês pro rata die, nos termos da redação anterior do Art. 406 do Código Civil.',
        opcoes_padrao_revisor: [
          'IPCA + Juros de Mora de 1% a.m. (Art. 406 CC redação 2002)',
          'Taxa Legal (SELIC deduzido IPCA) conforme Lei 14.905/2024',
          'Cláusula de Juros de Mora omitida no documento',
        ],
        valor_aceito_auto: 'IPCA + Juros de Mora de 1% a.m. (Art. 406 CC redação 2002)',
        status_auditoria: 'PENDENTE_CEGO',
        calibracao_id: 'CAL_2026_Q2_v1',
      },
      {
        auditoria_id: 'AUD_2026_W20_02',
        semana_ref: 'Semana 20/2026 (Sorteio 5% Auto)',
        celula_id: 'CTR_GAMA__MULTA_RESCISORIA',
        contrato_id: 'CTR_GAMA',
        contrato_titulo: 'Fornecimento — Cliente Gama',
        clausula_key: 'MULTA_RESCISORIA',
        clausula_numero: 'Cláusula 14.1',
        trecho_documento:
          'Cláusula 14.1 — Penalidade rescisória padrão de 20% sobre o saldo contratual vincendo (Playbook v3.0).',
        opcoes_padrao_revisor: [
          'Penalidade rescisória padrão de 20% sobre saldo vincendo',
          'Multa rescisória reduzida para 10% (Exceção WhatsApp #42)',
          'Isenção integral de multa rescisória após 12 meses',
        ],
        valor_aceito_auto: 'Penalidade rescisória padrão de 20% sobre saldo vincendo',
        valor_revisor_cego: 'Penalidade rescisória padrão de 20% sobre saldo vincendo',
        status_auditoria: 'CONCLUIDA',
        erro_detectado: false,
        calibracao_id: 'CAL_2026_Q2_v1',
        revisor_id: 'Dr. Henrique Nogueira',
        timestamp: '14/05/2026 18:10',
      },
    ],
    auditLogs: [
      {
        id: 'LOG_00',
        timestamp: '16:48:05',
        actor: 'PORTAO_ESTATISTICO',
        actorRole: 'GATEKEEPER',
        eventType: 'PORTAO_ESTATISTICO',
        summary:
          '2 cláusulas com concordância 3/5 (60% < limite 80%) retidas na Fila de Revisão de Leitura — Regra jurídica bloqueada',
        ruleReference: 'GATE #G01',
        severity: 'WARNING',
      },
      {
        id: 'LOG_01',
        timestamp: '16:50:12',
        actor: 'MOTOR_VIGENCIA',
        actorRole: 'SISTEMA',
        eventType: 'ALERTA_CASCATA',
        summary: 'Lei 14.905/2024 superou revisão do Playbook #P01 (2 contratos bloqueados)',
        ruleReference: 'REGRA #R01',
        severity: 'CRITICAL',
      },
      {
        id: 'LOG_02',
        timestamp: '16:51:04',
        actor: 'João Tanaka (ASSOCIADO)',
        actorRole: 'ADVOGADO_JUNIOR',
        eventType: 'ACAO_BLOQUEADA',
        summary: 'Tentativa de aprovar Playbook #P01 negada por alçada — escalado ao Sócio',
        ruleReference: 'RBAC #A03',
        severity: 'WARNING',
      },
      {
        id: 'LOG_03',
        timestamp: '16:51:38',
        actor: 'Dr. Henrique (SÓCIO)',
        actorRole: 'SOCIO_APROVADOR',
        eventType: 'NOVA_EXCECAO',
        summary: 'Exceção WhatsApp #42 vinculada ao MSA — Cliente Alpha (Multa 10% até 31/12/2026)',
        ruleReference: 'REGRA #R02',
        severity: 'INFO',
      },
    ],
  };
}

export function getActiveCalibration(state: GovernanceState): CalibrationRecord {
  return state.calibracoes.find((c) => c.status === 'ativa') || state.calibracoes[0];
}

/**
 * Computes effective reading status (`status_leitura`) considering:
 * 1. If already `confirmado_humano`, remains `confirmado_humano`.
 * 2. If `modo_operacao === 'piloto_sombra'`, forces 100% of unconfirmed cells to `revisar`!
 * 3. Otherwise compares `concordancia` against active calibration's threshold (`limite_concordancia`).
 */
export function getEffectiveReadingStatus(
  state: GovernanceState,
  reading: ClauseReadingRecord,
  playbookId?: string
): ReadingStatus {
  if (reading.status_leitura === 'confirmado_humano') {
    return 'confirmado_humano';
  }
  if (state.modo_operacao === 'piloto_sombra') {
    return 'revisar';
  }
  const cal = getActiveCalibration(state);
  const posThreshold =
    playbookId && cal.limites_por_posicao[playbookId]
      ? cal.limites_por_posicao[playbookId]
      : cal.limite_concordancia;
  const effectiveThreshold = Math.max(cal.limite_concordancia, posThreshold);

  return reading.concordancia >= effectiveThreshold ? 'auto' : 'revisar';
}

export function canProfileAccessContractRow(role: RoleId, contract: ContractRow): boolean {
  const profile = PERSONA_PROFILES[role];
  if (role === 'ADVOGADO_JUNIOR' && profile.assignedContractIds) {
    return profile.assignedContractIds.includes(contract.id);
  }
  return true;
}

export function isCellRestrictedForProfile(
  role: RoleId,
  contract: ContractRow,
  clauseKey: ClauseKey
): boolean {
  const profile = PERSONA_PROFILES[role];
  if (profile.allowedClients.includes('*')) {
    return false;
  }
  if (!profile.allowedClients.includes(contract.clientName)) {
    if (clauseKey === 'INCIDENTE_LGPD' || clauseKey === 'LIMITE_RESP') {
      return true;
    }
  }
  return false;
}

export function isExceptionVisibleToProfile(role: RoleId, exception: LegalException): boolean {
  const profile = PERSONA_PROFILES[role];
  if (profile.allowedClients.includes('*')) return true;
  if (role === 'ADVOGADO_JUNIOR') {
    return exception.targetClient === 'Cliente Alpha';
  }
  return profile.allowedClients.includes(exception.targetClient);
}

/**
 * CENTRAL DETERMINISTIC RULE ENGINE WITH MANDATORY STATISTICAL GATEKEEPER PRE-CONDITION
 */
export function evaluateCell(
  state: GovernanceState,
  contractId: string,
  clauseKey: ClauseKey
): EvaluatedCell {
  const contract = state.contracts.find((c) => c.id === contractId)!;
  const playbook = state.playbookPositions.find((p) => p.clauseColumnKey === clauseKey)!;
  const norm = state.norms.find((n) => n.id === playbook.linkedNormId)!;
  const cellDraft = contract.clauses[clauseKey];
  const cellId = `${contract.id}__${clauseKey}`;
  const readingRecord = state.leituras_clausula[cellId];
  const effectiveReadingStatus = getEffectiveReadingStatus(state, readingRecord, playbook.id);
  const cal = getActiveCalibration(state);

  const exception = cellDraft.exceptionId
    ? state.exceptions.find((e) => e.id === cellDraft.exceptionId)
    : undefined;

  const restricted = isCellRestrictedForProfile(state.activeRole, contract, clauseKey);

  if (restricted) {
    return {
      cellId,
      contractId: contract.id,
      contractTitle: contract.title,
      contractVersion: contract.versionLabel,
      clientName: contract.clientName,
      clauseKey,
      clauseNumber: cellDraft.clauseNumber,
      clauseTitle: playbook.shortTitle,
      status: 'RESTRITO',
      status_juridico: 'RESTRITO',
      readingRecord,
      effectiveReadingStatus,
      badgeText: 'RESTRITO',
      sourceTag: `(${contract.portfolioLabel})`,
      hasDateConflict: false,
      highlightType: 'CLAUSULA_VIGENTE',
      ruleId: 'REGRA #R04 (Isolamento de Carteira Pré-IA)',
      ruleTitle: 'Bloqueio Determinístico de Escopo de Carteira',
      ruleExpression: `carteira_contrato ("${contract.clientName}") ∉ escopo_perfil (${PERSONA_PROFILES[state.activeRole].allowedClients.join(', ')})`,
      ruleResultText: '🔒 RESTRITO — Dados e exceções sigilosas excluídos do contexto da IA',
      playbookPosition: playbook,
      linkedNorm: norm,
      linkedException: undefined,
      isExceptionRestrictedToProfile: true,
      beforeText: '[Conteúdo confidencial da Carteira Beta ocultado pelo filtro determinístico pré-IA]',
      afterText: '[Solicite acesso ao Sócio Gestor (Dr. Henrique Nogueira) para inspecionar esta posição]',
      aiAnalysis:
        'O filtro determinístico pré-IA bloqueou o envio dos dados desta célula ao modelo de linguagem. Nenhuma informação confidencial do Cliente Beta entrou na janela de contexto.',
      aiCitations: ['RBAC #R04', 'Isolamento Pré-IA'],
      dependencyNodes: {
        normNode: norm.code,
        playbookNode: `${playbook.code}: ${playbook.shortTitle}`,
        affectedContracts: [contract.title],
      },
    };
  }

  // ==========================================================================
  // MANDATORY PRE-CONDITION: STATISTICAL GATEKEEPER (PORTÃO ESTATÍSTICO)
  // If status_leitura === "revisar", legal rules DO NOT RUN!
  // ==========================================================================
  if (effectiveReadingStatus === 'revisar') {
    const agreeingCount = Math.round(readingRecord.concordancia * 5);
    const gateReason =
      state.modo_operacao === 'piloto_sombra'
        ? `modo_operacao == "piloto_sombra" (100% retido para rotulagem humana honesta)`
        : `concordancia_5x (${agreeingCount}/5 = ${(readingRecord.concordancia * 100).toFixed(0)}%) < limite_calibrado (${(cal.limite_concordancia * 100).toFixed(0)}%)`;

    return {
      cellId,
      contractId: contract.id,
      contractTitle: contract.title,
      contractVersion: contract.versionLabel,
      clientName: contract.clientName,
      clauseKey,
      clauseNumber: cellDraft.clauseNumber,
      clauseTitle: playbook.shortTitle,
      status: 'AGUARDANDO_CONFIRMACAO_LEITURA',
      status_juridico: 'AGUARDANDO_CONFIRMACAO_LEITURA',
      readingRecord,
      effectiveReadingStatus: 'revisar',
      badgeText: 'REVISAR LEITURA',
      sourceTag: `${agreeingCount} de 5 iguais`,
      hasDateConflict: false,
      highlightType: 'LEITURA_INCERTA',
      ruleId: 'PORTÃO ESTATÍSTICO #G01 (Trava Pré-Regra Determinística)',
      ruleTitle: 'Execução da Regra Jurídica Bloqueada por Incerteza na Extração',
      ruleExpression: `${gateReason} ──► status_leitura = "revisar"`,
      ruleResultText:
        '⏸ AGUARDANDO_CONFIRMACAO_LEITURA — Regra jurídica NÃO executada até confirmação humana na Fila de Revisão',
      playbookPosition: playbook,
      linkedNorm: norm,
      linkedException: undefined,
      isExceptionRestrictedToProfile: false,
      beforeText: cellDraft.currentDraftText,
      afterText:
        '[Classificação jurídica suspensa pelo Portão Estatístico. Confirme ou corrija as 5 leituras do LLM na Fila de Revisão para destravar o Motor Determinístico.]',
      aiAnalysis: `O Portão Estatístico impediu o motor determinístico de classificar esta cláusula porque ${
        state.modo_operacao === 'piloto_sombra'
          ? 'o Modo Sombra está ativo (exigindo validação humana de 100% das extrações)'
          : `as 5 leituras independentes do modelo (${readingRecord.modelo_id}) apresentaram concordância de ${agreeingCount}/5 (${(readingRecord.concordancia * 100).toFixed(0)}%), abaixo do limite calibrado de ${(cal.limite_concordancia * 100).toFixed(0)}%`
      }.`,
      aiCitations: [readingRecord.calibracao_id, readingRecord.prompt_versao, 'Portão #G01'],
      dependencyNodes: {
        normNode: norm.code,
        playbookNode: `${playbook.code}: ${playbook.shortTitle}`,
        affectedContracts: [contract.title],
      },
    };
  }

  // Only executes when effectiveReadingStatus in ("auto", "confirmado_humano")!
  // Check Rule #R01: Normative Validity (data_alteracao_lei > data_revisao_playbook)
  const normBroken =
    clauseKey === 'JUROS_MORA' &&
    state.lei14905Active &&
    norm.effectiveDate > playbook.lastReviewDate &&
    (contract.id === 'CTR_ALPHA' || contract.id === 'CTR_BETA');

  if (normBroken) {
    return {
      cellId,
      contractId: contract.id,
      contractTitle: contract.title,
      contractVersion: contract.versionLabel,
      clientName: contract.clientName,
      clauseKey,
      clauseNumber: cellDraft.clauseNumber,
      clauseTitle: playbook.shortTitle,
      status: 'QUEBRADO',
      status_juridico: 'QUEBRADO',
      readingRecord,
      effectiveReadingStatus,
      badgeText: 'DESATUALIZ.',
      sourceTag: 'Art. 406 CC ↗',
      hasDateConflict: true,
      highlightType: 'CLAUSULA_ALTERADA',
      ruleId: 'REGRA #R01 (Vigência Normativa)',
      ruleTitle: 'Superveniência Legislativa vs. Data de Revisão do Playbook',
      ruleExpression: `status_leitura == "${effectiveReadingStatus}" E data_alteracao_lei (${norm.formattedDate}) > data_revisao_playbook (${playbook.formattedReviewDate})`,
      ruleResultText: '🔴 BLOQUEADO — Conhecimento Envelhecido',
      playbookPosition: playbook,
      linkedNorm: norm,
      linkedException: exception,
      isExceptionRestrictedToProfile: false,
      beforeText: playbook.standardText,
      afterText: playbook.updatedProposedText,
      aiAnalysis:
        'Após validação pelo Portão Estatístico, o motor determinístico detectou que a minuta utiliza a tese anterior do Playbook #P01 (01/03/2024). Com a vigência da Lei 14.905/2024 em 01/07/2024, o Art. 406, § 1º do Código Civil instituiu a Taxa Legal (SELIC deduzido o IPCA).',
      aiCitations: ['Lei 14.905/24', 'Art. 406 CC', 'Playbook #P01', readingRecord.calibracao_id],
      dependencyNodes: {
        normNode: 'Lei 14.905/2024',
        playbookNode: 'Playbook #P01: Juros',
        exceptionNode: 'Exceção #42',
        affectedContracts: ['MSA — Cliente Alpha', 'NDA — Cliente Beta'],
      },
    };
  }

  // Check Rule #R02: Exception Validity & Scope (if cell has a linked exception)
  if (exception) {
    const isExpired = exception.simulatedExpired || exception.validUntil < state.referenceToday;
    const isWrongClient =
      exception.simulatedWrongClient || exception.targetClient !== contract.clientName;

    if (isExpired || isWrongClient) {
      const failureReason =
        isExpired && isWrongClient
          ? `validade_excecao (15/01/2024) < data_atual (15/05/2026) E cliente_alvo ("Cliente Gama") ≠ cliente_contrato ("${contract.clientName}")`
          : isExpired
            ? `validade_excecao (15/01/2024) < data_atual (15/05/2026)`
            : `cliente_autorizado ("Cliente Gama") ≠ cliente_contrato ("${contract.clientName}")`;

      return {
        cellId,
        contractId: contract.id,
        contractTitle: contract.title,
        contractVersion: contract.versionLabel,
        clientName: contract.clientName,
        clauseKey,
        clauseNumber: cellDraft.clauseNumber,
        clauseTitle: playbook.shortTitle,
        status: 'QUEBRADO',
        status_juridico: 'QUEBRADO',
        readingRecord,
        effectiveReadingStatus,
        badgeText: 'EXC. INVÁLIDA',
        sourceTag: exception.code,
        hasDateConflict: true,
        highlightType: 'CLAUSULA_EXCECAO',
        ruleId: 'REGRA #R02 (Escopo e Validade de Exceção)',
        ruleTitle: 'Quebra de Condição Temporal ou de Carteira na Exceção',
        ruleExpression: failureReason,
        ruleResultText: isExpired
          ? '🔴 BLOQUEADO — Exceção Expirada (Retornar ao Padrão 20%)'
          : '🔴 BLOQUEADO — Exceção de Outro Cliente Não Aplicável',
        playbookPosition: playbook,
        linkedNorm: norm,
        linkedException: exception,
        isExceptionRestrictedToProfile: false,
        beforeText: exception.proposedClauseText,
        afterText: playbook.standardText,
        aiAnalysis: isExpired
          ? `A ${exception.code} (${exception.exceptionRuleSummary}) encontra-se com prazo de vigência expirado. O motor determinístico bloqueou a redução de multa para 10% e exige restauração da cláusula-padrão de 20% prevista no Playbook #P03.`
          : `Tentativa de aplicar a ${exception.code} fora do escopo autorizado. A alçada concedida pelo Dr. Henrique Nogueira em 14/05/2024 é exclusiva e intransferível.`,
        aiCitations: [exception.code, 'Playbook #P03', 'Art. 412 CC'],
        dependencyNodes: {
          normNode: norm.code,
          playbookNode: `${playbook.code}: ${playbook.shortTitle}`,
          exceptionNode: `${exception.code} (VIOLADA)`,
          affectedContracts: [contract.title],
        },
      };
    }

    return {
      cellId,
      contractId: contract.id,
      contractTitle: contract.title,
      contractVersion: contract.versionLabel,
      clientName: contract.clientName,
      clauseKey,
      clauseNumber: cellDraft.clauseNumber,
      clauseTitle: playbook.shortTitle,
      status: 'EXCECAO',
      status_juridico: 'EXCECAO',
      readingRecord,
      effectiveReadingStatus,
      badgeText: 'EXCEÇÃO',
      sourceTag: exception.code,
      hasDateConflict: false,
      highlightType: 'CLAUSULA_EXCECAO',
      ruleId: 'REGRA #R02 (Exceção Governada Vigente)',
      ruleTitle: 'Alçada Formalizada via Canal Verificado dentro da Validade',
      ruleExpression: `status_leitura == "${effectiveReadingStatus}" E cliente_contrato == "${exception.targetClient}" E data_atual <= validade (${exception.formattedValidUntil})`,
      ruleResultText: `🟡 EXCEÇÃO VIGENTE — Autorizada por ${exception.owner} até ${exception.formattedValidUntil}`,
      playbookPosition: playbook,
      linkedNorm: norm,
      linkedException: exception,
      isExceptionRestrictedToProfile: false,
      beforeText: playbook.standardText,
      afterText: exception.proposedClauseText,
      aiAnalysis: `Cláusula amparada pela ${exception.code} capturada em ${exception.capturedAt}. A diretriz padrão do ${playbook.code} foi legitimamente flexibilizada pelo Sócio Gestor (${exception.owner}) exclusivamente para ${exception.targetClient}, com vigência auditada até ${exception.formattedValidUntil}.`,
      aiCitations: [exception.code, playbook.code, norm.code],
      dependencyNodes: {
        normNode: norm.code,
        playbookNode: `${playbook.code}: ${playbook.shortTitle}`,
        exceptionNode: exception.code,
        affectedContracts: [contract.title],
      },
    };
  }

  // Check if a human-confirmed reading on an `otherAlertTrigger` confirmed a conflict/omission
  const otherTrigger = cellDraft.otherAlertTrigger;
  if (otherTrigger && readingRecord.hasRuleConflictAfterConfirmation !== false) {
    return {
      cellId,
      contractId: contract.id,
      contractTitle: contract.title,
      contractVersion: contract.versionLabel,
      clientName: contract.clientName,
      clauseKey,
      clauseNumber: cellDraft.clauseNumber,
      clauseTitle: playbook.shortTitle,
      status: 'QUEBRADO',
      status_juridico: 'QUEBRADO',
      readingRecord,
      effectiveReadingStatus,
      badgeText: 'DIVERGÊNCIA',
      sourceTag: otherTrigger.sourceLabel,
      hasDateConflict: true,
      highlightType: otherTrigger.highlightType,
      ruleId: 'REGRA #R05 (Integridade Documental & Aditivos)',
      ruleTitle: otherTrigger.title,
      ruleExpression: `status_leitura == "${effectiveReadingStatus}" E comparacao_minuta != padrao_playbook (${playbook.code})`,
      ruleResultText: `🔴 ALERTA CONFIRMADO — ${otherTrigger.title}`,
      playbookPosition: playbook,
      linkedNorm: norm,
      linkedException: undefined,
      isExceptionRestrictedToProfile: false,
      beforeText: cellDraft.currentDraftText,
      afterText: otherTrigger.missingOrDivergentText,
      omissionOrDivergenceNote: otherTrigger.summary,
      aiAnalysis: `${otherTrigger.summary} Leitura confirmada por ${readingRecord.revisado_por || 'revisor humano'} destravou a regra #R05 e gerou alerta prioritário na Central.`,
      aiCitations: [playbook.code, norm.code, otherTrigger.sourceLabel],
      dependencyNodes: {
        normNode: norm.code,
        playbookNode: `${playbook.code}: ${playbook.shortTitle}`,
        affectedContracts: [contract.title],
      },
    };
  }

  // Otherwise -> 🟢 VIGENTE
  const sourceTagMap: Record<ClauseKey, string> = {
    JUROS_MORA: state.lei14905Active ? 'Lei 14.905/24' : 'Art. 406 CC',
    INCIDENTE_LGPD: 'Res. ANPD 15',
    MULTA_RESCISORIA: 'Playbook v3',
    LIMITE_RESP: 'Playbook v3.2',
  };

  return {
    cellId,
    contractId: contract.id,
    contractTitle: contract.title,
    contractVersion: contract.versionLabel,
    clientName: contract.clientName,
    clauseKey,
    clauseNumber: cellDraft.clauseNumber,
    clauseTitle: playbook.shortTitle,
    status: 'VIGENTE',
    status_juridico: 'VIGENTE',
    readingRecord,
    effectiveReadingStatus,
    badgeText: 'VIGENTE',
    sourceTag: sourceTagMap[clauseKey],
    hasDateConflict: false,
    highlightType: 'CLAUSULA_VIGENTE',
    ruleId: 'REGRA #R03 (Conformidade Temporal Verificada)',
    ruleTitle: 'Playbook Revisado Posteriormente à Norma de Regência',
    ruleExpression: `status_leitura == "${effectiveReadingStatus}" E data_revisao_playbook (${playbook.formattedReviewDate}) >= data_vigencia_norma (${norm.formattedDate})`,
    ruleResultText: '🟢 VIGENTE — Cláusula em Conformidade com Playbook e Lei',
    playbookPosition: playbook,
    linkedNorm: norm,
    linkedException: undefined,
    isExceptionRestrictedToProfile: false,
    beforeText: cellDraft.currentDraftText,
    afterText: playbook.standardText,
    aiAnalysis: `Posição integralmente aderente ao ${playbook.code} (revisado em ${playbook.formattedReviewDate}) e à norma vinculada (${norm.code}). Leitura auditada (${readingRecord.calibracao_id}).`,
    aiCitations: [playbook.code, norm.code, readingRecord.calibracao_id],
    dependencyNodes: {
      normNode: norm.code,
      playbookNode: `${playbook.code}: ${playbook.shortTitle}`,
      affectedContracts: [contract.title],
    },
  };
}

export function buildAIContextPayload(
  state: GovernanceState,
  evaluatedCell: EvaluatedCell
): Record<string, unknown> {
  const profile = PERSONA_PROFILES[state.activeRole];
  const visibleExceptions = state.exceptions
    .filter((exc) => isExceptionVisibleToProfile(state.activeRole, exc))
    .map((exc) => ({
      id: exc.code,
      canal: exc.channel,
      autorizador: exc.owner,
      cliente_escopo: exc.targetClient,
      clausula: exc.playbookId,
      validade: exc.formattedValidUntil,
      status_temporal:
        exc.simulatedExpired || exc.validUntil < state.referenceToday ? 'EXPIRADA' : 'VIGENTE',
    }));

  const excludedExceptionsCount = state.exceptions.length - visibleExceptions.length;

  return {
    governanca_sessao: {
      escritorio: 'Nogueira, Bastos & Associados — Advogados',
      usuario_ativo: profile.name,
      perfil_rbac: profile.id,
      modo_operacao: state.modo_operacao,
      carteiras_autorizadas: profile.allowedClients,
      alçada_aprovacao_playbook: profile.canApprovePlaybook,
      excecoes_terceiros_filtradas_pre_ia: excludedExceptionsCount,
    },
    portao_estatistico_leitura: {
      status_leitura: evaluatedCell.effectiveReadingStatus,
      concordancia_5x: evaluatedCell.readingRecord.concordancia,
      modelo_id: evaluatedCell.readingRecord.modelo_id,
      prompt_versao: evaluatedCell.readingRecord.prompt_versao,
      calibracao_id: evaluatedCell.readingRecord.calibracao_id,
      revisado_por: evaluatedCell.readingRecord.revisado_por || null,
    },
    celula_inspecionada: {
      contrato: evaluatedCell.contractTitle,
      versao_minuta: evaluatedCell.contractVersion,
      cliente: evaluatedCell.clientName,
      clausula: `${evaluatedCell.playbookPosition.code} — ${evaluatedCell.clauseNumber} (${evaluatedCell.clauseTitle})`,
      status_juridico: evaluatedCell.status_juridico,
      regra_acionada: evaluatedCell.ruleId,
      expressao_avaliada: evaluatedCell.ruleExpression,
    },
    fontes_autorizadas_no_prompt: {
      playbook: {
        id: evaluatedCell.playbookPosition.code,
        ultima_revisao: evaluatedCell.playbookPosition.formattedReviewDate,
        responsavel_tese: evaluatedCell.playbookPosition.owner,
      },
      norma_vinculada: {
        codigo: evaluatedCell.linkedNorm.code,
        titulo: evaluatedCell.linkedNorm.title,
        vigencia: evaluatedCell.linkedNorm.formattedDate,
      },
      excecoes_visiveis_ao_perfil: visibleExceptions,
    },
  };
}

/**
 * Returns all cells currently held in the Reading Review Queue (`status_leitura === 'revisar'`)
 * within the active profile's scope.
 */
export function getPendingReadingReviewsForScope(
  state: GovernanceState,
  clientFilter: string | 'ALL' = 'ALL'
): EvaluatedCell[] {
  const visibleContracts = state.contracts.filter(
    (c) =>
      canProfileAccessContractRow(state.activeRole, c) &&
      (clientFilter === 'ALL' || c.clientName === clientFilter)
  );

  const pending: EvaluatedCell[] = [];
  for (const contract of visibleContracts) {
    for (const col of CLAUSE_COLUMNS) {
      const cell = evaluateCell(state, contract.id, col.key);
      if (cell.status === 'AGUARDANDO_CONFIRMACAO_LEITURA') {
        pending.push(cell);
      }
    }
  }
  return pending;
}

/**
 * Lightweight Real-Time Priority Score Engine based on `eventos_central`:
 * - Base score: LEGISLACAO = 100, EXCECAO = 80, OUTROS = 70
 * - Each `resolvido` on that category/playbook position adds +15
 * - Each `nao_se_aplica` on that category/playbook position subtracts -25
 * - Direct event on this specific alert: `resolvido` marks it solved, `adiado` lowers priority by -40, `nao_se_aplica` lowers by -60.
 */
export function calculateAlertPriorityScore(
  state: GovernanceState,
  alertId: string,
  category: AlertCategory,
  playbookId: string
): { score: number; reason: string; lastAction?: CentralEventAction } {
  const baseMap: Record<AlertCategory, number> = {
    LEGISLACAO: 100,
    EXCECAO: 80,
    OUTROS: 75,
  };
  let score = baseMap[category];
  let resolvedCount = 0;
  let notApplicableCount = 0;
  let lastAction: CentralEventAction | undefined;

  for (const evt of state.eventos_central) {
    if (evt.alerta_id === alertId) {
      if (!lastAction) lastAction = evt.acao;
      if (evt.acao === 'resolvido') score -= 120; // Moves to bottom as resolved
      else if (evt.acao === 'nao_se_aplica') score -= 90;
      else if (evt.acao === 'adiado') score -= 45;
    }
    if (evt.tipo_alerta === category || evt.posicao_playbook_id === playbookId) {
      if (evt.acao === 'resolvido') {
        score += 12;
        resolvedCount++;
      } else if (evt.acao === 'nao_se_aplica') {
        score -= 18;
        notApplicableCount++;
      }
    }
  }

  const reason = lastAction
    ? `Marcado como [${lastAction.toUpperCase()}] · Peso ajustado (${score} pts)`
    : `Prioridade ${score} pts (${resolvedCount} resolvidos / ${notApplicableCount} não se aplica no histórico)`;

  return { score, reason, lastAction };
}

/**
 * Computes categorized review alerts ONLY for cells that passed the Statistical Gatekeeper!
 * Cells in `status_leitura == "revisar"` NEVER enter the legal alert queue until confirmed.
 */
export function getCategorizedAlertsForScope(
  state: GovernanceState,
  clientFilter: string | 'ALL' = 'ALL'
): CategorizedReviewAlert[] {
  const visibleContracts = state.contracts.filter(
    (c) =>
      canProfileAccessContractRow(state.activeRole, c) &&
      (clientFilter === 'ALL' || c.clientName === clientFilter)
  );

  const alerts: CategorizedReviewAlert[] = [];

  for (const contract of visibleContracts) {
    for (const col of CLAUSE_COLUMNS) {
      const cell = evaluateCell(state, contract.id, col.key);
      // STRICT GATEKEEPER LOCK: Neither restricted nor unconfirmed readings generate alerts!
      if (
        cell.status === 'RESTRITO' ||
        cell.status === 'AGUARDANDO_CONFIRMACAO_LEITURA'
      ) {
        continue;
      }

      const draft = contract.clauses[col.key];

      // 1. Por Legislação
      if (col.key === 'JUROS_MORA' && cell.status === 'QUEBRADO') {
        const alertId = `AL_LEG_${contract.id}_${col.key}`;
        const prio = calculateAlertPriorityScore(
          state,
          alertId,
          'LEGISLACAO',
          cell.playbookPosition.id
        );
        alerts.push({
          id: alertId,
          category: 'LEGISLACAO',
          categoryLabel: 'Por Legislação',
          severity: 'CRITICO',
          contractId: contract.id,
          contractTitle: contract.title,
          contractVersion: contract.versionLabel,
          clientName: contract.clientName,
          clauseKey: col.key,
          clauseNumber: draft.clauseNumber,
          clauseTitle: cell.clauseTitle,
          highlightType: 'CLAUSULA_ALTERADA',
          title: `Superveniência da Lei 14.905/2024 (Art. 406 CC) em ${draft.clauseNumber}`,
          summary: `Minuta (${contract.versionLabel}) aplica regra antiga de 1% a.m. + IPCA (revisão ${cell.playbookPosition.formattedReviewDate} anterior à vigência legal de 01/07/2024).`,
          triggerSourceLabel: 'Lei 14.905/2024 • Art. 406 CC',
          playbookId: cell.playbookPosition.id,
          normId: cell.linkedNorm.id,
          priorityScore: prio.score,
          priorityReason: prio.reason,
          lastEventAction: prio.lastAction,
        });
      }

      // 2. Por Exceção Contratual
      if (
        cell.linkedException &&
        isExceptionVisibleToProfile(state.activeRole, cell.linkedException)
      ) {
        const exc = cell.linkedException;
        const isBrokenExc = cell.status === 'QUEBRADO';
        const alertId = `AL_EXC_${contract.id}_${col.key}`;
        const prio = calculateAlertPriorityScore(
          state,
          alertId,
          'EXCECAO',
          cell.playbookPosition.id
        );
        alerts.push({
          id: alertId,
          category: 'EXCECAO',
          categoryLabel: 'Por Exceção Contratual',
          severity: isBrokenExc ? 'CRITICO' : 'ATENCAO',
          contractId: contract.id,
          contractTitle: contract.title,
          contractVersion: contract.versionLabel,
          clientName: contract.clientName,
          clauseKey: col.key,
          clauseNumber: draft.clauseNumber,
          clauseTitle: cell.clauseTitle,
          highlightType: 'CLAUSULA_EXCECAO',
          title: isBrokenExc
            ? `${exc.code} Violada (${exc.simulatedExpired ? 'Expirada' : 'Fora do Cliente Autorizado'})`
            : `${exc.code} Ativa em ${draft.clauseNumber} (Vence em ${exc.daysUntilExpiration} dias na revisão)`,
          summary: `${exc.exceptionRuleSummary} — Aprovada por ${exc.owner} em ${exc.capturedAt}.`,
          triggerSourceLabel: `${exc.code} (${exc.channel})`,
          playbookId: cell.playbookPosition.id,
          normId: cell.linkedNorm.id,
          exceptionId: exc.id,
          priorityScore: prio.score,
          priorityReason: prio.reason,
          lastEventAction: prio.lastAction,
        });
      }

      // 3. Outros (Abrangente) — only surfaces once the reading has been confirmed by human or auto!
      if (
        draft.otherAlertTrigger &&
        cell.readingRecord.hasRuleConflictAfterConfirmation !== false &&
        !cell.linkedException
      ) {
        const alertId = `AL_OUT_${contract.id}_${col.key}`;
        const prio = calculateAlertPriorityScore(
          state,
          alertId,
          'OUTROS',
          cell.playbookPosition.id
        );
        alerts.push({
          id: alertId,
          category: 'OUTROS',
          categoryLabel: 'Outros (Divergência / Omissão)',
          severity: 'ATENCAO',
          contractId: contract.id,
          contractTitle: contract.title,
          contractVersion: contract.versionLabel,
          clientName: contract.clientName,
          clauseKey: col.key,
          clauseNumber: draft.clauseNumber,
          clauseTitle: cell.clauseTitle,
          highlightType: draft.otherAlertTrigger.highlightType,
          title: draft.otherAlertTrigger.title,
          summary: draft.otherAlertTrigger.summary,
          triggerSourceLabel: draft.otherAlertTrigger.sourceLabel,
          playbookId: cell.playbookPosition.id,
          normId: cell.linkedNorm.id,
          priorityScore: prio.score,
          priorityReason: prio.reason,
          lastEventAction: prio.lastAction,
        });
      }
    }
  }

  // Sort dynamically by priorityScore descending!
  return alerts.sort((a, b) => b.priorityScore - a.priorityScore);
}

/**
 * Multivariate Partner Approval Chance Estimator (`decisoes_socio`):
 * Calculates predicted approval rate and Clopper-Pearson 95% confidence interval
 * factoring in historical partner decisions, playbook position, client account, and contract value.
 */
export function calculateExceptionApprovalChance(
  state: GovernanceState,
  draft: ExceptionDraftRequest
): {
  predictedChance: number;
  lower95: number;
  upper95: number;
  historicalApproved: number;
  historicalTotal: number;
  multivariateFactors: string;
} {
  const relevantDecisions = state.decisoes_socio;
  const approvedCount = relevantDecisions.filter(
    (d) => d.decisao === 'aprovar' || d.decisao === 'aprovar_com_prazo'
  ).length;
  const totalCount = Math.max(1, relevantDecisions.length);

  const baseInterval = calculateClopperPearsonInterval95(approvedCount, totalCount);

  // Multivariate adjustment (Client tier, playbook position, contract value)
  let adj = 0;
  if (draft.cliente_id === 'Cliente Alpha') adj += 0.06;
  if (draft.posicao_playbook_id === 'P03' || draft.posicao_playbook_id === 'P04') adj += 0.04;
  if (draft.valor_numerico_milhoes > 5) adj -= 0.05;

  const predictedChance = Math.min(0.96, Math.max(0.12, baseInterval.rate + adj));

  return {
    predictedChance,
    lower95: baseInterval.lower95,
    upper95: baseInterval.upper95,
    historicalApproved: approvedCount,
    historicalTotal: totalCount,
    multivariateFactors: `Cliente: ${draft.cliente_id} · Valor: ${draft.valor_contrato} · Fornecedor: ${draft.categoria_fornecedor} · Posição #${draft.posicao_playbook_id}`,
  };
}

export function getDeadlinesForScope(
  state: GovernanceState,
  clientFilter: string | 'ALL' = 'ALL'
): ContractDeadline[] {
  const visibleContractIds = new Set(
    state.contracts
      .filter(
        (c) =>
          canProfileAccessContractRow(state.activeRole, c) &&
          (clientFilter === 'ALL' || c.clientName === clientFilter)
      )
      .map((c) => c.id)
  );

  const profile = PERSONA_PROFILES[state.activeRole];

  return state.deadlines.filter((d) => {
    if (!visibleContractIds.has(d.contractId)) return false;
    if (!profile.allowedClients.includes('*') && !profile.allowedClients.includes(d.clientName)) {
      return false;
    }
    return true;
  });
}

export interface RadarMetrics {
  totalContracts: number;
  totalClients: number;
  clientNames: string[];
  totalPositions: number;
  vigenteCount: number;
  quebradoCount: number;
  blockedContractsCount: number;
  excecaoCount: number;
  restrictedCount: number;
  pendingReadingReviewCount: number;
  autoAcceptedReadingRatio: number;
  alertsTotal: number;
  alertsByLegislacao: number;
  alertsByExcecao: number;
  alertsByOutros: number;
  deadlinesCount: number;
  criticalDeadlinesCount: number;
  pendingDraftsCount: number;
}

export function computeRadarMetrics(
  state: GovernanceState,
  clientFilter: string | 'ALL' = 'ALL'
): RadarMetrics {
  const allVisibleContracts = state.contracts.filter((c) =>
    canProfileAccessContractRow(state.activeRole, c)
  );

  const profile = PERSONA_PROFILES[state.activeRole];
  const accessibleClients = Array.from(
    new Set(
      allVisibleContracts
        .filter((c) =>
          profile.allowedClients.includes('*')
            ? true
            : profile.allowedClients.includes(c.clientName)
        )
        .map((c) => c.clientName)
    )
  );

  const filteredContracts = allVisibleContracts.filter((c) =>
    clientFilter === 'ALL' ? true : c.clientName === clientFilter
  );

  let totalPositions = 0;
  let vigenteCount = 0;
  let quebradoCount = 0;
  let excecaoCount = 0;
  let restrictedCount = 0;
  let pendingReadingReviewCount = 0;
  let autoAcceptedCount = 0;
  const blockedContractIds = new Set<string>();

  for (const contract of filteredContracts) {
    for (const col of CLAUSE_COLUMNS) {
      totalPositions++;
      const cell = evaluateCell(state, contract.id, col.key);
      if (cell.effectiveReadingStatus === 'auto') {
        autoAcceptedCount++;
      }
      if (cell.status === 'AGUARDANDO_CONFIRMACAO_LEITURA') {
        pendingReadingReviewCount++;
      } else if (cell.status === 'VIGENTE') {
        vigenteCount++;
      } else if (cell.status === 'EXCECAO') {
        excecaoCount++;
      } else if (cell.status === 'QUEBRADO') {
        quebradoCount++;
        blockedContractIds.add(contract.id);
      } else if (cell.status === 'RESTRITO') {
        restrictedCount++;
      }
    }
  }

  const alerts = getCategorizedAlertsForScope(state, clientFilter);
  const alertsByLegislacao = alerts.filter((a) => a.category === 'LEGISLACAO').length;
  const alertsByExcecao = alerts.filter((a) => a.category === 'EXCECAO').length;
  const alertsByOutros = alerts.filter((a) => a.category === 'OUTROS').length;

  const deadlines = getDeadlinesForScope(state, clientFilter);
  const criticalDeadlinesCount = deadlines.filter((d) => d.urgency === 'CRITICO').length;

  const pendingDraftsCount = state.rascunhos_excecao.filter(
    (r) =>
      r.status === 'PENDENTE_SOCIO' &&
      (clientFilter === 'ALL' || r.cliente_id === clientFilter)
  ).length;

  return {
    totalContracts: filteredContracts.length,
    totalClients: accessibleClients.length,
    clientNames: accessibleClients,
    totalPositions,
    vigenteCount: vigenteCount + excecaoCount,
    quebradoCount,
    blockedContractsCount: blockedContractIds.size,
    excecaoCount,
    restrictedCount,
    pendingReadingReviewCount,
    autoAcceptedReadingRatio: totalPositions > 0 ? autoAcceptedCount / totalPositions : 0,
    alertsTotal: alerts.length,
    alertsByLegislacao,
    alertsByExcecao,
    alertsByOutros,
    deadlinesCount: deadlines.length,
    criticalDeadlinesCount,
    pendingDraftsCount,
  };
}

/**
 * Generates the Investigative Agent response with chronological problem timeline,
 * strictly respecting the Statistical Gatekeeper!
 */
export function runInvestigativeAgentQuery(
  state: GovernanceState,
  contractId: string,
  question: string
): InvestigativeAgentResponse {
  const contract = state.contracts.find((c) => c.id === contractId) || state.contracts[0];
  const profile = PERSONA_PROFILES[state.activeRole];
  const qLower = question.toLowerCase();

  const isMultaFocused =
    qLower.includes('multa') || qLower.includes('exceção') || qLower.includes('whatsapp');
  const isOmissionFocused =
    qLower.includes('omitid') ||
    qLower.includes('drive') ||
    qLower.includes('lgpd') ||
    qLower.includes('11.4');
  const isCapFocused =
    qLower.includes('limite') ||
    qLower.includes('cap') ||
    qLower.includes('16.3') ||
    qLower.includes('aditivo comercial');

  const targetClauseKey: ClauseKey = isMultaFocused
    ? 'MULTA_RESCISORIA'
    : isOmissionFocused
      ? 'INCIDENTE_LGPD'
      : isCapFocused
        ? 'LIMITE_RESP'
        : 'JUROS_MORA';

  const targetCell = evaluateCell(state, contract.id, targetClauseKey);
  const allCellsForContract = CLAUSE_COLUMNS.map((col) =>
    evaluateCell(state, contract.id, col.key)
  );
  const pendingCellInContract =
    targetCell.status === 'AGUARDANDO_CONFIRMACAO_LEITURA'
      ? targetCell
      : allCellsForContract.find((c) => c.status === 'AGUARDANDO_CONFIRMACAO_LEITURA');

  // If the queried clause (or contract in general when asking about omission/pending reading) is blocked by the Statistical Gatekeeper:
  if (
    targetCell.status === 'AGUARDANDO_CONFIRMACAO_LEITURA' ||
    (state.modo_operacao === 'piloto_sombra' && pendingCellInContract)
  ) {
    const blockedCell =
      targetCell.status === 'AGUARDANDO_CONFIRMACAO_LEITURA'
        ? targetCell
        : pendingCellInContract!;
    const agreeing = Math.round(blockedCell.readingRecord.concordancia * 5);
    const cal = getActiveCalibration(state);

    return {
      contractId: contract.id,
      contractTitle: contract.title,
      clientName: contract.clientName,
      questionAsked: question,
      isBlockedByStatisticalGate: true,
      pendingReadingCellId: blockedCell.cellId,
      diagnosisSeverity: 'AGUARDANDO_LEITURA',
      executiveDiagnosis: `TRAVA DO PORTÃO ESTATÍSTICO ATIVA — A leitura da ${blockedCell.clauseNumber} (${blockedCell.clauseTitle}) no ${contract.title} está com status_leitura = "revisar" (${
        state.modo_operacao === 'piloto_sombra'
          ? 'Modo Sombra ativo: 100% retido para confirmação humana'
          : `concordância de ${agreeing}/5 = ${(blockedCell.readingRecord.concordancia * 100).toFixed(0)}%, abaixo do limite calibrado de ${(cal.limite_concordancia * 100).toFixed(0)}%`
      }). O Agente não emite diagnóstico jurídico sobre extração incerta. Confirme a leitura na Fila de Revisão para destravar a regra determinística.`,
      filteredContextNote: `Portão Estatístico #G01 • Calibração ${blockedCell.readingRecord.calibracao_id} • Modelo ${blockedCell.readingRecord.modelo_id}`,
      timelineNodes: [
        {
          id: 'TL_GATE_01',
          dateLabel: blockedCell.readingRecord.timestamp_leitura,
          title: `Pipeline 5x LLM Executado — ${blockedCell.clauseNumber} (${blockedCell.clauseTitle})`,
          description: `Cinco leituras independentes foram executadas com ${blockedCell.readingRecord.modelo_id} (${blockedCell.readingRecord.prompt_versao}). Taxa de concordância obtida: ${agreeing}/5 (${(blockedCell.readingRecord.concordancia * 100).toFixed(0)}%).`,
          nodeType: 'ORIGEM_LEITURA',
          statusColor: 'AMBER',
          linkLabel: 'Inspecionar 5 Leituras Lado a Lado →',
          linkTarget: {
            type: 'OPEN_READING_QUEUE',
            contractId: contract.id,
            clauseKey: blockedCell.clauseKey,
            cellId: blockedCell.cellId,
          },
        },
        {
          id: 'TL_GATE_02',
          dateLabel: 'Agora (Trava #G01)',
          title: 'Portão Estatístico Bloqueou a Execução da Regra Determinística',
          description: `Como status_leitura == "revisar", o motor retornou status_juridico = "AGUARDANDO_CONFIRMACAO_LEITURA". Nenhuma classificação jurídica é gerada até que um revisor escolha ou corrija o valor extraído.`,
          nodeType: 'PORTAO_BLOQUEADO',
          statusColor: 'RED',
          linkLabel: 'Abrir na Fila de Revisão de Leitura →',
          linkTarget: {
            type: 'OPEN_READING_QUEUE',
            contractId: contract.id,
            clauseKey: blockedCell.clauseKey,
            cellId: blockedCell.cellId,
          },
        },
      ],
      suggestedNextStep: {
        label: `Abrir Fila de Revisão de Leitura (${blockedCell.clauseNumber} — ${agreeing}/5 Leituras)`,
        actionType: 'OPEN_READING_QUEUE',
        contractId: contract.id,
        clauseKey: blockedCell.clauseKey,
        cellId: blockedCell.cellId,
        playbookId: blockedCell.playbookPosition.id,
      },
    };
  }

  // Otherwise, the reading passed the Statistical Gatekeeper (`auto` or `confirmado_humano`)!
  const jurosCell = evaluateCell(state, contract.id, 'JUROS_MORA');
  const lgpdCell = evaluateCell(state, contract.id, 'INCIDENTE_LGPD');
  const multaCell = evaluateCell(state, contract.id, 'MULTA_RESCISORIA');
  const limiteCell = evaluateCell(state, contract.id, 'LIMITE_RESP');

  const p01 = state.playbookPositions.find((p) => p.id === 'P01')!;
  const norm406 = state.norms.find((n) => n.id === 'NORM_406')!;
  const exc42 = state.exceptions.find((e) => e.id === 'EXC_WPP_42')!;

  const rRec = targetCell.readingRecord;
  const agreeingCount = Math.round(rRec.concordancia * 5);

  const timelineNodes: InvestigativeTimelineNode[] = [
    {
      id: 'TL_00_READING',
      dateLabel: rRec.timestamp_confirmacao || rRec.timestamp_leitura,
      title:
        rRec.status_leitura === 'confirmado_humano'
          ? `Leitura confirmada por ${rRec.revisado_por || 'Revisor'} após divergência ${agreeingCount}/5`
          : `Leitura aceita automaticamente — ${agreeingCount}/5 concordância · Calibração ${rRec.calibracao_id}`,
      description:
        rRec.status_leitura === 'confirmado_humano'
          ? `O Portão Estatístico reteve a extração (${agreeingCount}/5) e o revisor humano confirmou o valor: "${rRec.valor_final}", liberando a execução da regra determinística.`
          : `O Pipeline 5x LLM (${rRec.modelo_id} · ${rRec.prompt_versao}) obteve ${agreeingCount}/5 de concordância (≥ limite calibrado), liberando a cláusula automaticamente (status_leitura = "auto").`,
      nodeType: 'ORIGEM_LEITURA',
      statusColor: 'GREEN',
      linkLabel: 'Ver Trecho Extraído no Contrato',
      linkTarget: {
        type: 'OPEN_CONTRACT_EXCERPT',
        contractId: contract.id,
        clauseKey: targetClauseKey,
      },
    },
    {
      id: 'TL_01',
      dateLabel: '01/03/2024',
      title: `Playbook revisado — Posição ${p01.code} (${p01.shortTitle})`,
      description: `Posição #P01 validada pelo ${p01.owner} sob a redação anterior do Art. 406 CC (1% a.m. + IPCA).`,
      nodeType: 'PLAYBOOK',
      statusColor: 'SLATE',
      linkLabel: 'Abrir Posição #P01 no Playbook',
      linkTarget: {
        type: 'OPEN_PLAYBOOK',
        contractId: contract.id,
        clauseKey: 'JUROS_MORA',
        playbookId: 'P01',
      },
    },
  ];

  if (
    contract.clientName === 'Cliente Alpha' &&
    isExceptionVisibleToProfile(state.activeRole, exc42)
  ) {
    timelineNodes.push({
      id: 'TL_02',
      dateLabel: '14/05/2024',
      title: `Exceção registrada — ${exc42.code} (${contract.clientName})`,
      description: `${exc42.owner} aprovou condição especial no WhatsApp reduzindo a Multa Rescisória (Cláusula 14.1) de 20% para 10% exclusivamente para o Cliente Alpha até ${exc42.formattedValidUntil}.`,
      nodeType: 'EXCECAO',
      statusColor: exc42.simulatedExpired || exc42.simulatedWrongClient ? 'RED' : 'AMBER',
      linkLabel: `Inspecionar ${exc42.code} no Cofre`,
      linkTarget: {
        type: 'OPEN_EXCEPTION',
        contractId: contract.id,
        clauseKey: 'MULTA_RESCISORIA',
        exceptionId: exc42.id,
      },
    });
  }

  if (state.lei14905Active) {
    timelineNodes.push({
      id: 'TL_03',
      dateLabel: '01/07/2024',
      title: `Mudança Legislativa — ${norm406.title}`,
      description:
        'Entrou em vigor a Lei 14.905/2024 alterando o Art. 406, § 1º do Código Civil (Taxa Legal = SELIC deduzido o IPCA), superando a data da última revisão do Playbook #P01 (01/03/2024).',
      nodeType: 'LEGISLACAO',
      statusColor: jurosCell.status === 'QUEBRADO' ? 'RED' : 'GREEN',
      linkLabel: 'Ver Texto Legal (Lei 14.905/2024)',
      linkTarget: {
        type: 'OPEN_NORM',
        contractId: contract.id,
        clauseKey: 'JUROS_MORA',
        normId: 'NORM_406',
      },
    });
  }

  const hasJurosConflict = jurosCell.status === 'QUEBRADO';
  const hasMultaConflict = multaCell.status === 'QUEBRADO';

  timelineNodes.push({
    id: 'TL_04',
    dateLabel: 'Hoje, 16h50',
    title:
      targetCell.status === 'QUEBRADO'
        ? `Conflito Detectado na Minuta — ${targetCell.clauseNumber} (${contract.versionLabel})`
        : hasJurosConflict
          ? `Conflito Detectado na Minuta — Cláusula 8.2 (${contract.versionLabel})`
          : `Validação Temporal Concluída — ${contract.versionLabel}`,
    description:
      targetCell.status === 'QUEBRADO'
        ? `${targetCell.aiAnalysis}`
        : hasJurosConflict
          ? `A Cláusula 8.2 do ${contract.title} (${contract.versionLabel}) ainda utiliza a regra antiga de 1% a.m. + IPCA. A assinatura está bloqueada até atualização para a Taxa Legal (Lei 14.905/2024).`
          : `As posições auditadas do ${contract.title} encontram-se revalidadas frente à legislação vigente.`,
    nodeType: 'CONFLITO_MINUTA',
    statusColor: targetCell.status === 'QUEBRADO' || hasJurosConflict || hasMultaConflict ? 'RED' : 'GREEN',
    linkLabel: 'Abrir trecho exato no contrato →',
    linkTarget: {
      type: 'OPEN_CONTRACT_EXCERPT',
      contractId: contract.id,
      clauseKey: targetClauseKey,
      playbookId: targetCell.playbookPosition.id,
    },
  });

  let executiveDiagnosis = '';
  let diagnosisSeverity: 'BLOQUEADO' | 'ATENCAO' | 'LIBERADO' = 'LIBERADO';

  if (isMultaFocused) {
    if (multaCell.status === 'QUEBRADO') {
      diagnosisSeverity = 'BLOQUEADO';
      executiveDiagnosis = `Não enviar para assinatura — A Exceção WhatsApp #42 na Cláusula 14.1 (Multa Rescisória) violou a Regra #R02 (expirada ou cliente divergente). O contrato deve retornar ao padrão de 20% do Playbook #P03.`;
    } else {
      diagnosisSeverity = hasJurosConflict ? 'BLOQUEADO' : 'ATENCAO';
      executiveDiagnosis = `Leitura confirmada por ${multaCell.readingRecord.revisado_por || 'revisor'} após divergência 4/5. A Exceção WhatsApp #42 (Multa de 10% na Cláusula 14.1) continua válida até 31/12/2026 pois o Art. 412 CC não foi alterado pela Lei 14.905/2024.`;
    }
  } else if (targetCell.status === 'QUEBRADO') {
    diagnosisSeverity = 'BLOQUEADO';
    executiveDiagnosis = `Não enviar ainda — Há bloqueio determinístico na ${targetCell.clauseNumber} (${targetCell.clauseTitle}) do ${contract.title} (${contract.versionLabel}): ${targetCell.ruleResultText}.`;
  } else if (hasJurosConflict) {
    diagnosisSeverity = 'BLOQUEADO';
    executiveDiagnosis = `Não enviar ainda — Há quebra de vigência normativa na Cláusula 8.2 (Juros de Mora) do ${contract.title} (${contract.versionLabel}). A Lei 14.905/2024 entrou em vigor em 01/07/2024, superando a revisão do Playbook #P01 (01/03/2024).`;
  } else if (lgpdCell.status === 'RESTRITO' || limiteCell.status === 'RESTRITO') {
    diagnosisSeverity = 'ATENCAO';
    executiveDiagnosis = `Escopo Parcialmente Restrito — As cláusulas confidenciais da Carteira Beta foram filtradas antes do prompt para o perfil ${profile.name} (${profile.shortRole}).`;
  } else {
    diagnosisSeverity = 'LIBERADO';
    executiveDiagnosis = `Contrato liberado sob o ponto de vista normativo — As cláusulas auditadas do ${contract.title} (${contract.versionLabel}) passaram pelo Portão Estatístico e estão sincronizadas com a revisão mais recente do Playbook.`;
  }

  return {
    contractId: contract.id,
    contractTitle: contract.title,
    clientName: contract.clientName,
    questionAsked: question,
    isBlockedByStatisticalGate: false,
    executiveDiagnosis,
    diagnosisSeverity,
    filteredContextNote: `Contexto filtrado para ${profile.name} (${profile.shortRole}) • Calibração ${rRec.calibracao_id}`,
    timelineNodes,
    suggestedNextStep: {
      label: profile.canApprovePlaybook
        ? `Abrir Trecho Exato (${targetCell.clauseNumber}) & Confirmar Atualização`
        : `Abrir Trecho Exato no Contrato & Escalar Aprovação ao Sócio`,
      actionType: profile.canApprovePlaybook ? 'OPEN_EXCERPT_DIFF' : 'ESCALATE_TO_PARTNER',
      contractId: contract.id,
      clauseKey: targetClauseKey,
      playbookId: targetCell.playbookPosition.id,
    },
  };
}
