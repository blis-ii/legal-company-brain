import { useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { FAQS } from './landing-data';
import { Reveal, SectionHeading } from './motion';

export function FAQSection() {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();
  const reduce = useReducedMotion();

  return (
    <section id="duvidas" className="scroll-mt-20">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[0.7fr_1.3fr] lg:gap-20 lg:px-12">
        <SectionHeading
          title={<>Antes de confiar, <em>é justo perguntar.</em></>}
          copy="O Spinal não pede fé na IA. A proposta é deixar cada limite explícito e cada resposta verificável."
        />

        <Reveal delay={0.1}>
          <div className="border-t border-[#0F0F0F]">
            {FAQS.map((item, index) => {
              const isOpen = open === index;
              const buttonId = `${baseId}-button-${index}`;
              const panelId = `${baseId}-panel-${index}`;
              return (
                <div key={item.question} className="border-b border-[#D9D9D9]">
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpen(isOpen ? null : index)}
                      className="flex w-full items-center justify-between gap-6 py-6 text-left text-lg leading-snug tracking-[-0.01em] transition-colors hover:text-[#4F4F4F] cursor-pointer sm:py-7 sm:text-xl"
                    >
                      {item.question}
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#8A8A8A]">
                        {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-3xl pb-7 pr-12 text-sm leading-7 text-[#6A6A6A] sm:text-base">{item.answer}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function FinalCTA({ isAuthenticated, onEnter }: { isAuthenticated: boolean; onEnter: () => void }) {
  return (
    <section className="bg-[#0F0F0F] text-[#F6F6F6]">
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <Reveal>
          <div className="grid items-end gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:gap-20">
            <h2 className="max-w-4xl text-[clamp(2.6rem,6.2vw,5.75rem)] leading-[0.98] tracking-[-0.05em]">
              Não é só encontrar a resposta. É saber se ela ainda vale.
            </h2>
            <div className="lg:pb-2">
              <p className="max-w-md text-base leading-relaxed text-[#A5A5A5]">
                Entre com o e-mail do escritório e comece pelas pendências do dia, com as fontes e o contexto que você pode acessar.
              </p>
              <button type="button" onClick={onEnter} className="landing-button-primary mt-8 !border-[#F6F6F6] !bg-[#F6F6F6] !text-[#0F0F0F] hover:!bg-transparent hover:!text-[#F6F6F6]">
                {isAuthenticated ? 'Abrir a plataforma' : 'Entrar na plataforma'}
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}