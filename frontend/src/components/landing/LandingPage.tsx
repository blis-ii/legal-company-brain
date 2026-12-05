import { useEffect, useRef, useState } from 'react';
import { MotionConfig, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FileSearch,
  Gavel,
  Lock,
  Menu,
  Scale,
  ShieldCheck,
  UserCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { SpinalLogo } from '../brand/SpinalLogo';
import { HeroDiagram } from './HeroDiagram';
import { RevealText } from './RevealText';
import { ModulesCarousel } from './ModulesCarousel';

interface LandingPageProps {
  isAuthenticated: boolean;
  onEnter: () => void;
}

const ease = [0.22, 1, 0.36, 1] as const;

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.7, ease },
};

const NAV = [
  { id: 'como-funciona', label: 'Como funciona' },
  { id: 'modulos', label: 'Módulos' },
  { id: 'qualidade', label: 'Qualidade' },
  { id: 'perfis', label: 'Perfis' },
];

const FLOATING = [
  { label: 'R01 · Vigência normativa', className: 'left-[4%] top-[18%]', delay: 0 },
  { label: 'G01 · Portão estatístico', className: 'right-[5%] top-[14%]', delay: 1.2 },
  { label: '5 leituras por cláusula', className: 'left-[7%] top-[52%]', delay: 0.6 },
  { label: 'Trilha de auditoria', className: 'right-[3%] top-[48%]', delay: 1.8 },
];

const RULES: { code: string; name: string; result: string; tone: string }[] = [
  { code: 'R04', name: 'Isolamento de carteira', result: 'Restrito', tone: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]' },
  { code: 'G01', name: 'Portão estatístico', result: 'Conferir', tone: 'bg-[#EEF2FF] text-[#4338CA] border-[#A5B4FC]' },
  { code: 'R01', name: 'Vigência normativa', result: 'Alterar', tone: 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]' },
  { code: 'R02', name: 'Exceção válida', result: 'Exceção', tone: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]' },
  { code: 'R03', name: 'Conformidade', result: 'Vigente', tone: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]' },
];

const PROFILES: { icon: LucideIcon; role: string; scope: string; can: string[] }[] = [
  {
    icon: Gavel,
    role: 'Sócio gestor',
    scope: 'Toda a carteira do escritório',
    can: ['Aprova nova redação do playbook', 'Decide pedidos de exceção', 'Recalibra a leitura e conduz a auditoria cega'],
  },
  {
    icon: Scale,
    role: 'Advogada sênior',
    scope: 'Clientes autorizados',
    can: ['Revisa a matriz da sua carteira', 'Confere leituras da IA', 'Registra eventos na central de alertas'],
  },
  {
    icon: UserCheck,
    role: 'Associado',
    scope: 'Contratos atribuídos',
    can: ['Confere as leituras pendentes', 'Consulta o assistente dentro do escopo', 'Vê só os contratos que recebeu'],
  },
  {
    icon: Briefcase,
    role: 'Comercial',
    scope: 'Clientes da sua conta',
    can: ['Pede exceção comercial ao sócio', 'Acompanha a decisão', 'Não aciona a IA nem altera leituras'],
  },
];

const QUALITY_BARS = [
  { label: 'Concordância mínima entre as 5 leituras', value: 80, display: '80%' },
  { label: 'Leituras automáticas sorteadas para auditoria cega', value: 5, display: '~5% por semana' },
  { label: 'Concordância exigida depois de um erro na amostra', value: 100, display: '100%' },
];

function Eyebrow({ children, dark = false }: { children: string; dark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium ${
        dark ? 'bg-white/10 text-[#BFDBFE] border border-white/15' : 'bg-[#0A192F] text-white'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dark ? 'bg-[#60A5FA]' : 'bg-[#60A5FA]'}`} aria-hidden="true" />
      {children}
    </span>
  );
}

function PrimaryButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#1E3A8A] text-white text-sm font-semibold hover:bg-[#0A192F] active:bg-[#0F2942] transition-colors cursor-pointer"
    >
      {children}
      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </button>
  );
}

export function LandingPage({ isAuthenticated, onEnter }: LandingPageProps) {
  const reduce = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const modulesRef = useRef<HTMLElement>(null);
  const { scrollYProgress: modulesProgress } = useScroll({ target: modulesRef, offset: ['start end', 'end start'] });
  const shapeY1 = useTransform(modulesProgress, [0, 1], [80, -80]);
  const shapeY2 = useTransform(modulesProgress, [0, 1], [-60, 60]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.title = 'SPINAL — Conheça a plataforma';
    return () => {
      document.title = 'SPINAL — Governança Temporal, Prazos & Conformidade Jurídica';
    };
  }, []);

  const goTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  const enterLabel = isAuthenticated ? 'Abrir a plataforma' : 'Entrar na plataforma';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F4F7FB] text-[#0F172A] landing-grid">
        <header
          className={`sticky top-0 z-30 transition-colors ${
            scrolled || menuOpen ? 'bg-[#F4F7FB]/95 backdrop-blur border-b border-[#E2E8F0]' : 'bg-transparent border-b border-transparent'
          }`}
        >
          <div className="max-w-6xl mx-auto h-16 px-5 sm:px-6 flex items-center justify-between gap-4 sm:gap-6">
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })} aria-label="Voltar ao topo" className="cursor-pointer">
              <SpinalLogo />
            </button>
            <nav aria-label="Seções principais" className="hidden md:flex items-center gap-1">
              {NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTo(item.id)}
                  className="px-3.5 h-9 rounded-full text-sm font-medium text-[#334155] hover:text-[#0A192F] hover:bg-white transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onEnter}
                className="h-10 px-5 rounded-full bg-[#0A192F] text-white text-sm font-semibold hover:bg-[#1E3A8A] transition-colors cursor-pointer"
              >
                {isAuthenticated ? 'Abrir' : 'Entrar'}
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-controls="landing-menu"
                aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
                className="md:hidden inline-flex w-10 h-10 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#0A192F] hover:border-[#1E3A8A] transition-colors cursor-pointer"
              >
                {menuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
              </button>
            </div>
          </div>
          {menuOpen && (
            <nav id="landing-menu" aria-label="Seções" className="md:hidden absolute inset-x-0 top-full bg-[#F4F7FB] border-y border-[#E2E8F0] px-5 pb-4 pt-2 shadow-[0_16px_32px_-20px_rgba(10,25,47,0.35)]">
              {NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTo(item.id)}
                  className="flex w-full items-center justify-between h-12 border-b border-[#E2E8F0] last:border-b-0 text-base font-medium text-[#0A192F] cursor-pointer"
                >
                  {item.label}
                  <ArrowRight className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                </button>
              ))}
            </nav>
          )}
        </header>

        <main>
          {/* Hero */}
          <section className="relative overflow-hidden pt-14 sm:pt-20 pb-16">
            {FLOATING.map((chip) => (
              <motion.span
                key={chip.label}
                aria-hidden="true"
                className={`hidden xl:inline-flex absolute ${chip.className} items-center gap-2 rounded-2xl bg-white border border-[#E2E8F0] px-4 py-3 text-[13px] font-medium text-[#0A192F] shadow-[0_12px_32px_-18px_rgba(10,25,47,0.45)]`}
                initial={{ opacity: 0, y: 12 }}
                animate={reduce ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -10, 0] }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : {
                        opacity: { duration: 0.6, delay: 0.8 + chip.delay * 0.3 },
                        y: { duration: 6, delay: chip.delay, repeat: Infinity, ease: 'easeInOut' },
                      }
                }
              >
                <CheckCircle2 className="w-4 h-4 text-[#1E3A8A]" />
                {chip.label}
              </motion.span>
            ))}

            <div className="relative max-w-4xl mx-auto px-5 sm:px-6 text-center space-y-6 sm:space-y-7">
              <motion.div {...fadeUp} transition={{ duration: 0.6, ease }}>
                <Eyebrow>Governança temporal do conhecimento jurídico</Eyebrow>
              </motion.div>
              <motion.h1
                {...fadeUp}
                transition={{ duration: 0.8, delay: 0.08, ease }}
                className="font-editorial text-[2.15rem] leading-[1.08] min-[400px]:text-[2.6rem] sm:text-6xl lg:text-[4.5rem] font-semibold tracking-[-0.02em] text-[#0A192F] text-balance"
              >
                O maior ativo jurídico do seu escritório{' '}
                <span className="text-[#1E3A8A]/70">pode estar escondido dentro dele.</span>
              </motion.h1>
              <motion.p
                {...fadeUp}
                transition={{ duration: 0.8, delay: 0.16, ease }}
                className="max-w-2xl mx-auto text-base sm:text-lg leading-relaxed text-[#475569] text-pretty"
              >
                O Spinal conecta e monitora o conhecimento jurídico do escritório para que sua equipe saiba exatamente o
                que pode aplicar, quando e em quais condições.
              </motion.p>
              <motion.div
                {...fadeUp}
                transition={{ duration: 0.8, delay: 0.24, ease }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-xs sm:max-w-none mx-auto"
              >
                <PrimaryButton onClick={onEnter}>{enterLabel}</PrimaryButton>
                <button
                  type="button"
                  onClick={() => goTo('como-funciona')}
                  className="inline-flex items-center justify-center h-12 px-6 rounded-full border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0A192F] hover:border-[#1E3A8A] hover:text-[#1E3A8A] transition-colors cursor-pointer"
                >
                  Ver como funciona
                </button>
              </motion.div>
            </div>

            <div className="relative max-w-4xl mx-auto px-6 mt-16 hidden sm:block">
              <HeroDiagram />
            </div>
            <ol className="sm:hidden mt-12 mx-5 space-y-2 text-sm" aria-label="Como uma mudança na lei chega ao contrato">
              {[
                ['Lei 14.905/2024', 'altera a taxa de juros de mora'],
                ['Playbook #P01', 'posição de juros de mora do escritório'],
                ['MSA · Fornecimento', 'Alterar'],
                ['SaaS · Licenciamento', 'Exceção'],
                ['NDA · Confidencialidade', 'Vigente'],
              ].map(([title, desc]) => (
                <li key={title} className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#E2E8F0] px-4 py-3">
                  <span className="font-medium text-[#0A192F] min-w-0">{title}</span>
                  <span className="text-xs text-[#475569] text-right shrink-0 max-w-[50%]">{desc}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Manifesto */}
          <section className="bg-[#0A192F] text-white py-20 sm:py-32">
            <div className="max-w-5xl mx-auto px-6 space-y-10">
              <motion.div {...fadeUp}>
                <Eyebrow dark>Por que o Spinal existe</Eyebrow>
              </motion.div>
              <RevealText
                className="font-editorial text-[1.75rem] min-[400px]:text-3xl sm:text-5xl leading-[1.18] font-medium text-balance"
                text="A lei muda, o playbook é revisado, e o contrato assinado continua igual. O Spinal aponta, *cláusula por cláusula,* o que deixou de valer, o que foi concedido como exceção e *quem precisa decidir.*"
              />
            </div>
          </section>

          {/* Como funciona */}
          <section id="como-funciona" className="scroll-mt-20 py-20 sm:py-32">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-12 sm:space-y-14">
              <motion.div {...fadeUp} className="max-w-3xl mx-auto text-center space-y-5">
                <h2 className="font-editorial text-4xl sm:text-5xl font-semibold leading-[1.1] tracking-[-0.01em] text-[#0A192F] text-balance">
                  Da leitura à decisão, <span className="text-[#1E3A8A]/70">com regra e com prova</span>
                </h2>
                <p className="text-base sm:text-lg leading-relaxed text-[#475569] text-pretty">
                  A IA lê. O motor de regras decide o status. As pessoas certas conferem e aprovam. Nada acontece sem
                  deixar registro.
                </p>
              </motion.div>

              <div className="grid gap-6 max-w-xl mx-auto lg:max-w-none lg:grid-cols-3">
                <motion.article {...fadeUp} transition={{ duration: 0.7, ease }} className="min-w-0 rounded-3xl bg-white border border-[#E2E8F0] p-3 shadow-[0_12px_32px_-24px_rgba(10,25,47,0.4)]">
                  <div className="h-52 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 flex flex-col justify-center gap-4">
                    <div className="space-y-2">
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#64748B]">Cláusula 8.2 · Juros de mora</p>
                      <div className="flex gap-1.5" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((n) => (
                          <motion.span
                            key={n}
                            className={`h-8 flex-1 rounded-lg border ${n < 4 ? 'bg-[#ECFDF5] border-[#6EE7B7]' : 'bg-[#FFFBEB] border-[#FCD34D]'}`}
                            initial={{ opacity: 0, y: 8 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: 0.2 + n * 0.12, ease }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#475569]">4 de 5 leituras concordam</span>
                      <span className="shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 font-semibold bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]">80% · liberada</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#475569]">3 de 5 leituras concordam</span>
                      <span className="shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 font-semibold bg-[#EEF2FF] text-[#4338CA] border-[#A5B4FC]">vai para conferência</span>
                    </div>
                  </div>
                  <div className="px-3 pt-5 pb-4 space-y-2.5">
                    <span className="inline-flex rounded-md border border-[#BFDBFE] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1E3A8A]">Leitura</span>
                    <h3 className="text-lg font-semibold text-[#0A192F]">Cinco leituras por cláusula</h3>
                    <p className="text-sm leading-relaxed text-[#475569]">
                      A IA lê cada cláusula cinco vezes. Se a concordância fica abaixo do limite calibrado, a cláusula
                      vai para Leituras a confirmar e um advogado confirma o valor.
                    </p>
                  </div>
                </motion.article>

                <motion.article {...fadeUp} transition={{ duration: 0.7, delay: 0.1, ease }} className="min-w-0 rounded-3xl bg-white border border-[#E2E8F0] p-3 shadow-[0_12px_32px_-24px_rgba(10,25,47,0.4)]">
                  <ol className="h-52 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 flex flex-col justify-center gap-2" aria-label="Ordem das regras">
                    {RULES.map((rule, i) => (
                      <motion.li
                        key={rule.code}
                        className="flex items-center justify-between gap-2 text-xs"
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: 0.15 + i * 0.1, ease }}
                      >
                        <span className="flex min-w-0 items-center gap-2 text-[#334155]">
                          <span className="shrink-0 font-mono text-[11px] font-semibold text-[#1E3A8A] w-8">{rule.code}</span>
                          {rule.name}
                        </span>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${rule.tone}`}>{rule.result}</span>
                      </motion.li>
                    ))}
                  </ol>
                  <div className="px-3 pt-5 pb-4 space-y-2.5">
                    <span className="inline-flex rounded-md border border-[#BFDBFE] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1E3A8A]">Regras</span>
                    <h3 className="text-lg font-semibold text-[#0A192F]">Status calculado, não opinado</h3>
                    <p className="text-sm leading-relaxed text-[#475569]">
                      Nenhuma regra jurídica roda sobre leitura não confirmada. Depois do portão, o motor aplica
                      carteira, vigência da norma, exceções, integridade do documento e conformidade com o playbook.
                    </p>
                  </div>
                </motion.article>

                <motion.article {...fadeUp} transition={{ duration: 0.7, delay: 0.2, ease }} className="min-w-0 rounded-3xl bg-white border border-[#E2E8F0] p-3 shadow-[0_12px_32px_-24px_rgba(10,25,47,0.4)]">
                  <div className="h-52 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 flex flex-col justify-center gap-3 font-mono text-[11px] text-[#334155]">
                    {[
                      ['14:02', 'PORTAO_ESTATISTICO', 'leitura confirmada'],
                      ['14:05', 'DECISAO_SOCIO', 'exceção aprovada'],
                      ['14:09', 'AUDITORIA_AMOSTRAL', 'sem divergência'],
                      ['14:12', 'ACAO_BLOQUEADA', 'fora do escopo'],
                    ].map(([time, event, detail], i) => (
                      <motion.div
                        key={event}
                        className="flex items-baseline gap-3"
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: 0.2 + i * 0.15 }}
                      >
                        <span className="text-[#94A3B8]">{time}</span>
                        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                          <span className="font-semibold text-[#0A192F] break-all">{event}</span>
                          <span className="text-[#64748B] font-sans">{detail}</span>
                        </span>
                      </motion.div>
                    ))}
                  </div>
                  <div className="px-3 pt-5 pb-4 space-y-2.5">
                    <span className="inline-flex rounded-md border border-[#BFDBFE] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1E3A8A]">Auditoria</span>
                    <h3 className="text-lg font-semibold text-[#0A192F]">Cada ação fica na trilha</h3>
                    <p className="text-sm leading-relaxed text-[#475569]">
                      Confirmações, decisões do sócio, auditorias e até as ações bloqueadas por permissão ficam
                      registradas com autor e horário.
                    </p>
                  </div>
                </motion.article>
              </div>
            </div>
          </section>

          {/* Módulos */}
          <section id="modulos" ref={modulesRef} className="scroll-mt-20 relative overflow-hidden py-20 sm:py-28 bg-[#EEF2F7]">
            <motion.div
              aria-hidden="true"
              style={{ y: reduce ? 0 : shapeY1 }}
              className="hidden md:block absolute -right-24 top-6 w-[420px] h-[420px] bg-[#1E3A8A] rounded-[42%_58%_63%_37%/45%_40%_60%_55%] opacity-90"
            />
            <motion.div
              aria-hidden="true"
              style={{ y: reduce ? 0 : shapeY2 }}
              className="hidden md:block absolute -left-32 bottom-10 w-[380px] h-[380px] bg-[#BFDBFE] rounded-[58%_42%_38%_62%/52%_60%_40%_48%]"
            />
            <div className="relative space-y-10">
              <motion.div {...fadeUp} className="max-w-3xl mx-auto px-6 text-center space-y-4">
                <h2 className="font-editorial text-4xl sm:text-6xl font-semibold leading-[1.05] tracking-[-0.01em] text-[#0A192F] text-balance">
                  Sete telas, <span className="text-[#1E3A8A]">um só critério</span>
                </h2>
                <p className="text-base sm:text-lg leading-relaxed text-[#475569] text-pretty">
                  Revisar a carteira, decidir exceções e auditar a qualidade da leitura, sem trocar de ferramenta.
                </p>
              </motion.div>
              <ModulesCarousel />
            </div>
          </section>

          {/* Qualidade */}
          <section id="qualidade" className="scroll-mt-20 py-20 sm:py-32">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-12">
              <motion.div {...fadeUp} className="max-w-3xl mx-auto text-center space-y-5">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1E3A8A]">Portão estatístico</span>
                <h2 className="font-editorial text-4xl sm:text-5xl font-semibold leading-[1.1] tracking-[-0.01em] text-[#0A192F] text-balance">
                  Leitura automática só <span className="text-[#1E3A8A]/70">quando os números permitem</span>
                </h2>
                <p className="text-base sm:text-lg leading-relaxed text-[#475569] text-pretty">
                  A taxa de erro da leitura é medida com intervalo de Clopper-Pearson a 95%. Mudou o modelo, o prompt ou
                  o tipo de contrato, a calibração é refeita.
                </p>
              </motion.div>

              <motion.div
                {...fadeUp}
                className="rounded-[28px] bg-[#0A192F] text-white p-6 sm:p-12 grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-10 lg:gap-14 shadow-[0_32px_64px_-32px_rgba(10,25,47,0.7)]"
              >
                <div className="flex flex-col justify-between gap-8 lg:border-r lg:border-white/10 lg:pr-12">
                  <div>
                    <p className="font-editorial text-6xl min-[400px]:text-7xl sm:text-8xl font-semibold leading-none">1,5%</p>
                    <p className="mt-3 text-sm text-[#BFDBFE] max-w-[28ch]">
                      limite superior de erro com 95% de confiança, depois de 200 leituras conferidas sem nenhum erro
                    </p>
                  </div>
                  <p className="text-xs text-[#93C5FD]">Valores da calibração de demonstração</p>
                </div>
                <div className="space-y-7">
                  {QUALITY_BARS.map((bar, i) => (
                    <div key={bar.label} className="space-y-2.5">
                      <div className="flex items-baseline justify-between gap-4 text-sm">
                        <span className="min-w-0 text-[#CBD5E1]">{bar.label}</span>
                        <span className="font-semibold whitespace-nowrap">{bar.display}</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-[#60A5FA]"
                          initial={{ width: reduce ? `${bar.value}%` : 0 }}
                          whileInView={{ width: `${bar.value}%` }}
                          viewport={{ once: true, amount: 0.6 }}
                          transition={{ duration: 1.1, delay: 0.2 + i * 0.15, ease }}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="grid sm:grid-cols-2 gap-3 pt-2">
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                      <FileSearch className="w-4 h-4 text-[#93C5FD]" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold">Auditoria cega</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#BFDBFE]">
                        O revisor não vê o valor aceito pela IA até registrar a própria leitura.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                      <ShieldCheck className="w-4 h-4 text-[#93C5FD]" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold">Proteção automática</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#BFDBFE]">
                        Um erro na amostra eleva a concordância exigida para 100% até a próxima recalibração.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* Perfis */}
          <section id="perfis" className="scroll-mt-20 pb-20 sm:pb-32">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-12">
              <motion.div {...fadeUp} className="max-w-3xl mx-auto text-center space-y-5">
                <h2 className="font-editorial text-4xl sm:text-5xl font-semibold leading-[1.1] tracking-[-0.01em] text-[#0A192F] text-balance">
                  Cada perfil vê <span className="text-[#1E3A8A]/70">só a sua carteira</span>
                </h2>
                <p className="text-base sm:text-lg leading-relaxed text-[#475569] text-pretty">
                  Fora da carteira autorizada, cláusulas sensíveis aparecem como restritas, e nada fora do escopo de quem
                  pergunta entra no contexto da IA.
                </p>
              </motion.div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {PROFILES.map(({ icon: Icon, role, scope, can }, i) => (
                  <motion.article
                    key={role}
                    {...fadeUp}
                    transition={{ duration: 0.6, delay: i * 0.08, ease }}
                    className="rounded-3xl bg-white border border-[#E2E8F0] p-6 space-y-4"
                  >
                    <span className="inline-flex w-10 h-10 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                      <Icon className="w-5 h-5 text-[#1E3A8A]" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold text-[#0A192F]">{role}</h3>
                      <p className="text-xs text-[#64748B] mt-0.5 flex items-center gap-1">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        {scope}
                      </p>
                    </div>
                    <ul className="space-y-2 text-sm text-[#334155]">
                      {can.map((item) => (
                        <li key={item} className="flex gap-2">
                          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#047857]" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          {/* CTA */}
          <section className="pb-20 sm:pb-32 px-5 sm:px-6">
            <motion.div
              {...fadeUp}
              className="max-w-5xl mx-auto rounded-[32px] bg-white border border-[#E2E8F0] px-5 py-12 sm:px-16 sm:py-20 text-center space-y-8 shadow-[0_24px_56px_-36px_rgba(10,25,47,0.5)]"
            >
              <BookOpen className="w-6 h-6 mx-auto text-[#1E3A8A]" aria-hidden="true" />
              <h2 className="font-editorial text-4xl sm:text-5xl font-semibold leading-[1.1] text-[#0A192F] text-balance">
                Comece pela carteira que <span className="text-[#1E3A8A]/70">mais preocupa o escritório.</span>
              </h2>
              <p className="max-w-xl mx-auto text-base leading-relaxed text-[#475569]">
                Entre com o e-mail do escritório e abra as Pendências do dia.
              </p>
              <PrimaryButton onClick={onEnter}>{enterLabel}</PrimaryButton>
            </motion.div>
          </section>
        </main>

        <footer className="border-t border-[#E2E8F0]">
          <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#64748B]">
            <div className="flex items-center gap-3">
              <SpinalLogo size="sm" />
              <span>© 2026 Spinal</span>
            </div>
            <nav aria-label="Rodapé" className="flex flex-wrap items-center justify-center gap-x-5">
              {NAV.slice(0, 3).map((item) => (
                <button key={item.id} type="button" onClick={() => goTo(item.id)} className="h-11 hover:text-[#0A192F] transition-colors cursor-pointer">
                  {item.label}
                </button>
              ))}
              <button type="button" onClick={onEnter} className="h-11 font-semibold text-[#1E3A8A] hover:text-[#0A192F] transition-colors cursor-pointer">
                {isAuthenticated ? 'Abrir' : 'Entrar'}
              </button>
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
