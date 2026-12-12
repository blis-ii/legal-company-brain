import { useReducedMotion } from 'motion/react';
import { ArrowUp, ArrowUpRight, Github } from 'lucide-react';
import { SpinalLogo } from '../brand/SpinalLogo';
import { FOOTER_GROUPS, NAV_ITEMS } from './landing-data';

export function LandingFooter({
  onNavigate,
  onEnter,
}: {
  onNavigate: (id: string) => void;
  onEnter: () => void;
}) {
  const reduce = useReducedMotion();
  const goTop = () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });

  return (
    <footer className="bg-[#0F0F0F] text-[#F6F6F6]">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid gap-12 border-t border-[#343434] py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.8fr] lg:gap-10 lg:py-20">
          <div>
            <button
              type="button"
              onClick={goTop}
              className="cursor-pointer"
              aria-label="Voltar ao topo"
            >
              <SpinalLogo tone="light" />
            </button>
            <p className="mt-6 max-w-xs text-sm leading-relaxed text-[#8D8D8D]">
              A espinha dorsal do conhecimento jurídico do escritório. Respostas com fonte, acesso por pasta e vigência por regra.
            </p>
            <p className="mt-6 font-mono text-[10px] leading-relaxed text-[#6E6E6E]">
              HACKATHON BLIS II<br />DADOS SINTÉTICOS · DEMONSTRAÇÃO
            </p>
          </div>

          {FOOTER_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="landing-label text-[#6E6E6E]">{group.title}</p>
              <ul className="mt-5 space-y-3">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(link.target)}
                      className="group flex items-center gap-2 text-sm text-[#A5A5A5] transition-colors hover:text-[#F6F6F6] cursor-pointer"
                    >
                      {link.label}
                      <ArrowUpRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <p className="landing-label text-[#6E6E6E]">Acesso</p>
            <button type="button" onClick={onEnter} className="mt-5 flex items-center gap-2 text-sm text-[#A5A5A5] transition-colors hover:text-[#F6F6F6] cursor-pointer">
              Entrar na plataforma <ArrowUpRight className="h-4 w-4" />
            </button>
            <a
              href="https://github.com/blis-ii/legal-company-brain"
              target="_blank"
              rel="noreferrer"
              className="mt-4 flex w-fit items-center gap-2 text-sm text-[#A5A5A5] transition-colors hover:text-[#F6F6F6]"
            >
              <Github className="h-4 w-4" /> Repositório <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={goTop}
              className="mt-8 flex h-10 w-10 items-center justify-center border border-[#4A4A4A] text-[#A5A5A5] transition-colors hover:border-[#F6F6F6] hover:text-[#F6F6F6] cursor-pointer"
              aria-label="Voltar ao topo"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-[#343434] py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[10px] text-[#6E6E6E]">© 2026 SPINAL · FEITO PARA O DIREITO BRASILEIRO</p>
          <nav aria-label="Seções no rodapé" className="flex flex-wrap gap-x-5 gap-y-2">
            {NAV_ITEMS.slice(0, 4).map((item) => (
              <button key={item.id} type="button" onClick={() => onNavigate(item.id)} className="font-mono text-[10px] text-[#6E6E6E] transition-colors hover:text-[#F6F6F6] cursor-pointer">
                {item.label.toUpperCase()}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}