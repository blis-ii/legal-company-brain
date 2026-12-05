export type SpinalItemTipo = 'invalida' | 'ausente' | 'atencao' | 'coberta';
export type SpinalContractStatus = 'invalida' | 'atencao' | 'ok';
export type PlaybookPosicaoId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6';

export interface SpinalChance {
  rotulo: string;
  media: number;
  lo: number;
  hi: number;
  n_grupo: number;
}

export interface SpinalContractItem {
  tipo: SpinalItemTipo;
  posicao: PlaybookPosicaoId;
  tema: string;
  clausula: string;
  problema: string;
  alterar: string;
  trecho: string;
  leitura: number; // 0..1 (< 0.8 mostra "conferir")
  chance?: SpinalChance;
  prazo_nota?: string;
}

export interface SpinalDocumentPageClause {
  numero: string;
  titulo: string;
  texto: string;
  destaqueTipo?: SpinalItemTipo;
}

export interface SpinalDocumentPage {
  numeroPagina: number;
  cabecalho: string;
  clausulas: SpinalDocumentPageClause[];
}

export interface SpinalContract {
  id: string; // Deve casar com /^[A-Z]\d+$/ (ex.: C001)
  cliente: string; // ID do cliente (ex.: ALFA)
  fornecedor: string;
  apelido: string;
  categoria: string;
  valor_anual: number;
  status: SpinalContractStatus;
  pdf: string;
  prazo_revisao: string;
  dias_para_vencer: number;
  itens: SpinalContractItem[];
  paginas: SpinalDocumentPage[];
}

export interface SpinalClient {
  id: string;
  nome: string;
  domicilio: string;
}

export interface SpinalPlaybookPosicao {
  codigo: PlaybookPosicaoId;
  titulo: string;
  leis: string[];
  suspeita: boolean;
  resumoMudanca?: string;
}

export interface SpinalData {
  escritorio: string;
  hoje: string;
  clientes: SpinalClient[];
  contratos: SpinalContract[];
  posicoes: SpinalPlaybookPosicao[];
}

export const TEMAS_KEYWORDS: Record<PlaybookPosicaoId, string[]> = {
  P1: ['responsabilidade', 'indeniza', 'limite', 'cap', 'dano', 'multa', 'rescis', 'p1'],
  P2: ['juros', 'mora', 'ipca', 'igp-m', 'igpm', 'selic', 'correcao', '14.905', '14905', '406', 'p2'],
  P3: ['tributo', 'imposto', 'retencao', 'ibs', 'cbs', 'reforma', 'fiscal', 'p3'],
  P4: ['dado', 'pessoal', 'pessoais', 'lgpd', 'anpd', 'incidente', 'privacidade', 'suboperador', 'p4'],
  P5: ['foro', 'arbitragem', 'disputa', 'comarca', 'eleicao', 'p5'],
  P6: ['assinatura', 'icp', 'testemunha', 'representa', 'procuracao', 'p6'],
};

export const SPINAL_DATA: SpinalData = {
  escritorio: 'Lins & Moraes Advogados',
  hoje: '05/12/2026',
  clientes: [
    { id: 'ALFA', nome: 'Alfa Alimentos', domicilio: 'São Paulo/SP' },
    { id: 'BETA', nome: 'Beta Logística', domicilio: 'Curitiba/PR' },
    { id: 'GAMA', nome: 'Gama Energia', domicilio: 'Rio de Janeiro/RJ' },
    { id: 'DELTA', nome: 'Delta Saúde', domicilio: 'Belo Horizonte/MG' },
  ],
  posicoes: [
    {
      codigo: 'P1',
      titulo: 'Responsabilidade e multa rescisória',
      leis: ['Código Civil Art. 412 e Art. 927'],
      suspeita: false,
    },
    {
      codigo: 'P2',
      titulo: 'Juros e correção monetária',
      leis: ['Lei 14.905/2024', 'Art. 406 CC'],
      suspeita: true,
      resumoMudanca:
        'A Lei 14.905/2024 fixou o IPCA como índice legal de correção e a taxa Selic (deduzida do IPCA) para juros moratórios. Cláusulas com 1% a.m. fixo + IGP-M violam o novo teto do playbook.',
    },
    {
      codigo: 'P3',
      titulo: 'Tributos e repasse na Reforma Tributária',
      leis: ['LC 214/2025 (IBS/CBS)'],
      suspeita: true,
      resumoMudanca:
        'A regulamentação do IBS e da CBS exige cláusula expressa de reequilíbrio de preços líquidos na transição tributária 2026–2033.',
    },
    {
      codigo: 'P4',
      titulo: 'Dados pessoais e incidentes (LGPD)',
      leis: ['Resolução CD/ANPD nº 15/2024'],
      suspeita: false,
    },
    {
      codigo: 'P5',
      titulo: 'Foro e resolução de disputas',
      leis: ['CPC Art. 63 (Lei 14.879/2024)'],
      suspeita: false,
    },
    {
      codigo: 'P6',
      titulo: 'Assinatura digital e poderes de representação',
      leis: ['MP 2.200-2/2001 (ICP-Brasil)'],
      suspeita: false,
    },
  ],
  contratos: [
    {
      id: 'C001',
      cliente: 'ALFA',
      fornecedor: 'FrigoSul Insumos S.A.',
      apelido: 'frigosul',
      categoria: 'Fornecimento Contínuo',
      valor_anual: 1850000,
      status: 'invalida',
      pdf: 'contratos/C001.pdf',
      prazo_revisao: 'Vence aviso prévio em 9 dias (14/12/2026)',
      dias_para_vencer: 9,
      itens: [
        {
          tipo: 'invalida',
          posicao: 'P2',
          tema: 'Juros de mora e correção',
          clausula: '7.3',
          problema: 'Juros fixos de 2% ao mês cumulados com IGP-M contrariam o novo padrão da Lei 14.905/2024.',
          alterar:
            'Cláusula 7.3 — Em caso de atraso, incidirá correção monetária pelo IPCA e juros moratórios pela taxa legal (Selic deduzida do IPCA), conforme Lei 14.905/2024.',
          trecho: 'juros de mora de 2% ao mês cumulados com variação positiva do IGP-M',
          leitura: 0.96,
          chance: { rotulo: 'estimativa', media: 0.25, lo: 0.12, hi: 0.41, n_grupo: 16 },
          prazo_nota: 'Regularizar antes da renovação automática em 9 dias',
        },
        {
          tipo: 'ausente',
          posicao: 'P3',
          tema: 'Tributos e repasse IBS/CBS',
          clausula: '9.4 (Ausente)',
          problema: 'Ausência de cláusula de ajuste automático de preços para substituição de PIS/Cofins/ICMS por CBS e IBS.',
          alterar:
            'Incluir Cláusula 9.4 — Na entrada em vigor das alíquotas de CBS e IBS (LC 214/2025), os preços serão recalculados pelo valor líquido de tributos.',
          trecho: 'Os preços incluem os impostos vigentes na data de assinatura',
          leitura: 0.91,
          prazo_nota: 'Obrigatório para vigência 2027',
        },
        {
          tipo: 'atencao',
          posicao: 'P1',
          tema: 'Multa rescisória e aviso prévio',
          clausula: '12.1',
          problema: 'Janela de aviso prévio de 30 dias sem multa encerra-se em 9 dias (14/12/2026).',
          alterar:
            'Notificar a FrigoSul até 14/12/2026 condicionando a renovação à assinatura do Aditivo da Lei 14.905.',
          trecho: 'renovação automática por 12 meses salvo aviso prévio de 30 dias',
          leitura: 0.94,
          chance: { rotulo: 'estimativa', media: 0.78, lo: 0.62, hi: 0.89, n_grupo: 14 },
          prazo_nota: 'Vence em 9 dias',
        },
      ],
      paginas: [
        {
          numeroPagina: 1,
          cabecalho: 'INSTRUMENTO PARTICULAR DE FORNECIMENTO DE INSUMOS · CONTRATO C001',
          clausulas: [
            {
              numero: '1.1',
              titulo: 'Partes e Objeto',
              texto:
                'Pelo presente instrumento, ALFA ALIMENTOS S.A., com sede em São Paulo/SP, e FRIGOSUL INSUMOS S.A. ajustam o fornecimento contínuo de insumos refrigerados pelo valor estimado de R$ 1.850.000,00 ao ano.',
            },
            {
              numero: '7.3',
              titulo: 'Atraso no Pagamento e Encargos Moratórios',
              texto:
                'O atraso no pagamento de qualquer fatura sujeitará a Contratante a multa de 2% e juros de mora de 2% ao mês cumulados com variação positiva do IGP-M, calculados pro rata die até a efetiva quitação.',
              destaqueTipo: 'invalida',
            },
            {
              numero: '9.1',
              titulo: 'Preços e Tributos Atuais',
              texto:
                'Os preços incluem os impostos vigentes na data de assinatura (ICMS, PIS e COFINS), não havendo previsão contratual específica para a transição do IBS e da CBS da Reforma Tributária.',
              destaqueTipo: 'ausente',
            },
          ],
        },
        {
          numeroPagina: 2,
          cabecalho: 'CONTRATO C001 · VIGÊNCIA, RESCISÃO E FORO (PÁGINA 2 DE 2)',
          clausulas: [
            {
              numero: '12.1',
              titulo: 'Vigência e Renovação Automática',
              texto:
                'Este contrato vigorará por 24 meses, com renovação automática por 12 meses salvo aviso prévio de 30 dias antes do termo final (data-limite de notificação: 14/12/2026).',
              destaqueTipo: 'atencao',
            },
            {
              numero: '15.1',
              titulo: 'Foro de Eleição',
              texto:
                'Fica eleito o foro da Comarca de São Paulo/SP, domicílio da Contratante, para dirimir quaisquer dúvidas oriundas deste instrumento, em conformidade com o Art. 63 do CPC.',
            },
          ],
        },
      ],
    },
    {
      id: 'C002',
      cliente: 'ALFA',
      fornecedor: 'CloudBR Tecnologia Ltda.',
      apelido: 'cloudbr',
      categoria: 'Licenciamento SaaS & Nuvem',
      valor_anual: 960000,
      status: 'invalida',
      pdf: 'contratos/C002.pdf',
      prazo_revisao: 'Revisão de aditivo LGPD vence em 14 dias (19/12/2026)',
      dias_para_vencer: 14,
      itens: [
        {
          tipo: 'invalida',
          posicao: 'P4',
          tema: 'Dados pessoais e notificação ANPD',
          clausula: '11.4',
          problema: 'Prazo de comunicação de incidente de 7 dias corridos viola o prazo máximo de 3 dias úteis da Resolução CD/ANPD nº 15/2024.',
          alterar:
            'Cláusula 11.4 — A Operadora notificará a Controladora em até 24 horas e apoiará a comunicação à ANPD no prazo de 3 (três) dias úteis (Res. CD/ANPD nº 15/2024).',
          trecho: 'comunicar qualquer incidente de segurança no prazo de até 7 dias corridos',
          leitura: 0.74, // < 0.8 -> mostra "conferir"
          chance: { rotulo: 'estimativa', media: 0.15, lo: 0.05, hi: 0.31, n_grupo: 18 },
          prazo_nota: 'Conferir leitura do PDF (digitalização com rasura)',
        },
        {
          tipo: 'coberta',
          posicao: 'P1',
          tema: 'Limite de responsabilidade (Cap)',
          clausula: '14.2',
          problema: 'Teto de responsabilidade reduzido para 10% do valor anual, coberto por exceção aprovada pelo Sócio até 31/12/2026.',
          alterar:
            'Exceção válida para Alfa Alimentos até 31/12/2026. Caso não seja renovada pelo Sócio, restaurar o teto padrão de 100% do valor anual.',
          trecho: 'limitada ao montante máximo equivalente a 10% do valor anual do contrato',
          leitura: 0.95,
          chance: { rotulo: 'estimativa', media: 0.85, lo: 0.71, hi: 0.94, n_grupo: 20 },
          prazo_nota: 'Exceção vence em 26 dias (31/12/2026)',
        },
      ],
      paginas: [
        {
          numeroPagina: 1,
          cabecalho: 'CONTRATO DE LICENCIAMENTO SAAS & HOSPEDAGEM EM NUVEM · C002',
          clausulas: [
            {
              numero: '1.1',
              titulo: 'Objeto do Licenciamento SaaS',
              texto:
                'A CLOUDBR TECNOLOGIA LTDA. disponibilizará à ALFA ALIMENTOS S.A. plataforma em nuvem para gestão de estoque e faturamento logístico.',
            },
            {
              numero: '11.4',
              titulo: 'Incidentes de Segurança e Proteção de Dados (LGPD)',
              texto:
                'Na hipótese de vazamento ou acesso não autorizado a dados pessoais, a Contratada obriga-se a comunicar qualquer incidente de segurança no prazo de até 7 dias corridos após a confirmação técnica.',
              destaqueTipo: 'invalida',
            },
            {
              numero: '14.2',
              titulo: 'Limitação de Responsabilidade (Exceção Aprovada)',
              texto:
                'A responsabilidade indenizatória total da Contratada fica limitada ao montante máximo equivalente a 10% do valor anual do contrato, conforme alçada aprovada até 31/12/2026.',
              destaqueTipo: 'coberta',
            },
          ],
        },
      ],
    },
    {
      id: 'C003',
      cliente: 'BETA',
      fornecedor: 'Transul Frota & Logística S.A.',
      apelido: 'transul',
      categoria: 'Transporte Rodoviário',
      valor_anual: 3400000,
      status: 'invalida',
      pdf: 'contratos/C003.pdf',
      prazo_revisao: 'Renovação tarifária em 18 dias (23/12/2026)',
      dias_para_vencer: 18,
      itens: [
        {
          tipo: 'invalida',
          posicao: 'P5',
          tema: 'Foro de eleição aleatório',
          clausula: '18.1',
          problema: 'Eleição do foro de Manaus/AM sem vínculo com o domicílio das partes (Curitiba/PR e Porto Alegre/RS) viola a Lei 14.879/2024 (Art. 63 CPC).',
          alterar:
            'Cláusula 18.1 — Fica eleito o foro da Comarca de Curitiba/PR, domicílio da Contratante Beta Logística, nos termos do Art. 63, § 1º do CPC.',
          trecho: 'elegem o foro da Comarca de Manaus/AM com renúncia a qualquer outro',
          leitura: 0.93,
          chance: { rotulo: 'estimativa', media: 0.10, lo: 0.02, hi: 0.24, n_grupo: 15 },
          prazo_nota: 'Risco de declínio de competência de ofício',
        },
        {
          tipo: 'invalida',
          posicao: 'P2',
          tema: 'Juros de mora acima do limite legal',
          clausula: '6.2',
          problema: 'Previsão de juros moratórios de 1,5% ao mês mais taxa CDI sem teto legal da Lei 14.905/2024.',
          alterar:
            'Cláusula 6.2 — Substituir por correção pelo IPCA e juros legais conforme Art. 406 do Código Civil (Lei 14.905/2024).',
          trecho: 'juros moratórios de 1,5% ao mês acrescidos da variação integral do CDI',
          leitura: 0.89,
          chance: { rotulo: 'estimativa', media: 0.30, lo: 0.16, hi: 0.47, n_grupo: 12 },
          prazo_nota: 'Adequação no reajuste de 23/12/2026',
        },
        {
          tipo: 'atencao',
          posicao: 'P6',
          tema: 'Assinatura sem certificado ICP-Brasil',
          clausula: '19.2',
          problema: 'Minuta prevê assinatura eletrônica simples sem exigência de certificado ICP-Brasil ou validação societária.',
          alterar:
            'Cláusula 19.2 — As partes reconhecem como válida a assinatura digital realizada exclusivamente mediante certificado ICP-Brasil padrão A1/A3.',
          trecho: 'assinatura eletrônica simples mediante clique de aceite por e-mail',
          leitura: 0.77, // < 0.8 -> mostra "conferir"
          prazo_nota: 'Conferir poderes na procuração anexa',
        },
      ],
      paginas: [
        {
          numeroPagina: 1,
          cabecalho: 'CONTRATO DE TRANSPORTE RODOVIÁRIO DE CARGAS · CONTRATO C003',
          clausulas: [
            {
              numero: '6.2',
              titulo: 'Encargos por Atraso no Frete',
              texto:
                'O inadimplemento das faturas quinzenais acarretará juros moratórios de 1,5% ao mês acrescidos da variação integral do CDI desde o vencimento.',
              destaqueTipo: 'invalida',
            },
            {
              numero: '18.1',
              titulo: 'Foro e Jurisdição',
              texto:
                'Para dirimir quaisquer controvérsias oriundas deste contrato, as partes elegem o foro da Comarca de Manaus/AM com renúncia a qualquer outro, por mais privilegiado que seja.',
              destaqueTipo: 'invalida',
            },
            {
              numero: '19.2',
              titulo: 'Forma de Assinatura',
              texto:
                'O presente instrumento poderá ser formalizado por assinatura eletrônica simples mediante clique de aceite por e-mail corporativo.',
              destaqueTipo: 'atencao',
            },
          ],
        },
      ],
    },
    {
      id: 'C004',
      cliente: 'GAMA',
      fornecedor: 'Solaris Engenharia Elétrica S.A.',
      apelido: 'solaris',
      categoria: 'EPC & Manutenção de Subestações',
      valor_anual: 5200000,
      status: 'invalida',
      pdf: 'contratos/C004.pdf',
      prazo_revisao: 'Prazo de garantia técnica vence em 21 dias (26/12/2026)',
      dias_para_vencer: 21,
      itens: [
        {
          tipo: 'ausente',
          posicao: 'P4',
          tema: 'Anexo de proteção de dados e suboperadores',
          clausula: '13.2 (Ausente)',
          problema: 'Suprimido o parágrafo de controle de suboperadores internacionais de telemetria da subestação.',
          alterar:
            'Restaurar § 2º da Cláusula 13.2 — É vedada a subcontratação de operadores de dados fora do Brasil sem anuência prévia e cláusulas-padrão da ANPD.',
          trecho: 'A Contratada poderá utilizar provedores externos de telemetria',
          leitura: 0.78, // < 0.8 -> mostra "conferir"
          chance: { rotulo: 'estimativa', media: 0.20, lo: 0.08, hi: 0.36, n_grupo: 10 },
          prazo_nota: 'Conferir divergência entre versão Drive e E-mail',
        },
        {
          tipo: 'atencao',
          posicao: 'P3',
          tema: 'Cláusula de transição IBS/CBS',
          clausula: '8.5',
          problema: 'Redação prevê renegociação genérica em 90 dias sem fórmula automática de repasse de créditos de IBS/CBS.',
          alterar:
            'Cláusula 8.5 — O reequilíbrio observará automaticamente a alíquota efetiva líquida de créditos de IBS e CBS apurada no período.',
          trecho: 'renegociar de boa-fé os preços em até 90 dias após mudança tributária',
          leitura: 0.92,
          chance: { rotulo: 'estimativa', media: 0.68, lo: 0.51, hi: 0.82, n_grupo: 15 },
          prazo_nota: 'Revisar até fechamento do trimestre',
        },
      ],
      paginas: [
        {
          numeroPagina: 1,
          cabecalho: 'CONTRATO DE ENGENHARIA E MANUTENÇÃO DE SUBESTAÇÕES · C004',
          clausulas: [
            {
              numero: '8.5',
              titulo: 'Reequilíbrio por Alteração Tributária',
              texto:
                'Na hipótese de criação ou extinção de tributos incidentes sobre o faturamento, as partes comprometem-se a renegociar de boa-fé os preços em até 90 dias após mudança tributária.',
              destaqueTipo: 'atencao',
            },
            {
              numero: '13.2',
              titulo: 'Dados Operacionais e Telemetria',
              texto:
                'A Contratada poderá utilizar provedores externos de telemetria para monitoramento remoto das subestações da Gama Energia.',
              destaqueTipo: 'ausente',
            },
          ],
        },
      ],
    },
    {
      id: 'C005',
      cliente: 'DELTA',
      fornecedor: 'BioLab Diagnósticos Ltda.',
      apelido: 'biolab',
      categoria: 'Prestação de Serviços Médicos',
      valor_anual: 780000,
      status: 'atencao',
      pdf: 'contratos/C005.pdf',
      prazo_revisao: 'Vencimento da exceção de alçada em 25 dias (30/12/2026)',
      dias_para_vencer: 25,
      itens: [
        {
          tipo: 'atencao',
          posicao: 'P1',
          tema: 'Teto indenizatório para dados sensíveis de saúde',
          clausula: '10.3',
          problema: 'Limite de responsabilidade de 100% do contrato não excepciona expressamente incidentes com dados sensíveis de pacientes.',
          alterar:
            'Cláusula 10.3 — O limite de responsabilidade não se aplica a violações de dados pessoais sensíveis de saúde (Art. 11 da LGPD).',
          trecho: 'limite global de responsabilidade corresponderá a 100% do valor anual',
          leitura: 0.91,
          chance: { rotulo: 'estimativa', media: 0.55, lo: 0.39, hi: 0.70, n_grupo: 11 },
          prazo_nota: 'Renovação anual em 30/12/2026',
        },
        {
          tipo: 'coberta',
          posicao: 'P2',
          tema: 'Prazo estendido de pagamento sem juros',
          clausula: '5.4',
          problema: 'Tolerância de 15 dias sem juros de mora autorizada por exceção do Sócio para Delta Saúde.',
          alterar:
            'Exceção coberta pelo memorando societário #DL-09 até 30/06/2027.',
          trecho: 'período de carência de 15 dias corridos sem incidência de encargos',
          leitura: 0.97,
          chance: { rotulo: 'estimativa', media: 0.88, lo: 0.74, hi: 0.96, n_grupo: 19 },
        },
      ],
      paginas: [
        {
          numeroPagina: 1,
          cabecalho: 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS LABORATORIAIS · C005',
          clausulas: [
            {
              numero: '5.4',
              titulo: 'Condições de Faturamento e Carência (Exceção Coberta)',
              texto:
                'Fica concedido à DELTA SAÚDE período de carência de 15 dias corridos sem incidência de encargos moratórios após o vencimento de cada fatura.',
              destaqueTipo: 'coberta',
            },
            {
              numero: '10.3',
              titulo: 'Limite Global de Responsabilidade Civil',
              texto:
                'O limite global de responsabilidade corresponderá a 100% do valor anual efetivamente pago pela Contratante nos 12 meses anteriores ao evento.',
              destaqueTipo: 'atencao',
            },
          ],
        },
      ],
    },
  ],
};

export interface ContratoFiltrado {
  contrato: SpinalContract;
  clienteObj: SpinalClient;
  itensFiltrados: SpinalContractItem[];
  pendenciasCount: number; // invalida + ausente no contrato
}

export interface BuscaResultado {
  queryOriginal: string;
  clienteDetectado?: SpinalClient;
  contratoDetectado?: SpinalContract;
  temasDetectados: PlaybookPosicaoId[];
  tipoDetectado?: SpinalItemTipo;
  contratos: ContratoFiltrado[];
  totalContratosComPontos: number;
  totalInvalidas: number;
  totalAusentes: number;
  totalAtencao: number;
  totalCobertas: number;
  posicoesSuspeitasNoEscopo: SpinalPlaybookPosicao[];
}

/**
 * Normaliza texto: remove acentos, converte para minúsculas e padroniza espaços.
 */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Formata valor anual em Reais corrigindo o caso de borda de valores < R$ 500
 * (nunca exibe "R$ 0 mil/ano").
 */
export function formatarBrlAnual(valor: number): string {
  if (valor <= 0) return 'R$ 0/ano';
  if (valor < 1000) {
    return `R$ ${Math.round(valor).toLocaleString('pt-BR')}/ano`;
  }
  const emMil = Math.round(valor / 1000);
  return `R$ ${emMil.toLocaleString('pt-BR')} mil/ano`;
}

/**
 * Executa a busca determinística local nos contratos por cliente, fornecedor, apelido/id, tema e tipo.
 */
export function buscar(query: string, data: SpinalData = SPINAL_DATA): BuscaResultado {
  const norm = normalizarTexto(query);

  // 1. Detecta contrato pelo id (ex.: C001) ou apelido/fornecedor. Se houver contrato, ele tem prioridade sobre o cliente.
  let contratoDetectado: SpinalContract | undefined;
  for (const c of data.contratos) {
    const idNorm = normalizarTexto(c.id);
    const apelidoNorm = normalizarTexto(c.apelido);
    const fornNorm = normalizarTexto(c.fornecedor);
    const regexId = new RegExp(`\\b${idNorm}\\b`, 'i');
    if (
      (norm && regexId.test(norm)) ||
      (apelidoNorm && norm.includes(apelidoNorm)) ||
      (fornNorm && norm.includes(fornNorm))
    ) {
      contratoDetectado = c;
      break;
    }
  }

  // 2. Detecta cliente pelo primeiro nome ou ID (ex.: "alfa", "beta", "gama", "delta")
  let clienteDetectado: SpinalClient | undefined;
  if (!contratoDetectado) {
    for (const cli of data.clientes) {
      const primeiroNome = normalizarTexto(cli.nome.split(' ')[0]);
      const idCli = normalizarTexto(cli.id);
      if (
        (primeiroNome && norm.includes(primeiroNome)) ||
        (idCli && norm.includes(idCli))
      ) {
        clienteDetectado = cli;
        break;
      }
    }
  } else {
    clienteDetectado = data.clientes.find((c) => c.id === contratoDetectado!.cliente);
  }

  // 3. Detecta temas por palavras-chave de TEMAS_KEYWORDS
  const temasDetectados: PlaybookPosicaoId[] = [];
  (Object.keys(TEMAS_KEYWORDS) as PlaybookPosicaoId[]).forEach((posId) => {
    const keywords = TEMAS_KEYWORDS[posId];
    if (keywords.some((kw) => norm.includes(normalizarTexto(kw)))) {
      temasDetectados.push(posId);
    }
  });

  // 4. Detecta tipo
  let tipoDetectado: SpinalItemTipo | undefined;
  if (
    norm.includes('invalid') ||
    norm.includes('errad') ||
    norm.includes('problema') ||
    norm.includes('nao vale') ||
    norm.includes('nao esta valid')
  ) {
    tipoDetectado = 'invalida';
  } else if (
    norm.includes('ausen') ||
    norm.includes('falta') ||
    norm.includes('omiss')
  ) {
    tipoDetectado = 'ausente';
  } else if (
    norm.includes('exceca') ||
    norm.includes('exceco') ||
    norm.includes('cobert')
  ) {
    tipoDetectado = 'coberta';
  } else if (
    norm.includes('atenca') ||
    norm.includes('prazo') ||
    norm.includes('venc')
  ) {
    tipoDetectado = 'atencao';
  }

  // 5. Filtra contratos no escopo
  const contratosEscopo = data.contratos.filter((c) => {
    if (contratoDetectado) return c.id === contratoDetectado.id;
    if (clienteDetectado) return c.cliente === clienteDetectado.id;
    return true;
  });

  // 6. Filtra itens de cada contrato e ordena pelo número de pendências (invalida + ausente) decrescente
  const contratosFiltrados: ContratoFiltrado[] = [];
  let totalInvalidas = 0;
  let totalAusentes = 0;
  let totalAtencao = 0;
  let totalCobertas = 0;
  const posicoesEncontradas = new Set<PlaybookPosicaoId>();

  for (const c of contratosEscopo) {
    const itensFiltrados = c.itens.filter((item) => {
      const matchTema =
        temasDetectados.length === 0 || temasDetectados.includes(item.posicao);

      let matchTipo = true;
      if (tipoDetectado) {
        // Quando o usuário pergunta "o que não está válido?", incluímos 'invalida' e 'ausente' (as pendências que invalidam a minuta),
        // a menos que tenha pedido especificamente 'ausente'
        if (
          tipoDetectado === 'invalida' &&
          (norm.includes('nao esta valid') || norm.includes('nao vale') || norm.includes('pendencia'))
        ) {
          matchTipo = item.tipo === 'invalida' || item.tipo === 'ausente';
        } else {
          matchTipo = item.tipo === tipoDetectado;
        }
      } else {
        // Sem filtro de tipo, exclui 'coberta', a menos que haja tema específico pesquisado
        matchTipo = item.tipo !== 'coberta' || temasDetectados.length > 0;
      }

      return matchTema && matchTipo;
    });

    const pendenciasCount = c.itens.filter(
      (i) => i.tipo === 'invalida' || i.tipo === 'ausente'
    ).length;

    if (itensFiltrados.length > 0) {
      for (const it of itensFiltrados) {
        posicoesEncontradas.add(it.posicao);
        if (it.tipo === 'invalida') totalInvalidas++;
        if (it.tipo === 'ausente') totalAusentes++;
        if (it.tipo === 'atencao') totalAtencao++;
        if (it.tipo === 'coberta') totalCobertas++;
      }

      const cliObj =
        data.clientes.find((cl) => cl.id === c.cliente) || {
          id: c.cliente,
          nome: c.cliente,
          domicilio: '',
        };

      contratosFiltrados.push({
        contrato: c,
        clienteObj: cliObj,
        itensFiltrados,
        pendenciasCount,
      });
    }
  }

  contratosFiltrados.sort((a, b) => b.pendenciasCount - a.pendenciasCount);

  const posicoesSuspeitasNoEscopo = data.posicoes.filter(
    (p) => p.suspeita && posicoesEncontradas.has(p.codigo)
  );

  return {
    queryOriginal: query,
    clienteDetectado,
    contratoDetectado,
    temasDetectados,
    tipoDetectado,
    contratos: contratosFiltrados,
    totalContratosComPontos: contratosFiltrados.length,
    totalInvalidas,
    totalAusentes,
    totalAtencao,
    totalCobertas,
    posicoesSuspeitasNoEscopo,
  };
}

/**
 * Gera a frase determinística de resumo local (fallback sem IA e cabeçalho de contagem).
 */
export function resumoLocal(resultado: BuscaResultado): string {
  const escopoLabel = resultado.contratoDetectado
    ? `no contrato ${resultado.contratoDetectado.id} (${resultado.contratoDetectado.fornecedor})`
    : resultado.clienteDetectado
    ? `para ${resultado.clienteDetectado.nome}`
    : 'na carteira de Lins & Moraes';

  if (resultado.totalContratosComPontos === 0) {
    return `Nenhuma pendência encontrada ${escopoLabel} para os filtros informados.`;
  }

  const partes: string[] = [];
  if (resultado.totalInvalidas > 0) {
    partes.push(
      `${resultado.totalInvalidas} ${
        resultado.totalInvalidas === 1 ? 'cláusula não válida' : 'cláusulas não válidas'
      }`
    );
  }
  if (resultado.totalAusentes > 0) {
    partes.push(
      `${resultado.totalAusentes} ${
        resultado.totalAusentes === 1 ? 'cláusula ausente' : 'cláusulas ausentes'
      }`
    );
  }
  if (resultado.totalAtencao > 0) {
    partes.push(
      `${resultado.totalAtencao} ${
        resultado.totalAtencao === 1 ? 'ponto de atenção/prazo' : 'pontos de atenção/prazo'
      }`
    );
  }
  if (resultado.totalCobertas > 0) {
    partes.push(
      `${resultado.totalCobertas} ${
        resultado.totalCobertas === 1 ? 'válida por exceção' : 'válidas por exceção'
      }`
    );
  }

  return `Encontramos ${resultado.totalContratosComPontos} ${
    resultado.totalContratosComPontos === 1 ? 'contrato' : 'contratos'
  } com pontos ${escopoLabel}: ${partes.join(', ')}.`;
}

/**
 * Gera a resposta direta (até 6 frases, sem markdown, em português, citando contrato e cláusula,
 * começando pelo que não está válido e avisando quando o playbook precisa de revisão por mudança de lei).
 */
export function gerarRespostaSintese(resultado: BuscaResultado): string {
  if (resultado.totalContratosComPontos === 0) {
    return 'Não foram localizadas cláusulas inválidas, ausentes ou em atenção para essa consulta nos contratos listados. Você pode buscar pelo nome do cliente (Alfa, Beta, Gama ou Delta), pelo código do contrato (C001 a C005) ou por temas como juros, LGPD, foro e tributos.';
  }

  const frases: string[] = [];

  // Frase 1: Começa pelo que não está válido citando contrato e cláusula
  const invalidos: string[] = [];
  const ausentes: string[] = [];
  const atencoes: string[] = [];

  for (const cf of resultado.contratos) {
    for (const item of cf.itensFiltrados) {
      if (item.tipo === 'invalida') {
        invalidos.push(
          `no contrato ${cf.contrato.id} (${cf.clienteObj.nome} / ${cf.contrato.fornecedor}), a cláusula ${item.clausula} sobre ${item.tema.toLowerCase()} não é válida porque ${item.problema.charAt(0).toLowerCase() + item.problema.slice(1)}`
        );
      } else if (item.tipo === 'ausente') {
        ausentes.push(
          `no contrato ${cf.contrato.id} (${cf.contrato.fornecedor}), falta a cláusula ${item.clausula} de ${item.tema.toLowerCase()}`
        );
      } else if (item.tipo === 'atencao') {
        atencoes.push(
          `o contrato ${cf.contrato.id} exige atenção na cláusula ${item.clausula} (${item.problema})`
        );
      }
    }
  }

  if (invalidos.length > 0) {
    frases.push(`Prioridade para o que não está válido: ${invalidos[0]}`);
    if (invalidos.length > 1) {
      frases.push(`Além disso, ${invalidos.slice(1, 3).join('; e ')}`);
    }
  }

  if (ausentes.length > 0 && frases.length < 4) {
    frases.push(`Quanto a omissões contratuais, ${ausentes.slice(0, 2).join('; além disso, ')}.`);
  }

  if (atencoes.length > 0 && frases.length < 5) {
    frases.push(`Sobre prazos e pontos de atenção, ${atencoes[0]}`);
  }

  // Aviso obrigatório de revisão do playbook quando lei mudou
  if (resultado.posicoesSuspeitasNoEscopo.length > 0) {
    const nomesPos = resultado.posicoesSuspeitasNoEscopo
      .map((p) => `${p.codigo} (${p.titulo} — ${p.leis.join(', ')})`)
      .join(' e ');
    frases.push(
      `Atenção ao Playbook: a posição ${nomesPos} precisa de revisão imediata devido à mudança legislativa recente.`
    );
  }

  // Frase final com orientação de alteração
  if (frases.length < 6) {
    frases.push(
      'Abra qualquer contrato abaixo para visualizar o trecho marcado no PDF e copiar a redação substitutiva sugerida.'
    );
  }

  return frases.slice(0, 6).join(' ');
}

/**
 * Localiza o trecho no documento PDF (página por página), removendo espaços e hífens de quebra
 * de linha e comparando os 28 primeiros caracteres normalizados.
 */
export function localizarTrechoNoDocumento(
  paginas: SpinalDocumentPage[],
  trecho: string
): {
  encontrado: boolean;
  numeroPagina: number;
  clausulaNumero?: string;
  chaveNormalizada28: string;
} {
  const limparParaBuscaPdf = (str: string) =>
    normalizarTexto(str)
      .replace(/-\s*\n\s*/g, '') // trata hífens de quebra de linha no PDF
      .replace(/[\s\-\.,;:()\/]+/g, '');

  const chaveNormalizada28 = limparParaBuscaPdf(trecho).slice(0, 28);

  if (!chaveNormalizada28) {
    return { encontrado: false, numeroPagina: 1, chaveNormalizada28: '' };
  }

  for (const pag of paginas) {
    for (const cl of pag.clausulas) {
      const textoClausulaLimpo = limparParaBuscaPdf(cl.texto);
      if (textoClausulaLimpo.includes(chaveNormalizada28)) {
        return {
          encontrado: true,
          numeroPagina: pag.numeroPagina,
          clausulaNumero: cl.numero,
          chaveNormalizada28,
        };
      }
    }
  }

  return {
    encontrado: false,
    numeroPagina: 1,
    chaveNormalizada28,
  };
}
