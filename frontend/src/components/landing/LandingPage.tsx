import { type ReactNode, useEffect, useRef } from 'react';
import { MotionConfig, cancelFrame, frame, useReducedMotion } from 'motion/react';
import { ReactLenis, type LenisRef } from 'lenis/react';
import { ArrowDown, ArrowRight, FileSearch, Scale, ShieldCheck } from 'lucide-react';
import 'lenis/dist/lenis.css';
import { LandingHeader } from './Header';
import { HeroScene } from './HeroScene';
import { HowItWorks, ImpactStory, ProductPrinciple } from './ProductFlow';
import { ModulesSection } from './ModulesSection';
import { EvidenceSection } from './EvidenceSection';
import { QualitySection } from './QualitySection';
import { SecuritySection } from './SecuritySection';
import { FAQSection, FinalCTA } from './FAQSection';
import { LandingFooter } from './Footer';
import { Reveal } from './motion';

function SmoothScroll({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const lenisRef = useRef<LenisRef>(null);

  useEffect(() => {
    if (!enabled) return;
    const update = ({ timestamp }: { timestamp: number }) => {
      lenisRef.current?.lenis?.raf(timestamp);
    };
    frame.setup(update, true);
    return () => cancelFrame(update);
  }, [enabled]);

  if (!enabled) return <>{children}</>;
  return (
    <ReactLenis root options={{ autoRaf: false, lerp: 0.085, smoothWheel: true }} ref={lenisRef}>
      {children}
    </ReactLenis>
  );
}

function Hero({ isAuthenticated, onEnter }: { isAuthenticated: boolean; onEnter: () => void }) {
  const reduce = useReducedMotion();

  return (
    <section className="relative overflow-hidden border-b border-[#D9D9D9] pt-[72px]">
      <div className="absolute inset-0 landing-grid" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 landing-noise" aria-hidden="true" />
      <div className="relative mx-auto grid min-h-[calc(100svh-72px)] max-w-[1440px] items-center gap-14 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.96fr_1.04fr] lg:gap-16 lg:px-12 lg:py-14">
        <div className="relative z-10">
          <Reveal>
            <p className="landing-label text-[#6A6A6A]">Governança temporal do conhecimento jurídico</p>
          </Reveal>
          <Reveal delay={0.06}>
            <h1 className="mt-7 max-w-[760px] text-[clamp(3.1rem,6.6vw,6rem)] leading-[0.94] tracking-[-0.055em] text-[#0F0F0F]">
              Isso ainda é verdade hoje?
            </h1>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="landing-copy mt-7 max-w-[58ch] text-base sm:text-lg">
              O Spinal conecta e-mails, contratos, exceções e playbook à norma que sustenta cada decisão. Ele mostra o que mudou, o que ainda vale e qual é a fonte — respeitando quem pode ver cada pasta.
            </p>
          </Reveal>
          <Reveal delay={0.18}>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={onEnter} className="landing-button-primary">
                {isAuthenticated ? 'Abrir a plataforma' : 'Entrar na plataforma'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('como-funciona')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })}
                className="landing-button-secondary"
              >
                Ver como funciona
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </Reveal>
          <Reveal delay={0.24}>
            <div className="mt-12 grid max-w-xl grid-cols-3 gap-4 border-t border-[#0F0F0F] pt-5">
              {[
                [FileSearch, 'Fonte em toda resposta'],
                [Scale, 'Vigência por regra'],
                [ShieldCheck, 'Acesso por pasta'],
              ].map(([Icon, label]) => {
                const ItemIcon = Icon as typeof FileSearch;
                return (
                  <div key={label as string} className="flex flex-col gap-3">
                    <ItemIcon className="h-4 w-4" aria-hidden="true" />
                    <span className="text-xs leading-snug text-[#4F4F4F]">{label as string}</span>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>

        <div className="relative flex items-center lg:min-h-[650px]">
          <HeroScene />
        </div>
      </div>
    </section>
  );
}

export function LandingPage({ isAuthenticated, onEnter }: { isAuthenticated: boolean; onEnter: () => void }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Spinal — Isso ainda é verdade hoje?';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const navigate = (id: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY - 72;
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/conheca/${id}`);
  };

  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.22, 1, 0.36, 1] }}>
      <SmoothScroll enabled={!reduce}>
        <div className="landing-root min-h-screen bg-[#F6F6F6] text-[#0F0F0F]">
          <a
            href="#/conheca"
            onClick={(event) => {
              event.preventDefault();
              const main = document.getElementById('conteudo');
              main?.focus();
              main?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
            }}
            className="fixed left-4 top-3 z-[70] -translate-y-20 border border-[#0F0F0F] bg-[#F6F6F6] px-4 py-3 font-mono text-xs transition-transform focus:translate-y-0"
          >
            Pular para o conteúdo
          </a>
          <LandingHeader isAuthenticated={isAuthenticated} onEnter={onEnter} onNavigate={navigate} />
          <main id="conteudo" tabIndex={-1}>
            <Hero isAuthenticated={isAuthenticated} onEnter={onEnter} />
            <ImpactStory />
            <ProductPrinciple />
            <HowItWorks />
            <ModulesSection onEnter={onEnter} />
            <EvidenceSection />
            <QualitySection />
            <SecuritySection />
            <FAQSection />
            <FinalCTA isAuthenticated={isAuthenticated} onEnter={onEnter} />
          </main>
          <LandingFooter onNavigate={navigate} onEnter={onEnter} />
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}