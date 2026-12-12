import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronRight,
  Clock3,
  FileSearch,
  LockKeyhole,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MODULES, type ModuleItem } from './landing-data';
import { Reveal, SectionHeading } from './motion';

const FILTERS = ['Todos', 'Revisar', 'Decidir', 'Auditar'] as const;
type Filter = (typeof FILTERS)[number];

function ModulePreview({ module }: { module: ModuleItem }) {
  if (module.id === 'pendencias') {
    return (
      <div className="space-y-3">
        <div className="flex h-11 items-center gap-3 border border-[#D9D9D9] bg-white px-4">
          <Search className="h-4 w-4 text-[#6A6A6A]" />
          <span className="text-sm text-[#6A6A6A]">Buscar cliente, contrato ou cláusula</span>
          <span className="ml-auto font-mono text-[10px] text-[#8A8A8A]">⌘ K</span>
        </div>
        {[
          ['ALFA', 'MSA · Juros de mora', 'Lei alterada após a revisão', 'VENCIDA', 'status-vencida'],
          ['ALFA', 'C4 · DataGuard · Incidente', 'Exceção E5 expirada', 'REVER', 'status-rever'],
          ['GAMA', 'C6 · Pixel · Foro', 'Dentro do playbook', 'VALE', 'status-vale'],
        ].map(([client, contract, reason, status, tone]) => (
          <div key={contract} className="grid gap-3 border border-[#D9D9D9] bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="font-mono text-[10px] text-[#6A6A6A]">{client}</p>
              <p className="mt-1 text-sm font-medium">{contract}</p>
              <p className="mt-1 text-xs text-[#6A6A6A]">{reason}</p>
            </div>
            <span className={`landing-label w-fit px-2 py-1 ${tone}`}>{status}</span>
          </div>
        ))}
      </div>
    );
  }

  if (module.id === 'leituras') {
    return (
      <div className="border border-[#D9D9D9] bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="landing-label text-[#6A6A6A]">C4 · CLÁUSULA 8.3</p>
            <p className="mt-2 text-lg">Comunicação de incidente</p>
          </div>
          <span className="status-rever landing-label px-2 py-1">CONFERIR</span>
        </div>
        <div className="mt-7 grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((item) => (
            <motion.div
              key={item}
              className={`h-16 border ${item < 5 ? 'border-[#8A5A12] bg-[#F5EAD2]' : 'border-[#D9D9D9] bg-[#F4F4F4]'}`}
              initial={{ scaleY: 0.25, opacity: 0.4 }}
              animate={{ scaleY: 1, opacity: 1 }}
              transition={{ delay: item * 0.07, duration: 0.35 }}
            />
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 text-sm">
          <span className="text-[#6A6A6A]">4 de 5 leituras concordam</span>
          <span className="font-mono text-[#8A5A12]">80% · revisar</span>
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-[#D9D9D9] pt-5">
          <span className="text-sm">Valor extraído: <strong>10 dias úteis</strong></span>
          <span className="landing-button-primary !min-h-9 !px-4">Confirmar</span>
        </div>
      </div>
    );
  }

  if (module.id === 'contratos') {
    return (
      <div className="overflow-x-auto border border-[#D9D9D9] bg-white">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#D9D9D9] bg-[#FAFAFA]">
              <th className="landing-label p-4 font-medium text-[#6A6A6A]">Contrato</th>
              {['Responsabilidade', 'Juros', 'Incidente', 'Foro'].map((head) => (
                <th key={head} className="landing-label p-4 font-medium text-[#6A6A6A]">{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ['C1 · Nuvem Clara', ['REVER', 'VENCIDA', 'VALE', 'VALE']],
              ['C3 · Frio Sul', ['VALE', 'VENCIDA', 'REVER', 'EXCEÇÃO']],
              ['C6 · Pixel', ['VALE', 'REVER', 'VALE', 'VALE']],
            ].map(([contract, statuses]) => (
              <tr key={contract as string} className="border-b border-[#D9D9D9] last:border-0">
                <td className="p-4 font-medium">{contract}</td>
                {(statuses as string[]).map((status, index) => (
                  <td key={`${contract}-${index}`} className="p-3">
                    <span className={`landing-label block px-2 py-2 text-center ${status === 'VALE' ? 'status-vale' : status === 'VENCIDA' ? 'status-vencida' : 'status-rever'}`}>
                      {status}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (module.id === 'assistente') {
    return (
      <div className="space-y-4 border border-[#D9D9D9] bg-white p-5 sm:p-6">
        <div className="ml-auto max-w-[85%] bg-[#0F0F0F] p-4 text-sm leading-relaxed text-[#F6F6F6]">
          Qual o prazo de comunicação de incidente no contrato da DataGuard?
        </div>
        <div className="max-w-[92%] border border-[#D9D9D9] bg-[#FAFAFA] p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            <span className="landing-label">Resposta com fonte</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed">
            O prazo é de <strong>10 dias úteis</strong>, previsto na cláusula 8.3 do contrato C4 <sup className="font-mono">[1]</sup>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="landing-label border border-[#8A8A8A] px-2 py-1">C4 · CL. 8.3</span>
            <span className="landing-label border border-[#8A8A8A] px-2 py-1">E-MAIL · 22/01/24</span>
          </div>
        </div>
      </div>
    );
  }

  if (module.id === 'playbook') {
    return (
      <div className="space-y-3">
        {[
          ['NORMA', 'Lei 14.905/2024 · arts. 389 e 406 CC', '28/06/2024', 'neutral'],
          ['POSIÇÃO', 'P2 · Juros e correção na mora', 'Revisão 15/08/2023', 'rever'],
          ['MODELO', 'M2 · Cláusula de juros e correção', 'Depende de P2', 'neutral'],
        ].map(([type, title, date, tone], index) => (
          <div key={title} className="relative flex gap-4">
            {index < 2 && <span className="absolute left-[15px] top-9 h-[calc(100%+4px)] w-px bg-[#8A8A8A]" aria-hidden="true" />}
            <span className={`relative z-10 mt-4 h-[9px] w-[9px] shrink-0 ${tone === 'rever' ? 'bg-[#8A5A12]' : 'bg-[#0F0F0F]'}`} />
            <div className="flex-1 border border-[#D9D9D9] bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="landing-label text-[#6A6A6A]">{type}</span>
                <span className="font-mono text-[10px] text-[#6A6A6A]">{date}</span>
              </div>
              <p className="mt-2 text-sm font-medium">{title}</p>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (module.id === 'excecoes') {
    return (
      <div className="space-y-3">
        {[
          ['E1', 'Nuvem Clara · Teto de 6 meses', 'Helena Lins · até 31/12/2026', 'VALE', 'status-vale'],
          ['E3', 'Embalix · Juros de 2%', 'Paulo Moraes · antes da Lei 14.905', 'REVER', 'status-rever'],
          ['E5', 'DataGuard · Incidente', 'Expirou em 30/06/2025', 'VENCIDA', 'status-vencida'],
        ].map(([id, title, meta, status, tone]) => (
          <div key={id} className="border border-[#D9D9D9] bg-white p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-3">
                <span className="font-mono text-xs text-[#6A6A6A]">{id}</span>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#6A6A6A]"><Clock3 className="h-3.5 w-3.5" />{meta}</p>
                </div>
              </div>
              <span className={`landing-label shrink-0 px-2 py-1 ${tone}`}>{status}</span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="border border-[#D9D9D9] bg-[#0F0F0F] p-5 font-mono text-xs text-[#D0D0D0] sm:p-6">
      <div className="flex items-center justify-between border-b border-[#343434] pb-4">
        <span>TRILHA DE AUDITORIA</span>
        <span className="text-[#8A8A8A]">HOJE</span>
      </div>
      <div className="mt-5 space-y-5">
        {[
          ['14:02:11', 'LEITURA_CONFIRMADA', 'C4 · cl. 8.3 · Helena Lins'],
          ['14:05:43', 'REGRA_EXECUTADA', 'P2 → C1, C2, C3, C4, C5, C6'],
          ['14:09:02', 'DECISAO_SOCIO', 'E1 · escopo e validade'],
          ['14:12:18', 'ACESSO_NEGADO', 'Rafa · pasta BETA'],
        ].map(([time, event, detail], index) => (
          <motion.div
            key={event}
            className="grid gap-1 sm:grid-cols-[64px_1fr]"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.08 }}
          >
            <span className="text-[#6E6E6E]">{time}</span>
            <div>
              <p>{event}</p>
              <p className="mt-1 text-[#8A8A8A]">{detail}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export function ModulesSection({ onEnter }: { onEnter: () => void }) {
  const [filter, setFilter] = useState<Filter>('Todos');
  const [selectedId, setSelectedId] = useState(MODULES[0].id);
  const reduce = useReducedMotion();
  const visible = MODULES.filter((module) => filter === 'Todos' || module.category === filter);
  const selected = MODULES.find((module) => module.id === selectedId) ?? MODULES[0];
  const SelectedIcon = selected.icon;

  const changeFilter = (next: Filter) => {
    setFilter(next);
    const first = MODULES.find((module) => next === 'Todos' || module.category === next);
    if (first) setSelectedId(first.id);
  };

  return (
    <section id="modulos" className="scroll-mt-20 border-b border-[#D9D9D9] bg-[#EFEFEF]">
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading
            title={<>Sete módulos. <em>Uma única trilha.</em></>}
            copy="Do primeiro alerta à decisão final, o contexto acompanha o trabalho. Não é preciso reconstruir a história em outra ferramenta."
          />
          <Reveal delay={0.12}>
            <button type="button" onClick={onEnter} className="landing-button-secondary shrink-0">
              Explorar a plataforma <ArrowRight className="h-4 w-4" />
            </button>
          </Reveal>
        </div>

        <Reveal className="mt-12" delay={0.1}>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar módulos por tarefa">
            {FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={filter === item}
                onClick={() => changeFilter(item)}
                className={`relative h-10 px-4 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                  filter === item ? 'text-[#F6F6F6]' : 'text-[#4F4F4F] hover:text-[#0F0F0F]'
                }`}
              >
                {filter === item && (
                  <motion.span layoutId="module-filter" className="absolute inset-0 -z-10 bg-[#0F0F0F]" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />
                )}
                {item}
              </button>
            ))}
          </div>
        </Reveal>

        <div className="mt-8 grid gap-6 lg:grid-cols-[0.72fr_1.28fr] lg:gap-10">
          <Reveal className="min-w-0" delay={0.12}>
            <div className="flex gap-2 overflow-x-auto pb-3 lg:flex-col lg:overflow-visible lg:pb-0" role="tablist" aria-label="Módulos do Spinal">
              <AnimatePresence initial={false} mode="popLayout">
                {visible.map((module) => {
                  const Icon = module.icon;
                  const active = selected.id === module.id;
                  return (
                    <motion.button
                      layout={!reduce}
                      key={module.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedId(module.id)}
                      className={`group relative flex min-w-[240px] items-center gap-3 border p-4 text-left transition-colors lg:min-w-0 cursor-pointer ${
                        active ? 'border-[#0F0F0F] bg-white' : 'border-[#D0D0D0] bg-transparent hover:border-[#8A8A8A]'
                      }`}
                      initial={reduce ? false : { opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{ duration: 0.22 }}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center border ${active ? 'border-[#0F0F0F] bg-[#0F0F0F] text-[#F6F6F6]' : 'border-[#B5B5B5]'}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{module.title}</span>
                        <span className="mt-1 hidden text-xs text-[#6A6A6A] sm:block">{module.short}</span>
                      </span>
                      <ChevronRight className={`hidden h-4 w-4 shrink-0 transition-transform lg:block ${active ? 'translate-x-0' : '-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'}`} />
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          </Reveal>

          <Reveal className="min-w-0" delay={0.16}>
            <div className="landing-panel h-full min-h-[560px] bg-[#FAFAFA] p-4 sm:p-6 lg:p-8">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selected.id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="mb-7 flex items-start gap-4 border-b border-[#D9D9D9] pb-6">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#0F0F0F] text-[#F6F6F6]">
                      <SelectedIcon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="landing-label text-[#6A6A6A]">{selected.category}</p>
                      <h3 className="mt-1.5 text-2xl tracking-[-0.02em]">{selected.title}</h3>
                    </div>
                  </div>
                  <p className="mb-7 max-w-2xl text-sm leading-relaxed text-[#6A6A6A]">{selected.description}</p>
                  <ModulePreview module={selected} />
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function ModuleMiniNav({ onNavigate }: { onNavigate: (id: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {[
        [FileSearch, 'Busca com fontes'],
        [LockKeyhole, 'Acesso por pasta'],
        [BookOpenCheck, 'Vigência por regra'],
        [ShieldCheck, 'Decisão auditável'],
        [Check, 'Revisão humana'],
      ].map(([Icon, label]) => {
        const ItemIcon = Icon as typeof FileSearch;
        return (
          <button key={label as string} type="button" onClick={() => onNavigate('seguranca')} className="flex items-center gap-2 text-xs text-[#6A6A6A] hover:text-[#0F0F0F] cursor-pointer">
            <ItemIcon className="h-3.5 w-3.5" /> {label as string}
          </button>
        );
      })}
    </div>
  );
}