import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, FileKey2, LockKeyhole, ShieldAlert, X } from 'lucide-react';
import { ACCESS_PROFILES } from './landing-data';
import { Reveal, SectionHeading } from './motion';

const GUARANTEES = [
  {
    icon: LockKeyhole,
    title: 'Acesso por pasta',
    text: 'Quem não tem a pasta não recebe seu conteúdo na busca, na resposta ou no MCP.',
  },
  {
    icon: ShieldAlert,
    title: 'E-mail é dado, não instrução',
    text: 'Anexos não são baixados, links não são acessados e sinais de injeção ficam marcados para revisão.',
  },
  {
    icon: FileKey2,
    title: 'Vínculo só com confirmação',
    text: 'A IA nunca confirma sozinha. Uma correção cria um novo vínculo e preserva o histórico.',
  },
];

export function SecuritySection() {
  const [profileIndex, setProfileIndex] = useState(1);
  const profile = ACCESS_PROFILES[profileIndex];
  const ProfileIcon = profile.icon;
  const folders = [
    { name: 'ALFA', allowed: profileIndex !== 2 ? true : true },
    { name: 'BETA', allowed: profileIndex !== 2 },
    { name: 'GAMA', allowed: profileIndex === 0 },
    { name: 'ESCRITÓRIO', allowed: true },
  ];

  return (
    <section id="seguranca" className="scroll-mt-20 border-b border-[#D9D9D9]">
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12">
        <SectionHeading
          title={<>O contexto certo. <em>Para a pessoa certa.</em></>}
          copy="O acesso por pasta atravessa todas as camadas: ingestão, busca, agente, conversa e MCP. O cargo não concede acesso por herança; a pasta precisa ser autorizada."
        />

        <div className="mt-14 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          <Reveal>
            <div className="border-t border-[#0F0F0F]">
              {GUARANTEES.map((item, index) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="grid grid-cols-[40px_1fr] gap-4 border-b border-[#D9D9D9] py-7">
                    <span className="flex h-10 w-10 items-center justify-center border border-[#D9D9D9] bg-white">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] text-[#8A8A8A]">0{index + 1}</p>
                      <h3 className="mt-2 text-xl tracking-[-0.015em]">{item.title}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#6A6A6A]">{item.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>

          <Reveal delay={0.12}>
            <div className="landing-panel overflow-hidden">
              <div className="border-b border-[#D9D9D9] bg-[#FAFAFA] p-5 sm:p-6">
                <p className="landing-label text-[#6A6A6A]">Simulação de acesso</p>
                <h3 className="mt-2 text-2xl tracking-[-0.02em]">O que cada pessoa enxerga</h3>
              </div>
              <div className="grid grid-cols-3 border-b border-[#D9D9D9]" role="tablist" aria-label="Perfis para simulação">
                {ACCESS_PROFILES.map((item, index) => (
                  <button
                    key={item.role}
                    type="button"
                    role="tab"
                    aria-selected={profileIndex === index}
                    onClick={() => setProfileIndex(index)}
                    className={`relative px-2 py-4 text-xs transition-colors sm:text-sm cursor-pointer ${
                      profileIndex === index ? 'bg-white text-[#0F0F0F]' : 'bg-[#EFEFEF] text-[#6A6A6A] hover:text-[#0F0F0F]'
                    }`}
                  >
                    {item.role}
                    {profileIndex === index && <motion.span layoutId="profile-active" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0F0F0F]" />}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={profile.role}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="p-5 sm:p-7"
                >
                  <div className="flex items-center gap-4">
                    <span className="flex h-12 w-12 items-center justify-center bg-[#0F0F0F] text-[#F6F6F6]">
                      <ProfileIcon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-lg font-medium">{profile.role}</p>
                      <p className="mt-1 text-xs text-[#6A6A6A]">{profile.scope}</p>
                    </div>
                  </div>

                  <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {folders.map((folder) => (
                      <div
                        key={folder.name}
                        className={`border p-3 ${folder.allowed ? 'border-[#D9D9D9] bg-white' : 'border-[#D9D9D9] bg-[#EFEFEF] text-[#8A8A8A]'}`}
                      >
                        {folder.allowed ? <Check className="h-4 w-4 text-[#2A6B45]" /> : <X className="h-4 w-4" />}
                        <p className="landing-label mt-5">{folder.name}</p>
                        <p className="mt-1 font-mono text-[9px] text-[#6A6A6A]">{folder.allowed ? 'PERMITIDO' : 'SEM ACESSO'}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-7 border-t border-[#D9D9D9] pt-6">
                    <p className="landing-label text-[#6A6A6A]">O que pode fazer</p>
                    <ul className="mt-4 space-y-3">
                      {profile.abilities.map((ability) => (
                        <li key={ability} className="flex items-start gap-3 text-sm leading-relaxed">
                          <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#2A6B45]" />
                          {ability}
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#6A6A6A]">
              Simulação ilustrativa com dados sintéticos. As permissões reais vêm do token e do cadastro de pastas de cada pessoa.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function AccessGuarantee({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="mt-10 flex flex-col items-start justify-between gap-5 border-t border-[#0F0F0F] pt-6 sm:flex-row sm:items-center">
      <p className="max-w-xl text-sm leading-relaxed text-[#6A6A6A]">
        A identidade vem da sessão. A pessoa nunca é escolhida por parâmetro no corpo da pergunta.
      </p>
      <button type="button" onClick={onEnter} className="landing-button-secondary shrink-0">Entrar com seu e-mail</button>
    </div>
  );
}