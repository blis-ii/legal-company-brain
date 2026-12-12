import {
  Activity,
  BookOpenCheck,
  FileClock,
  FileSearch,
  Fingerprint,
  GitBranch,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'produto', label: 'Produto' },
  { id: 'como-funciona', label: 'Como funciona' },
  { id: 'modulos', label: 'Módulos' },
  { id: 'seguranca', label: 'Segurança' },
  { id: 'duvidas', label: 'Dúvidas' },
];

export const IMPACT_STEPS = [
  {
    id: 'norma',
    code: 'LEI 14.905/2024',
    title: 'A norma mudou',
    detail: 'Arts. 389 e 406 do Código Civil · vigência em 28/06/2024',
    status: 'FATO NOVO',
    tone: 'neutral',
  },
  {
    id: 'playbook',
    code: 'PLAYBOOK · P2',
    title: 'A posição ficou para trás',
    detail: 'Última revisão em 15/08/2023, antes da alteração legal',
    status: 'REVER',
    tone: 'rever',
  },
  {
    id: 'contrato',
    code: 'C1 · CLÁUSULA 5.1',
    title: 'O contrato precisa de decisão',
    detail: 'A regra encontra o impacto. O advogado confirma o próximo passo.',
    status: 'VENCIDA',
    tone: 'vencida',
  },
] as const;

export const FLOW_STEPS = [
  {
    title: 'A IA lê as fontes',
    text: 'E-mails, contratos, playbook e normas viram conhecimento pesquisável. O conteúdo é tratado como dado, nunca como instrução.',
    meta: 'INGESTÃO',
  },
  {
    title: 'O contexto respeita a pasta',
    text: 'A busca só enxerga o que aquela pessoa pode ver. A conferência de acesso acontece antes de qualquer resposta.',
    meta: 'ACESSO',
  },
  {
    title: 'A regra calcula a vigência',
    text: 'Datas, revisões, exceções e dependências determinam o status. A IA não escolhe a cor nem confirma vínculos.',
    meta: 'REGRA',
  },
  {
    title: 'A resposta mostra a prova',
    text: 'Cada afirmação aponta para o e-mail, contrato ou norma de origem. Sem evidência suficiente, o Spinal se abstém.',
    meta: 'FONTE',
  },
  {
    title: 'A pessoa decide e tudo fica registrado',
    text: 'A confirmação humana cria um novo vínculo, sem apagar o histórico. A decisão entra na trilha de auditoria.',
    meta: 'DECISÃO',
  },
];

export interface ModuleItem {
  id: string;
  title: string;
  short: string;
  description: string;
  icon: LucideIcon;
  category: 'Revisar' | 'Decidir' | 'Auditar';
}

export const MODULES: ModuleItem[] = [
  {
    id: 'pendencias',
    title: 'Pendências do dia',
    short: 'O que precisa de atenção, primeiro.',
    description: 'Busca por cliente, contrato ou tema e organiza as pendências por prioridade. O dia começa com uma fila clara, não com uma caixa de entrada.',
    icon: LayoutDashboard,
    category: 'Revisar',
  },
  {
    id: 'leituras',
    title: 'Leituras a confirmar',
    short: 'A IA extrai; o advogado confirma.',
    description: 'Mostra as cinco leituras de cada cláusula, a concordância e o valor final. Quando o limite não é atingido, a revisão humana é obrigatória.',
    icon: FileSearch,
    category: 'Revisar',
  },
  {
    id: 'contratos',
    title: 'Situação dos contratos',
    short: 'Vigência cláusula por cláusula.',
    description: 'Cruza contrato, playbook, norma e exceção para mostrar o que vale, o que venceu e o que depende de uma decisão.',
    icon: Activity,
    category: 'Revisar',
  },
  {
    id: 'assistente',
    title: 'Assistente jurídico',
    short: 'Respostas com fonte e contexto.',
    description: 'Responde dentro das pastas autorizadas, reconstrói a cronologia e cita o trecho de origem. Se não encontra prova, se abstém.',
    icon: Sparkles,
    category: 'Revisar',
  },
  {
    id: 'playbook',
    title: 'Teses e legislação',
    short: 'O conhecimento conectado à norma.',
    description: 'Cada posição do playbook fica ligada aos dispositivos que a sustentam. A mudança legal alcança o que depende dela.',
    icon: BookOpenCheck,
    category: 'Decidir',
  },
  {
    id: 'excecoes',
    title: 'Exceções aprovadas',
    short: 'Quem aprovou, para quê e até quando.',
    description: 'Reúne exceções de e-mail, WhatsApp e decisões internas com escopo, responsável e validade. Uma exceção vencida deixa de proteger o contrato.',
    icon: FileClock,
    category: 'Decidir',
  },
  {
    id: 'auditoria',
    title: 'Auditoria e qualidade',
    short: 'A prova de como cada decisão aconteceu.',
    description: 'Calibração, auditoria cega, decisões do sócio e registros de acesso negado ficam reunidos para conferência posterior.',
    icon: ShieldCheck,
    category: 'Auditar',
  },
];

export const SOURCES = [
  {
    id: 1,
    type: 'CONTRATO',
    title: 'C1 · Nuvem Clara (TI)',
    meta: 'Cláusula 10.1 · versão vigente',
    excerpt: 'A responsabilidade total da CONTRATADA fica limitada ao valor efetivamente pago nos 6 (seis) meses anteriores ao evento.',
    icon: FileSearch,
  },
  {
    id: 2,
    type: 'E-MAIL',
    title: 'Helena Lins · Nuvem Clara — exceção',
    meta: '18/03/2026 · 14:32',
    excerpt: 'Aprovo a exceção E1 para fornecedores de TI até R$ 500 mil/ano, válida até 31/12/2026.',
    icon: GitBranch,
  },
  {
    id: 3,
    type: 'PLAYBOOK',
    title: 'P1 · Limitação de responsabilidade',
    meta: 'Posição padrão do escritório',
    excerpt: 'O teto padrão é de 12 meses. Desvios exigem exceção aprovada por sócio, com escopo e validade registrados.',
    icon: BookOpenCheck,
  },
];

export const ACCESS_PROFILES = [
  {
    role: 'Sócio gestor',
    scope: 'Todas as pastas autorizadas',
    abilities: ['Aprova posições do playbook', 'Decide exceções', 'Conduz auditoria cega'],
    icon: Scale,
  },
  {
    role: 'Advogada sênior',
    scope: 'Clientes da sua carteira',
    abilities: ['Confere leituras da IA', 'Revisa contratos', 'Consulta fontes e alertas'],
    icon: ShieldCheck,
  },
  {
    role: 'Estagiário',
    scope: 'Somente pastas concedidas',
    abilities: ['Consulta o que foi compartilhado', 'Não vê o restante do escritório', 'Não confirma vínculos sozinho'],
    icon: Fingerprint,
  },
];

export const FAQS = [
  {
    question: 'O Spinal substitui a revisão do advogado?',
    answer: 'Não. A IA lê, extrai e organiza evidências. Regras determinísticas calculam o status e uma pessoa confirma os vínculos e as decisões que exigem julgamento jurídico.',
  },
  {
    question: 'O que acontece quando a IA não encontra a resposta?',
    answer: 'O Spinal se abstém. A ausência de evidência não vira uma resposta inventada: o item pode seguir para revisão humana com o contexto disponível.',
  },
  {
    question: 'Quem pode ver os contratos e e-mails?',
    answer: 'O acesso é definido por pasta, não por cargo. Quem não tem a pasta não recebe conteúdo dela na busca, no assistente ou na trilha consultada.',
  },
  {
    question: 'A IA decide se uma cláusula ainda vale?',
    answer: 'Não. A vigência vem de regra: alteração legal, data de revisão, dependências e validade das exceções. O resultado precisa ser explicável e auditável.',
  },
  {
    question: 'O que entra na trilha de auditoria?',
    answer: 'Perguntas, fontes utilizadas, decisões humanas, confirmações de vínculo, eventos da central e acessos negados. A trilha é separada da memória da conversa.',
  },
  {
    question: 'Os dados do escritório são usados para treinar modelos?',
    answer: 'A arquitetura prevê provedores configurados para não treinar com os dados enviados. Antes de um piloto com dados reais, essa condição precisa constar no contrato do provedor e na configuração da instalação.',
  },
];

export const FOOTER_GROUPS = [
  {
    title: 'Produto',
    links: [
      { label: 'Visão geral', target: 'produto' },
      { label: 'Como funciona', target: 'como-funciona' },
      { label: 'Módulos', target: 'modulos' },
    ],
  },
  {
    title: 'Confiança',
    links: [
      { label: 'Segurança e acesso', target: 'seguranca' },
      { label: 'Qualidade da resposta', target: 'qualidade' },
      { label: 'Perguntas frequentes', target: 'duvidas' },
    ],
  },
];