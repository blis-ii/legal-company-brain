import { motion, useReducedMotion } from 'motion/react';
import { FileCheck2, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { CountUp, Reveal, SectionHeading } from './motion';

export function QualitySection() {
  const reduce = useReducedMotion();
  const bars = [
    { label: 'Concordância mínima entre cinco leituras', value: 80, display: '80%' },
    { label: 'Amostra semanal para auditoria cega', value: 5, display: '~5%' },
    { label: 'Exigência após um erro na amostra', value: 100, display: '100%' },
  ];

  return (
    <section className="border-b border-[#D9D9D9] bg-[#EFEFEF]">
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <SectionHeading
          title={<>Confiança não é um selo. <em>É um processo que se mede.</em></>}
          copy="O Spinal separa leitura probabilística de decisão determinística. A IA propõe extrações; a calibração, a auditoria e a revisão humana controlam o que pode seguir automaticamente."
        />

        <div className="mt-14 grid gap-px border border-[#D9D9D9] bg-[#D9D9D9] md:grid-cols-3">
          <Reveal className="bg-[#F6F6F6] p-7 sm:p-9">
            <p className="font-mono text-[11px] text-[#6A6A6A]">FONTES CERTAS · BUSCA HÍBRIDA</p>
            <p className="mt-8 flex items-baseline gap-2">
              <CountUp value={18} className="text-6xl tracking-[-0.055em] sm:text-7xl" />
              <span className="font-mono text-xl text-[#6A6A6A]">/21</span>
            </p>
            <p className="mt-5 text-sm leading-relaxed text-[#6A6A6A]">Avaliação com DeepSeek e busca híbrida no gabarito do projeto.</p>
          </Reveal>
          <Reveal className="bg-[#F6F6F6] p-7 sm:p-9" delay={0.08}>
            <p className="font-mono text-[11px] text-[#6A6A6A]">ABSTENÇÕES CORRETAS</p>
            <p className="mt-8 flex items-baseline gap-2">
              <CountUp value={2} className="text-6xl tracking-[-0.055em] sm:text-7xl" />
              <span className="font-mono text-xl text-[#6A6A6A]">/2</span>
            </p>
            <p className="mt-5 text-sm leading-relaxed text-[#6A6A6A]">Quando a cláusula não existe, a resposta correta é não inventar.</p>
          </Reveal>
          <Reveal className="bg-[#F6F6F6] p-7 sm:p-9" delay={0.16}>
            <p className="font-mono text-[11px] text-[#6A6A6A]">LEITURAS POR CLÁUSULA</p>
            <p className="mt-8 flex items-baseline gap-2">
              <CountUp value={5} className="text-6xl tracking-[-0.055em] sm:text-7xl" />
              <span className="font-mono text-xl text-[#6A6A6A]">×</span>
            </p>
            <p className="mt-5 text-sm leading-relaxed text-[#6A6A6A]">A concordância entre extrações independentes alimenta o portão estatístico.</p>
          </Reveal>
        </div>

        <Reveal className="mt-8" delay={0.12}>
          <div className="grid gap-10 border border-[#D9D9D9] bg-[#0F0F0F] p-7 text-[#F6F6F6] sm:p-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:p-12">
            <div className="flex flex-col justify-between gap-10">
              <div>
                <p className="font-mono text-[11px] text-[#9A9A9A]">CALIBRAÇÃO DE DEMONSTRAÇÃO</p>
                <p className="mt-7 flex items-start gap-2">
                  <CountUp value={1.5} decimals={1} suffix="%" className="text-7xl tracking-[-0.06em] sm:text-8xl" />
                </p>
                <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#A5A5A5]">
                  Limite superior de erro com 95% de confiança, após 200 leituras conferidas sem nenhum erro.
                </p>
                <p className="mt-4 font-mono text-[10px] text-[#6E6E6E]">MÉTODO: CLOPPER–PEARSON · VALORES SINTÉTICOS</p>
              </div>
              <div className="flex items-center gap-3 border-t border-[#343434] pt-5">
                <Users className="h-4 w-4 text-[#A5A5A5]" />
                <p className="text-sm text-[#A5A5A5]">Auditoria cega: o revisor não vê o valor aceito pela IA.</p>
              </div>
            </div>

            <div className="space-y-8">
              {bars.map((bar, index) => (
                <div key={bar.label}>
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="text-[#BFBFBF]">{bar.label}</span>
                    <span className="font-mono">{bar.display}</span>
                  </div>
                  <div className="mt-3 h-[3px] bg-[#343434]">
                    <motion.div
                      className="h-full origin-left bg-[#F6F6F6]"
                      initial={{ scaleX: reduce ? bar.value / 100 : 0 }}
                      whileInView={{ scaleX: bar.value / 100 }}
                      viewport={{ once: true, amount: 0.7 }}
                      transition={{ duration: 0.9, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              ))}

              <div className="grid gap-px border border-[#343434] bg-[#343434] sm:grid-cols-2">
                <div className="bg-[#171717] p-5">
                  <RefreshCw className="h-4 w-4 text-[#BFBFBF]" />
                  <h3 className="mt-4 text-base">Recalibração por gatilho</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#8D8D8D]">Mudou o modelo, o prompt ou o tipo de contrato? A calibração anterior deixa de valer.</p>
                </div>
                <div className="bg-[#171717] p-5">
                  <ShieldCheck className="h-4 w-4 text-[#BFBFBF]" />
                  <h3 className="mt-4 text-base">Proteção automática</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#8D8D8D]">Um erro na amostra eleva a exigência para 100% até a próxima revisão.</p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.16}>
          <div className="mt-6 flex items-start gap-3 text-xs leading-relaxed text-[#6A6A6A]">
            <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Os números desta seção mostram o estado documentado do protótipo, não uma certificação ou promessa de desempenho em produção.
              O placar depende do provedor de LLM, da busca e da versão do conjunto de avaliação.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}