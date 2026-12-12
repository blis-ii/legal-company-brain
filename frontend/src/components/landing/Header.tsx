import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll } from 'motion/react';
import { useLenis } from 'lenis/react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { SpinalLogo } from '../brand/SpinalLogo';
import { NAV_ITEMS } from './landing-data';
import { ScrollProgress } from './motion';

export function LandingHeader({
  isAuthenticated,
  onEnter,
  onNavigate,
}: {
  isAuthenticated: boolean;
  onEnter: () => void;
  onNavigate: (id: string) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('produto');
  const reduce = useReducedMotion();
  const lenis = useLenis();
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setScrolled(window.scrollY > 20);
        const position = window.scrollY + 180;
        for (const item of [...NAV_ITEMS].reverse()) {
          const element = document.getElementById(item.id);
          if (element && element.offsetTop <= position) {
            setActive(item.id);
            break;
          }
        }
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) lenis?.stop();
    else lenis?.start();
    return () => {
      document.body.style.overflow = '';
      lenis?.start();
    };
  }, [lenis, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    onNavigate(id);
  };

  return (
    <motion.header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300 ${
        scrolled || open ? 'border-[#D9D9D9] bg-[#F6F6F6]/95 backdrop-blur-md' : 'border-transparent bg-transparent'
      }`}
      initial={reduce ? false : { y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-12">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })}
          className="cursor-pointer"
          aria-label="Spinal — voltar ao início"
        >
          <SpinalLogo />
        </button>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              className={`relative h-10 px-3.5 text-sm transition-colors cursor-pointer ${
                active === item.id ? 'text-[#0F0F0F]' : 'text-[#6A6A6A] hover:text-[#0F0F0F]'
              }`}
              aria-current={active === item.id ? 'location' : undefined}
            >
              {active === item.id && (
                <motion.span
                  layoutId="landing-nav-active"
                  className="absolute inset-0 -z-10 border-b border-[#0F0F0F]"
                  transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                />
              )}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button type="button" onClick={onEnter} className="landing-button-primary hidden !min-h-10 !px-5 sm:inline-flex">
            {isAuthenticated ? 'Abrir plataforma' : 'Entrar'}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center border border-[#8A8A8A] lg:hidden cursor-pointer"
            aria-expanded={open}
            aria-controls="landing-mobile-menu"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="landing-mobile-menu"
            aria-label="Navegação móvel"
            className="fixed inset-x-0 bottom-0 top-[72px] z-40 flex flex-col bg-[#F6F6F6] px-5 pb-8 pt-5 lg:hidden"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            <div className="flex flex-1 flex-col">
              {NAV_ITEMS.map((item, index) => (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() => go(item.id)}
                  className="flex items-center justify-between border-b border-[#D9D9D9] py-5 text-left text-2xl tracking-[-0.02em] cursor-pointer"
                  initial={reduce ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + index * 0.04 }}
                >
                  {item.label}
                  <ArrowUpRight className="h-5 w-5 text-[#6A6A6A]" aria-hidden="true" />
                </motion.button>
              ))}
            </div>
            <button type="button" onClick={onEnter} className="landing-button-primary w-full">
              {isAuthenticated ? 'Abrir a plataforma' : 'Entrar na plataforma'}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
      <ScrollProgress progress={scrollYProgress} />
    </motion.header>
  );
}