import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialGovernanceState,
  evaluateCell,
  computeRadarMetrics,
  getCategorizedAlertsForScope,
  getPendingReadingReviewsForScope,
  calculateClopperPearsonUpper95,
  calculateExceptionApprovalChance,
  runInvestigativeAgentQuery,
} from './governanceEngine';

test('Clopper-Pearson (IC 95%): exact binomial upper bound satisfies pilot planning rules (k=0, n=60 <= 5% and k=0, n=300 <= 1%)', () => {
  const upper60 = calculateClopperPearsonUpper95(0, 60, 0.95);
  assert.ok(upper60 <= 0.05, `Expected k=0, n=60 upper bound (${upper60}) <= 0.05`);
  assert.ok(upper60 > 0.048, `Expected k=0, n=60 upper bound (${upper60}) ~ 0.0487`);

  const upper300 = calculateClopperPearsonUpper95(0, 300, 0.95);
  assert.ok(upper300 <= 0.01, `Expected k=0, n=300 upper bound (${upper300}) <= 0.01`);
  assert.ok(upper300 > 0.0099, `Expected k=0, n=300 upper bound (${upper300}) ~ 0.00994`);

  // Also test k > 0 (e.g. k=4 errors in n=60 samples exceeds 5% target)
  const upperWithErrors = calculateClopperPearsonUpper95(4, 60, 0.95);
  assert.ok(upperWithErrors > 0.05, `Expected k=4, n=60 upper bound (${upperWithErrors}) > 0.05`);
});

test('Statistical Gatekeeper Lock: cells with status_leitura == "revisar" return AGUARDANDO_CONFIRMACAO_LEITURA and do NOT generate legal alerts', () => {
  const state = createInitialGovernanceState();

  // Aditivo SaaS INCIDENTE_LGPD starts with 3/5 (0.60) < 0.80 threshold -> status_leitura = "revisar"
  const saasLgpd = evaluateCell(state, 'CTR_ALPHA_SAAS', 'INCIDENTE_LGPD');
  assert.equal(saasLgpd.effectiveReadingStatus, 'revisar');
  assert.equal(saasLgpd.status, 'AGUARDANDO_CONFIRMACAO_LEITURA');
  assert.equal(saasLgpd.status_juridico, 'AGUARDANDO_CONFIRMACAO_LEITURA');

  // Verify it is in the Reading Review Queue and NOT in the Central de Alertas yet
  const pendingQueue = getPendingReadingReviewsForScope(state);
  assert.equal(pendingQueue.length, 2); // CTR_ALPHA_SAAS__INCIDENTE_LGPD and CTR_GAMA__LIMITE_RESP

  const alertsBeforeConfirm = getCategorizedAlertsForScope(state);
  assert.equal(
    alertsBeforeConfirm.some((a) => a.contractId === 'CTR_ALPHA_SAAS' && a.clauseKey === 'INCIDENTE_LGPD'),
    false
  );

  // Confirm the reading as human reviewer -> unlocks the deterministic rule immediately!
  state.leituras_clausula['CTR_ALPHA_SAAS__INCIDENTE_LGPD'].status_leitura = 'confirmado_humano';
  state.leituras_clausula['CTR_ALPHA_SAAS__INCIDENTE_LGPD'].revisado_por = 'João Tanaka';

  const saasLgpdAfter = evaluateCell(state, 'CTR_ALPHA_SAAS', 'INCIDENTE_LGPD');
  assert.equal(saasLgpdAfter.effectiveReadingStatus, 'confirmado_humano');
  assert.equal(saasLgpdAfter.status, 'QUEBRADO');

  const alertsAfterConfirm = getCategorizedAlertsForScope(state);
  assert.equal(
    alertsAfterConfirm.some((a) => a.contractId === 'CTR_ALPHA_SAAS' && a.clauseKey === 'INCIDENTE_LGPD'),
    true
  );
});

test('Shadow Mode (modo_operacao = "piloto_sombra") forces 100% of unconfirmed cells to "revisar"', () => {
  const state = createInitialGovernanceState();
  state.modo_operacao = 'piloto_sombra';

  // Even a 5/5 (1.00) cell like CTR_ALPHA__JUROS_MORA is forced to "revisar" in shadow mode
  const alphaJuros = evaluateCell(state, 'CTR_ALPHA', 'JUROS_MORA');
  assert.equal(alphaJuros.effectiveReadingStatus, 'revisar');
  assert.equal(alphaJuros.status, 'AGUARDANDO_CONFIRMACAO_LEITURA');

  // Only already human-confirmed cell (CTR_ALPHA__MULTA_RESCISORIA) runs its rule
  const alphaMulta = evaluateCell(state, 'CTR_ALPHA', 'MULTA_RESCISORIA');
  assert.equal(alphaMulta.effectiveReadingStatus, 'confirmado_humano');
  assert.equal(alphaMulta.status, 'EXCECAO');

  const metrics = computeRadarMetrics(state);
  assert.equal(metrics.pendingReadingReviewCount, 15); // 15 out of 16 cells need human review in shadow mode
});

test('Investigative Agent respects Statistical Gatekeeper and includes reading origin milestone when confirmed', () => {
  const state = createInitialGovernanceState();

  // Querying an unconfirmed clause returns AGUARDANDO_LEITURA and refuses to invent legal diagnosis
  const blockedRes = runInvestigativeAgentQuery(
    state,
    'CTR_ALPHA_SAAS',
    'Há alguma cláusula omitida ou divergência de versão entre Drive e E-mail na Cláusula 11.4 (LGPD)?'
  );
  assert.equal(blockedRes.isBlockedByStatisticalGate, true);
  assert.equal(blockedRes.diagnosisSeverity, 'AGUARDANDO_LEITURA');
  assert.equal(blockedRes.suggestedNextStep.actionType, 'OPEN_READING_QUEUE');

  // Querying an auto-accepted clause includes ORIGEM_LEITURA milestone at top of timeline
  const autoRes = runInvestigativeAgentQuery(
    state,
    'CTR_ALPHA',
    'Por que o contrato MSA do Cliente Alpha está bloqueado para assinatura?'
  );
  assert.equal(autoRes.isBlockedByStatisticalGate, false);
  assert.equal(autoRes.timelineNodes[0].nodeType, 'ORIGEM_LEITURA');
  assert.match(autoRes.timelineNodes[0].title, /5\/5 concordância/);
});

test('Exception Approval Chance estimator computes Clopper-Pearson interval from decisoes_socio', () => {
  const state = createInitialGovernanceState();
  const draft = state.rascunhos_excecao[0];
  const chance = calculateExceptionApprovalChance(state, draft);

  assert.ok(chance.predictedChance > 0.5 && chance.predictedChance < 0.95);
  assert.ok(chance.lower95 < chance.predictedChance);
  assert.ok(chance.upper95 > chance.predictedChance);
});
