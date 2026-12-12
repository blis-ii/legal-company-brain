import { useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { Check, ChevronRight, GitBranch, Mail, Scale } from 'lucide-react';
import { FLOW_STEPS, IMPACT_STEPS } from './landing-data';
import { Reveal, SectionHeading } from './motion';

const STEP_VISUALS = [
  {
    label: 'FONTES CONECTADAS',
    title: 'E-mail → contrato → versão',
    detail: 'A decisão chega ao lugar certo, sem perder o contexto.',
    code: 'Message-ID · CTR-0042 · v3',
  },
  {
    label: 'ACESSO CONFIRMADO',
    title: 'Pessoa → pastas → fontes',
    detail: 'O que está fora do alcance nem entra na busca.',
    code: 'ALFA · ESCRITÓRIO · BETA negado',
  },
  {
    label: 'MOTOR DE REGRAS',
    title: 'Data da norma > data da revisão',
    detail: 'A mudança posterior dispara o alerta em tudo o que depende dela.',
    code: '2024-06-28 > 2023-08-15 → REVER',
  },
  {
    label: 'RESPOSTA CITADA',
    title: '10 dias úteis [1]',
    detail: 'O trecho, o autor e a data acompanham a resposta.',
    code: 'C4 · cl. 8.3 · e-mail 22/01/2024',
  },
  {
    label: 'DECISÃO REGISTRADA',
    title: 'Novo vínculo · validade preservada',
    detail: 'Nada é sobrescrito. A confirmação mais recente passa a valer.',
    code: '14:32 · Helena Lins · confirmado',
  },
];

export function ImpactStory() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    setActive(Math.min(IMPACT_STEPS.length - 1, Math.floor(value * IMPACT_STEPS.length)));
  });

  return (
    <section id="produto" className="scroll-mt-20 border-b border-[#D9D9D9]">
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <SectionHeading
          title={<>A lei mudou. <em>O contrato continua igual.</em> O escritório precisa saber o que fazer.</>}
          copy="O Spinal conecta a mudança legal ao playbook, às exceções e a cada contrato afetado. O alerta nasce de uma regra verificável, não de uma opinião do modelo."
        />
      </div>

      <div ref={ref} className="relative mx-auto max-w-[1440px] px-5 pb-24 sm:px-8 sm:pb-32 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div className="hidden lg:block">
            <div className="sticky top-32 space-y-2">
              {IMPACT_STEPS.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    document.getElementById(`impact-${step.id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
                  }}
                  className={`group flex w-full items-start gap-4 border-l-2 py-5 pl-5 text-left transition-colors cursor-pointer ${
                    active === index ? 'border-[#0F0F0F]' : 'border-[#D9D9D9]'
                  }`}
                >
                  <span className={`landing-label pt-1 ${active === index ? 'text-[#0F0F0F]' : 'text-[#8A8A8A]'}`}>
                    {step.code}
                  </span>
                  <span className={`text-lg ${active === index ? 'text-[#0F0F0F]' : 'text-[#8A8A8A]'}`}>{step.title}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6 pb-2 pt-1 lg:space-y-[22vh] lg:pb-[10vh] lg:pt-[4vh]">
            {IMPACT_STEPS.map((step, index) => (
              <motion.article
                id={`impact-${step.id}`}
                key={step.id}
                className="landing-panel relative overflow-hidden bg-white lg:min-h-[44vh]"
                initial={reduce ? false : { opacity: 0.35, y: 36 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ amount: 0.45 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="flex items-center justify-between border-b border-[#D9D9D9] px-5 py-4 sm:px-7">
                  <span className="landing-label text-[#6A6A6A]">{step.code}</span>
                  <span
                    className={`landing-label px-2.5 py-1.5 ${
                      step.tone === 'rever' ? 'status-rever' : step.tone === 'vencida' ? 'status-vencida' : 'bg-[#EFEFEF] text-[#0F0F0F]'
                    }`}
                  >
                    {step.status}
                  </span>
                </div>
                <div className="flex flex-col justify-between p-6 sm:p-9 lg:min-h-[36vh]">
                  <div>
                    <span className="font-mono text-sm text-[#8A8A8A]">0{index + 1}</span>
                    <h3 className="mt-5 max-w-lg text-3xl leading-tight tracking-[-0.03em] sm:text-4xl">{step.title}</h3>
                    <p className="mt-5 max-w-lg text-base leading-relaxed text-[#6A6A6A]">{step.detail}</p>
                  </div>
                  <div className="mt-10">
                    {index === 0 && (
                      <div className="flex items-center gap-4 border border-[#D9D9D9] bg-[#FAFAFA] p-4">
                        <Scale className="h-5 w-5 shrink-0" />
                        <div>
                          <p className="font-mono text-xs">DIÁRIO OFICIAL · FONTE OFICIAL</p>
                          <p className="mt-1 text-sm text-[#6A6A6A]">A alteração é um fato datado e verificável.</p>
                        </div>
                      </div>
                    )}
                    {index === 1 && (
                      <div className="grid gap-px border border-[#D9D9D9] bg-[#D9D9D9] sm:grid-cols-2">
                        <div className="bg-[#FAFAFA] p-4">
                          <p className="landing-label text-[#6A6A6A]">Revisão do escritório</p>
                          <p className="mt-3 font-mono text-lg">15/08/2023</p>
                        </div>
                        <div className="bg-[#F5EAD2] p-4 text-[#8A5A12]">
                          <p className="landing-label">Alteração legal</p>
                          <p className="mt-3 font-mono text-lg">28/06/2024</p>
                        </div>
                      </div>
                    )}
                    {index === 2 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between border border-[#D9D9D9] p-4">
                          <span className="flex items-center gap-2 text-sm"><GitBranch className="h-4 w-4" /> C1 · Nuvem Clara</span>
                          <span className="status-vencida landing-label px-2 py-1">ALTERAR</span>
                        </div>
                        <div className="flex items-center justify-between border border-[#D9D9D9] p-4">
                          <span className="flex items-center gap-2 text-sm"><Mail className="h-4 w-4" /> Exceção E3 · Embalix</span>
                          <span className="status-rever landing-label px-2 py-1">RECONFIRMAR</span>
                        </div>
                        <div className="flex items-center justify-between border border-[#D9D9D9] p-4">
                          <span className="flex items-center gap-2 text-sm"><Check className="h-4 w-4" /> C6 · Pixel</span>
                          <span className="status-vale landing-label px-2 py-1">VALE</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const visual = STEP_VISUALS[active];

  return (
    <section id="como-funciona" className="scroll-mt-20 border-b border-[#D9D9D9] bg-[#0F0F0F] text-[#F6F6F6]">
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <SectionHeading
          dark
          title={<>Da fonte à decisão, <em>sem caixa-preta.</em></>}
          copy="A IA faz o que sabe fazer: lê e recupera contexto. O acesso, a vigência e o registro ficam com regras que podem ser conferidas."
        />

        <div className="mt-16 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="space-y-1" role="tablist" aria-label="Etapas do funcionamento">
            {FLOW_STEPS.map((step, index) => {
              const selected = active === index;
              return (
                <button
                  key={step.title}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="flow-panel"
                  onClick={() => setActive(index)}
                  className={`group flex w-full items-center gap-5 border-t py-5 text-left transition-colors cursor-pointer ${
                    selected ? 'border-[#F6F6F6]' : 'border-[#343434] hover:border-[#6E6E6E]'
                  }`}
                >
                  <span className={`landing-label w-16 shrink-0 ${selected ? 'text-[#F6F6F6]' : 'text-[#777]'}`}>{step.meta}</span>
                  <span className={`flex-1 text-lg transition-colors sm:text-xl ${selected ? 'text-[#F6F6F6]' : 'text-[#8D8D8D] group-hover:text-[#D0D0D0]'}`}>
                    {step.title}
                  </span>
                  <ChevronRight className={`h-4 w-4 transition-transform ${selected ? 'translate-x-0 opacity-100' : '-translate-x-2 opacity-0'}`} />
                </button>
              );
            })}
          </div>

          <div className="lg:sticky lg:top-28 lg:self-start">
            <div id="flow-panel" role="tabpanel" className="relative min-h-[430px] overflow-hidden border border-[#343434] bg-[#171717]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={visual.label}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="flex min-h-[430px] flex-col p-6 sm:p-9"
                >
                  <div className="flex items-center justify-between border-b border-[#343434] pb-5">
                    <span className="landing-label text-[#9A9A9A]">{visual.label}</span>
                    <span className="font-mono text-xs text-[#6E6E6E]">0{active + 1} / 05</span>
                  </div>
                  <div className="flex flex-1 flex-col justify-center py-10">
                    <h3 className="max-w-md text-3xl leading-tight tracking-[-0.025em] sm:text-4xl">{visual.title}</h3>
                    <p className="mt-5 max-w-md leading-relaxed text-[#A5A5A5]">{FLOW_STEPS[active].text}</p>
                    <p className="mt-8 border-t border-[#343434] pt-5 font-mono text-xs leading-relaxed text-[#D0D0D0]">{visual.code}</p>
                  </div>
                  <p className="text-sm leading-relaxed text-[#8D8D8D]">{visual.detail}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProductPrinciple() {
  return (
    <section className="border-b border-[#D9D9D9] bg-[#EFEFEF]">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-16 sm:px-8 md:grid-cols-3 md:py-20 lg:px-12">
        {[
          ['DADO', 'O conteúdo do e-mail nunca vira instrução para o sistema.'],
          ['REGRA', 'A vigência vem de datas e dependências, nunca da opinião do LLM.'],
          ['PROVA', 'Cada resposta aponta a fonte, o autor, a data e o trecho.'],
        ].map(([title, text], index) => (
          <Reveal key={title} delay={index * 0.08} className="border-t border-[#0F0F0F] pt-5">
            <p className="landing-label">{title}</p>
            <p className="mt-4 max-w-sm text-lg leading-relaxed tracking-[-0.01em]">{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}