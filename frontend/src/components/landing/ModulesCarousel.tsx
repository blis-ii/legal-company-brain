import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid,
  Mail,
  Shield,
  SlidersHorizontal,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

type Category = 'Revisar' | 'Decidir' | 'Auditar';

interface ModuleCard {
  title: string;
  icon: LucideIcon;
  category: Category;
  text: string;
  visual: { label: string; tone: string }[];
  surface: string;
}

const MODULES: ModuleCard[] = [
  {
    title: 'Pendências do dia',
    icon: Compass,
    category: 'Revisar',
    text: 'O ponto de partida do dia. Busque por cliente, contrato, tema ou tipo de pendência e veja o que conferir primeiro.',
    visual: [
      { label: '5 pendências hoje', tone: 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]' },
      { label: 'Cliente Alpha', tone: 'bg-white text-[#1E3A8A] border-[#BFDBFE]' },
    ],
    surface: 'bg-[#DBEAFE]',
  },
  {
    title: 'Leituras a confirmar',
    icon: SlidersHorizontal,
    category: 'Revisar',
    text: 'Cláusulas em que a leitura da IA não atingiu a concordância calibrada. Um advogado confirma ou corrige o valor.',
    visual: [
      { label: '3/5 leituras concordam', tone: 'bg-[#EEF2FF] text-[#4338CA] border-[#A5B4FC]' },
      { label: 'Confirmar', tone: 'bg-[#0A192F] text-white border-[#0A192F]' },
    ],
    surface: 'bg-[#E0E7FF]',
  },
  {
    title: 'Situação dos contratos',
    icon: Grid,
    category: 'Revisar',
    text: 'O status de cada cláusula de cada contrato: vigente, exceção, alterar, restrito ou aguardando conferência.',
    visual: [
      { label: 'Vigente', tone: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]' },
      { label: 'Exceção', tone: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]' },
      { label: 'Alterar', tone: 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]' },
    ],
    surface: 'bg-[#D1FAE5]',
  },
  {
    title: 'Assistente jurídico',
    icon: Sparkles,
    category: 'Revisar',
    text: 'Diagnóstico cronológico de um contrato, com o trecho e a página de origem. Respeita o portão estatístico e o escopo de quem pergunta.',
    visual: [
      { label: 'Cláusula 8.2 · trecho original', tone: 'bg-white text-[#1E3A8A] border-[#BFDBFE]' },
      { label: 'Abrir trecho', tone: 'bg-[#0A192F] text-white border-[#0A192F]' },
    ],
    surface: 'bg-[#E0F2FE]',
  },
  {
    title: 'Teses e legislação',
    icon: BookOpen,
    category: 'Decidir',
    text: 'As posições padrão do escritório ligadas às normas que as sustentam. Nova redação só entra com aprovação do sócio.',
    visual: [
      { label: '#P01 Juros de mora', tone: 'bg-white text-[#0F172A] border-[#CBD5E1]' },
      { label: 'Art. 406 CC', tone: 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]' },
    ],
    surface: 'bg-[#F1F5F9]',
  },
  {
    title: 'Exceções aprovadas',
    icon: Mail,
    category: 'Decidir',
    text: 'Exceções concedidas por e-mail, WhatsApp ou decisão do sócio, com validade, cliente e escopo. Vencida, a exceção deixa de valer.',
    visual: [
      { label: 'Com validade', tone: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]' },
      { label: 'Decisão do sócio', tone: 'bg-white text-[#0F172A] border-[#CBD5E1]' },
    ],
    surface: 'bg-[#FEF3C7]',
  },
  {
    title: 'Auditoria e qualidade',
    icon: Shield,
    category: 'Auditar',
    text: 'Calibração ativa, gatilhos de recalibração, auditoria amostral cega, decisões do sócio e a trilha completa de cada ação.',
    visual: [
      { label: 'Erro ≤ 1,5% (IC 95%)', tone: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]' },
      { label: 'Amostra cega', tone: 'bg-white text-[#0F172A] border-[#CBD5E1]' },
    ],
    surface: 'bg-[#E2E8F0]',
  },
];

const FILTERS: ('Todos' | Category)[] = ['Todos', 'Revisar', 'Decidir', 'Auditar'];
const TILTS = [-2.5, 1.5, -1, 2, -1.5, 1, -2];

export function ModulesCarousel() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Todos');
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const visible = MODULES.filter((m) => filter === 'Todos' || m.category === filter);

  useEffect(() => {
    if (trackRef.current) trackRef.current.scrollLeft = 0;
  }, [filter]);

  const scrollBy = (dir: 1 | -1) => {
    trackRef.current?.scrollBy({ left: dir * 340, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <div className="space-y-8">
      <div
        ref={trackRef}
        className="flex gap-6 overflow-x-auto snap-x snap-mandatory px-5 sm:px-10 lg:px-[max(2.5rem,calc((100vw_-_72rem)/2))] scroll-px-5 sm:scroll-px-10 lg:scroll-px-[max(2.5rem,calc((100vw_-_72rem)/2))] pt-6 pb-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Módulos do Spinal"
        role="region"
        tabIndex={0}
      >
        {visible.map((m, i) => {
          const Icon = m.icon;
          return (
            <motion.article
              key={m.title}
              initial={reduce ? false : { opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, delay: (i % 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}
              style={{ rotate: reduce ? 0 : TILTS[i % TILTS.length] }}
              whileHover={reduce ? undefined : { rotate: 0, y: -6 }}
              className="snap-start shrink-0 w-[min(290px,calc(100vw-56px))] sm:w-[320px] rounded-[28px] bg-white border border-[#E2E8F0] p-3 shadow-[0_18px_40px_-24px_rgba(10,25,47,0.45)]"
            >
              <div className={`h-44 rounded-[20px] ${m.surface} p-5 flex flex-col justify-between`}>
                <span className="inline-flex w-10 h-10 items-center justify-center rounded-xl bg-white/80 border border-white">
                  <Icon className="w-5 h-5 text-[#1E3A8A]" aria-hidden="true" />
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {m.visual.map((v) => (
                    <span key={v.label} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${v.tone}`}>
                      {v.label}
                    </span>
                  ))}
                </div>
              </div>
              <div className="px-3 pt-5 pb-4 space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#64748B]">{m.category}</span>
                <h3 className="font-editorial text-xl font-semibold text-[#0A192F]">{m.title}</h3>
                <p className="text-sm leading-relaxed text-[#475569]">{m.text}</p>
              </div>
            </motion.article>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 px-6">
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label="Módulo anterior"
          className="w-11 h-11 rounded-full border border-[#CBD5E1] bg-white flex items-center justify-center text-[#0A192F] hover:border-[#1E3A8A] hover:text-[#1E3A8A] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div role="tablist" aria-label="Filtrar módulos" className="flex flex-wrap justify-center gap-2">
          {FILTERS.map((f, i) => {
            const active = filter === f;
            return (
              <motion.button
                key={f}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f)}
                style={{ rotate: reduce || active ? 0 : [-6, 4, -3, 5][i] }}
                whileHover={reduce ? undefined : { rotate: 0, scale: 1.04 }}
                className={`px-5 h-10 rounded-full text-sm font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0A192F] text-white border-[#0A192F]'
                    : 'bg-[#E2E8F0] text-[#1E293B] border-transparent hover:bg-[#DBEAFE]'
                }`}
              >
                {f}
              </motion.button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label="Próximo módulo"
          className="w-11 h-11 rounded-full border border-[#CBD5E1] bg-white flex items-center justify-center text-[#0A192F] hover:border-[#1E3A8A] hover:text-[#1E3A8A] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
