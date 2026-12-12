import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, Check, FileSearch, Mail, Scale } from 'lucide-react';
import { EASE } from './motion';

export function HeroScene() {
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto w-full max-w-[650px]" aria-label="Demonstração: mudança legal conectada a um contrato">
      <motion.div
        className="landing-panel relative overflow-hidden bg-[#FAFAFA]"
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.85, delay: 0.2, ease: EASE }}
      >
        <div className="flex h-12 items-center justify-between border-b border-[#D9D9D9] px-4 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 bg-[#0F0F0F]" />
            <span className="landing-label">Trilha de vigência</span>
          </div>          <span className="font-mono text-[10px] text-[#6A6A6A]">AO VIVO · 14:32</span>
        </div>

        <div className="relative p-4 sm:p-7">
          <div className="absolute bottom-10 left-[29px] top-10 w-px bg-[#D9D9D9] sm:left-[39px]" aria-hidden="true" />
          {!reduce && (
            <motion.div
              className="absolute left-[28px] top-10 h-16 w-[3px] bg-[#0F0F0F] sm:left-[38px]"
              animate={{ y: [0, 300, 0], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', times: [0, 0.12, 0.85, 1] }}
              aria-hidden="true"
            />
          )}

          <div className="relative space-y-3">
            <motion.div
              className="relative flex items-start gap-4"
              initial={reduce ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.55, duration: 0.55, ease: EASE }}
            >
              <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center border border-[#0F0F0F] bg-[#0F0F0F] text-[#F6F6F6] sm:h-10 sm:w-10">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 border border-[#D9D9D9] bg-white p-3.5 sm:p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="landing-label text-[#6A6A6A]">Fonte oficial</p>
                    <p className="mt-1.5 text-sm font-medium">Lei 14.905/2024</p>
                  </div>
                  <span className="landing-label shrink-0 border border-[#D9D9D9] px-2 py-1">28/06/24</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#6A6A6A]">Altera os arts. 389 e 406 do Código Civil.</p>
              </div>
            </motion.div>

            <motion.div
              className="relative flex items-start gap-4"
              initial={reduce ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.75, duration: 0.55, ease: EASE }}
            >
              <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center border border-[#8A5A12] bg-[#F5EAD2] text-[#8A5A12] sm:h-10 sm:w-10">
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 border border-[#D9D9D9] bg-white p-3.5 sm:p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="landing-label text-[#6A6A6A]">Playbook · P2</p>
                    <p className="mt-1.5 text-sm font-medium">Juros e correção na mora</p>
                  </div>
                  <span className="status-rever landing-label shrink-0 px-2 py-1">REVER</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#6A6A6A]">Revisada em 15/08/2023, antes da lei.</p>
              </div>
            </motion.div>

            <motion.div
              className="relative flex items-start gap-4"
              initial={reduce ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.95, duration: 0.55, ease: EASE }}
            >
              <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center border border-[#9C2F25] bg-[#F6E1DD] text-[#9C2F25] sm:h-10 sm:w-10">
                <FileSearch className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 border border-[#D9D9D9] bg-white p-3.5 sm:p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="landing-label text-[#6A6A6A]">C1 · Cláusula 5.1</p>
                    <p className="mt-1.5 text-sm font-medium">Nuvem Clara · Juros de mora</p>
                  </div>
                  <span className="status-vencida landing-label shrink-0 px-2 py-1">VENCIDA</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#6A6A6A]">O status vem da regra. A decisão continua humana.</p>
              </div>
            </motion.div>
          </div>
        </div>

        <div className="grid grid-cols-2 border-t border-[#D9D9D9]">
          <div className="flex items-center gap-2 border-r border-[#D9D9D9] px-4 py-3 sm:px-5">
            <Mail className="h-3.5 w-3.5 text-[#6A6A6A]" aria-hidden="true" />
            <span className="font-mono text-[10px] text-[#6A6A6A]">2 FONTES LIGADAS</span>
          </div>
          <div className="flex items-center justify-end gap-2 px-4 py-3 sm:px-5">
            <Check className="h-3.5 w-3.5 text-[#2A6B45]" aria-hidden="true" />
            <span className="font-mono text-[10px] text-[#2A6B45]">REGRA APLICADA</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}