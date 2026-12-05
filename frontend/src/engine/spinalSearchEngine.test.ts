import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPINAL_DATA,
  buscar,
  resumoLocal,
  gerarRespostaSintese,
  formatarBrlAnual,
  localizarTrechoNoDocumento,
} from './spinalSearchEngine';

test('buscar: detecta cliente Alfa Alimentos e retorna pendências ordenadas por gravidade', () => {
  const res = buscar('Alfa Alimentos: o que não está válido?');
  assert.equal(res.clienteDetectado?.id, 'ALFA');
  assert.equal(res.contratos.length, 2);
  assert.equal(res.contratos[0].contrato.id, 'C001'); // C001 tem 2 pendências (1 invalida + 1 ausente)
  assert.equal(res.contratos[1].contrato.id, 'C002'); // C002 tem 1 pendência (1 invalida)
  assert.ok(res.totalInvalidas >= 2);
  assert.ok(res.totalAusentes >= 1);
});

test('buscar: contrato específico (apelido ou ID) tem prioridade sobre o nome do cliente', () => {
  const res = buscar('Alfa Alimentos contrato C003');
  assert.equal(res.contratoDetectado?.id, 'C003');
  assert.equal(res.contratos.length, 1);
  assert.equal(res.contratos[0].contrato.id, 'C003');
});

test('buscar: detecta tema P2 (juros / Lei 14.905) e sinaliza revisão do playbook', () => {
  const res = buscar('juros de mora e Lei 14.905');
  assert.ok(res.temasDetectados.includes('P2'));
  assert.ok(res.posicoesSuspeitasNoEscopo.some((p) => p.codigo === 'P2'));
  const sintese = gerarRespostaSintese(res);
  assert.ok(sintese.includes('C001'));
  assert.ok(sintese.includes('Playbook'));
});

test('formatarBrlAnual: valores abaixo de R$ 500 nunca aparecem como R$ 0 mil/ano', () => {
  assert.equal(formatarBrlAnual(450), 'R$ 450/ano');
  assert.equal(formatarBrlAnual(1200000), 'R$ 1.200 mil/ano');
});

test('localizarTrechoNoDocumento: encontra trecho de 28 chars mesmo com quebra de linha com hífen', () => {
  const paginasComQuebra = [
    {
      numeroPagina: 1,
      cabecalho: 'TESTE QUEBRA DE LINHA PDF',
      clausulas: [
        {
          numero: '7.3',
          titulo: 'Juros',
          texto: 'Incidirão juros de mora de 2% ao mês cumu-\nlados com variação positiva do IGP-M.',
        },
      ],
    },
  ];
  const loc = localizarTrechoNoDocumento(
    paginasComQuebra,
    'juros de mora de 2% ao mês cumulados com variação positiva do IGP-M'
  );
  assert.equal(loc.encontrado, true);
  assert.equal(loc.numeroPagina, 1);
  assert.equal(loc.clausulaNumero, '7.3');
});

test('resumoLocal: descreve quantos contratos e tipos de pontos existem no escopo', () => {
  const res = buscar('Beta Logística');
  const texto = resumoLocal(res);
  assert.ok(texto.includes('Beta Logística'));
  assert.ok(texto.includes('cláusulas não válidas'));
});
