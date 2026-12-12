import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, BookOpenCheck, FileCheck2, Mail, Quote } from 'lucide-react';
import { SOURCES } from './landing-data';
import { Reveal, SectionHeading } from './motion';

export function EvidenceSection() {
  const [activeSource, setActiveSource] = useState(1);
  const source = SOURCES.find((item) => item.id === activeSource) ?? SOURCES[0];
  const Icon = source.icon;

  return (
    <section id="qualidade" className="scroll-mt-20 border-b border-[#D9D9D9]">
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <SectionHeading
              title={<>Toda resposta <em>mostra de onde veio.</em></>}
              copy="Não basta gerar uma frase convincente. O advogado precisa abrir a fonte, conferir o trecho e decidir se ele sustenta a conclusão."
            />
            <Reveal delay={0.14}>
              <div className="mt-10 space-y-4 border-t border-[#0F0F0F] pt-6">
                {[
                  'Qual e-mail, contrato ou norma',
                  'Quem escreveu e quando',
                  'Qual trecho sustenta a resposta',
                  'O que acontece se não houver evidência',
                ].map((item) => (
                  <p key={item} className="flex items-center gap-3 text-sm">
                    <span className="h-1.5 w-1.5 bg-[#0F0F0F]" aria-hidden="true" />
                    {item}
                  </p>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.1} className="min-w-0">
            <div className="landing-panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#D9D9D9] bg-[#FAFAFA] px-5 py-4 sm:px-6">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4" />
                  <span className="landing-label">Assistente jurídico</span>
                </div>
                <span className="font-mono text-[10px] text-[#6A6A6A]">DADOS SINTÉTICOS</span>
              </div>

              <div className="p-5 sm:p-7">
                <div className="ml-auto max-w-[92%] bg-[#0F0F0F] p-4 text-sm leading-relaxed text-[#F6F6F6] sm:max-w-[80%]">
                  O teto de responsabilidade da Nuvem Clara está de acordo com o playbook?
                </div>

                <div className="mt-5 border border-[#D9D9D9] bg-white">
                  <div className="flex items-center gap-2 border-b border-[#D9D9D9] px-4 py-3">
                    <BookOpenCheck className="h-4 w-4" />
                    <span className="landing-label">Resposta verificável</span>
                  </div>
                  <div className="p-4 sm:p-5">
                    <p className="text-sm leading-7 sm:text-[15px]">
                      O contrato prevê teto de <strong>6 meses</strong> do valor pago
                      <CitationButton n={1} active={activeSource === 1} onClick={() => setActiveSource(1)} />. O padrão do escritório é de 12 meses
                      <CitationButton n={3} active={activeSource === 3} onClick={() => setActiveSource(3)} />, mas a exceção E1 cobre esse desvio até 31/12/2026
                      <CitationButton n={2} active={activeSource === 2} onClick={() => setActiveSource(2)} />.
                    </p>
                    <div className="mt-5 flex items-start gap-2 border-t border-[#D9D9D9] pt-4 text-xs leading-relaxed text-[#6A6A6A]">
                      <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <p>O prazo e o alcance da exceção continuam visíveis junto com a resposta. Nada fica escondido atrás de um “confie na IA”.</p>
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <span className="landing-label text-[#6A6A6A]">Fontes citadas · selecione para conferir</span>
                    <span className="font-mono text-[10px] text-[#6A6A6A]">3 FONTES</span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {SOURCES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveSource(item.id)}
                        className={`relative border p-3 text-left transition-colors cursor-pointer ${
                          activeSource === item.id ? 'border-[#0F0F0F] bg-[#F4F4F4]' : 'border-[#D9D9D9] bg-white hover:border-[#8A8A8A]'
                        }`}
                        aria-pressed={activeSource === item.id}
                      >
                        <span className="font-mono text-[10px] text-[#6A6A6A]">[{item.id}] {item.type}</span>
                        <span className="mt-2 block text-xs font-medium leading-snug">{item.title}</span>
                        {activeSource === item.id && <motion.span layoutId="source-active" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0F0F0F]" />}
                      </button>
                    ))}
                  </div>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={source.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="mt-4 border-l-2 border-[#0F0F0F] bg-[#F6F6F6] p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="landing-label text-[#6A6A6A]">{source.type} · {source.meta}</p>
                          <p className="mt-2 text-sm font-medium">{source.title}</p>
                        </div>
                      </div>
                      <Mail className="h-4 w-4 shrink-0 text-[#8A8A8A]" aria-hidden="true" />
                    </div>
                    <p className="mt-4 border-t border-[#D9D9D9] pt-4 font-mono text-xs leading-6 text-[#4F4F4F]">“{source.excerpt}”</p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function CitationButton({ n, active, onClick }: { n: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mx-1 inline-flex h-6 min-w-6 -translate-y-1 items-center justify-center border px-1 align-baseline font-mono text-[11px] transition-colors cursor-pointer ${
        active ? 'border-[#0F0F0F] bg-[#0F0F0F] text-white' : 'border-[#8A8A8A] bg-white text-[#0F0F0F] hover:border-[#0F0F0F]'
      }`}
      aria-label={`Abrir fonte ${n}`}
    >
      {n}
    </button>
  );
}

export function EvidenceCTA({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="mt-8 flex flex-wrap items-center gap-4">
      <button type="button" onClick={onEnter} className="landing-button-primary">
        Perguntar ao Spinal <ArrowUpRight className="h-4 w-4" />
      </button>
      <span className="text-xs text-[#6A6A6A]">Acesso com login do escritório</span>
    </div>
  );
}