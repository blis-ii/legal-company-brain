import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Compass,
  Eye,
  EyeOff,
  Grid,
  Info,
  Loader2,
  Lock,
  Mail,
  Shield,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { SpinalLogo } from './brand/SpinalLogo';
import { authenticate, normalizeEmail, readRememberedEmail } from '../auth/session';

interface LoginScreenProps {
  onAuthenticated: (email: string, remember: boolean) => void;
}

type FieldErrors = { email?: string; password?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type PreviewStatus = 'VIGENTE' | 'EXCECAO' | 'QUEBRADO' | 'CONFERIR';

const STATUS_STYLE: Record<PreviewStatus, { label: string; chip: string; dot: string }> = {
  VIGENTE: { label: 'Vigente', chip: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]', dot: 'bg-[#10B981]' },
  EXCECAO: { label: 'Exceção', chip: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]', dot: 'bg-[#F59E0B]' },
  QUEBRADO: { label: 'Alterar', chip: 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]', dot: 'bg-[#E11D48]' },
  CONFERIR: { label: 'Conferir', chip: 'bg-[#EEF2FF] text-[#4338CA] border-[#A5B4FC]', dot: 'bg-[#6366F1]' },
};

const PREVIEW_COLUMNS = ['Juros', 'LGPD', 'Multa', 'Resp.'];

const PREVIEW_ROWS: { contract: string; cells: PreviewStatus[] }[] = [
  { contract: 'MSA · Fornecimento', cells: ['QUEBRADO', 'VIGENTE', 'EXCECAO', 'VIGENTE'] },
  { contract: 'SaaS · Licenciamento', cells: ['VIGENTE', 'CONFERIR', 'VIGENTE', 'VIGENTE'] },
  { contract: 'NDA · Confidencialidade', cells: ['QUEBRADO', 'VIGENTE', 'VIGENTE', 'EXCECAO'] },
];

const HIGHLIGHTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Compass, title: 'Pendências do dia', text: 'O que conferir hoje, por cliente e por contrato.' },
  { icon: Grid, title: 'Situação dos contratos', text: 'Vigência de cada cláusula frente ao playbook e à lei.' },
  { icon: Shield, title: 'Auditoria e qualidade', text: 'Cada leitura e decisão registrada na trilha.' },
];

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [email, setEmail] = useState(() => readRememberedEmail());
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    if (!email.trim()) errors.email = 'Informe seu e-mail.';
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Digite um e-mail válido, como nome@escritorio.com.';
    if (!password) errors.password = 'Informe sua senha.';
    return errors;
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const errors = validate();
    setFieldErrors(errors);
    setAuthError(null);
    if (errors.email || errors.password) {
      document.getElementById(errors.email ? 'login-email' : 'login-password')?.focus();
      return;
    }
    setSubmitting(true);
    void authenticate(email, password, remember).then((ok) => {
      if (ok) {
        onAuthenticated(normalizeEmail(email), remember);
        return;
      }
      setSubmitting(false);
      setPassword('');
      setAuthError('E-mail não cadastrado no escritório. Confira os dados e tente de novo.');
      document.getElementById('login-password')?.focus();
    });
  };

  const handlePasswordKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(e.getModifierState('CapsLock'));
  };

  const inputClass = (hasError: boolean) =>
    `w-full h-11 pl-10 rounded-lg bg-white border text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 transition-colors disabled:bg-[#F8FAFC] disabled:text-[#64748B] ${
      hasError
        ? 'border-[#FDA4AF] focus:border-[#E11D48] focus:ring-[#E11D48]/15'
        : 'border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#1E3A8A] focus:ring-[#1E3A8A]/15'
    }`;

  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] bg-[#F4F7FB] text-[#0F172A]">
      <aside className="hidden lg:flex flex-col justify-between gap-10 bg-[#0A192F] text-white px-12 xl:px-16 py-10">
        <div className="flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <SpinalLogo tone="light" size="md" />
            <span className="hidden xl:inline text-xs text-[#93C5FD] border-l border-white/15 pl-3 leading-snug">
              Governança temporal do
              <br />
              conhecimento jurídico
            </span>
          </div>
          <a
            href="#/conheca"
            className="group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 px-3.5 h-9 text-xs font-semibold text-white hover:bg-white hover:text-[#0A192F] transition-colors"
          >
            Conheça o Spinal
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
        </div>

        <div className="space-y-8 max-w-xl">
          <div className="space-y-4">
            <h1 className="font-editorial text-4xl xl:text-[2.75rem] font-semibold leading-[1.12] text-balance">
              O maior ativo jurídico do seu escritório pode estar escondido dentro dele.
            </h1>
            <p className="text-sm leading-relaxed text-[#BFDBFE] max-w-[54ch]">
              O Spinal conecta e monitora o conhecimento jurídico do escritório para que sua equipe
              saiba exatamente o que pode aplicar, quando e em quais condições.
            </p>
          </div>

          <figure
            aria-label="Exemplo da Situação dos contratos"
            className="rounded-2xl bg-white text-[#0F172A] border border-white/10 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.6)] overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Grid className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
                <span className="text-sm font-semibold text-[#0A192F]">Situação dos contratos</span>
              </div>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#FFF1F2] text-[#BE123C] border border-[#FDA4AF]">
                2 cláusulas para alterar
              </span>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[#64748B]">
                  <th scope="col" className="text-left font-medium px-4 py-2">Contrato</th>
                  {PREVIEW_COLUMNS.map((col) => (
                    <th key={col} scope="col" className="font-medium px-2 py-2 text-center">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PREVIEW_ROWS.map((row) => (
                  <tr key={row.contract} className="border-t border-[#F1F5F9]">
                    <th scope="row" className="text-left font-medium text-[#1E293B] px-4 py-2.5 whitespace-nowrap">
                      {row.contract}
                    </th>
                    {row.cells.map((status, i) => (
                      <td key={i} className="px-2 py-2.5 text-center">
                        <span
                          title={STATUS_STYLE[status].label}
                          className={`inline-flex items-center gap-1 p-1 xl:px-2 xl:py-0.5 rounded-full border text-[11px] font-medium ${STATUS_STYLE[status].chip}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${STATUS_STYLE[status].dot}`} aria-hidden="true" />
                          <span className="sr-only xl:not-sr-only">{STATUS_STYLE[status].label}</span>
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <figcaption className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] text-[11px] text-[#64748B] space-y-1.5">
              <span className="flex flex-wrap gap-x-3 gap-y-1 xl:hidden" aria-hidden="true">
                {(Object.keys(STATUS_STYLE) as PreviewStatus[]).map((key) => (
                  <span key={key} className="inline-flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full ${STATUS_STYLE[key].dot}`} />
                    {STATUS_STYLE[key].label}
                  </span>
                ))}
              </span>
              <span className="block">Juros de mora desatualizados após a Lei 14.905/2024 · exemplo ilustrativo</span>
            </figcaption>
          </figure>

          <ul className="grid grid-cols-3 gap-4">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="space-y-1.5">
                <span className="inline-flex w-8 h-8 items-center justify-center rounded-lg bg-[#1E3A8A]/60 border border-[#3B82F6]/30">
                  <Icon className="w-4 h-4 text-[#BFDBFE]" aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="text-xs leading-relaxed text-[#93C5FD]">{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-between text-xs text-[#93C5FD]">
          <span>Ambiente de demonstração · dados fictícios</span>
          <span>Spinal v2.6</span>
        </div>
      </aside>

      <main className="flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="lg:hidden flex flex-col items-center gap-2 text-center">
            <SpinalLogo size="lg" />
            <span className="text-xs text-[#475569]">Governança temporal do conhecimento jurídico</span>
          </div>

          <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.18)] p-7 sm:p-8 space-y-6">
            <header className="space-y-1.5">
              <h2 className="font-editorial text-[1.75rem] leading-tight font-semibold text-[#0A192F]">
                Bem-vindo de volta
              </h2>
              <p className="text-sm text-[#475569]">
                Entre com o e-mail do escritório para abrir as Pendências do dia.
              </p>
            </header>

            {authError && (
              <div
                id="login-error"
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FFF1F2] border border-[#FDA4AF] text-sm text-[#9F1239]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#E11D48]" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-sm font-medium text-[#1E293B]">
                  E-mail
                </label>
                <div className="relative">
                  <Mail
                    className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${
                      fieldErrors.email ? 'text-[#E11D48]' : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    inputMode="email"
                    autoFocus={!email}
                    spellCheck={false}
                    disabled={submitting}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
                      if (authError) setAuthError(null);
                    }}
                    aria-invalid={fieldErrors.email || authError ? true : undefined}
                    aria-describedby={
                      fieldErrors.email ? 'login-email-error' : authError ? 'login-error' : undefined
                    }
                    placeholder="nome@escritorio.com"
                    className={`${inputClass(!!fieldErrors.email)} pr-3`}
                  />
                </div>
                {fieldErrors.email && (
                  <p id="login-email-error" className="text-xs text-[#BE123C]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#1E293B]">
                    Senha
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowHelp((v) => !v)}
                    aria-expanded={showHelp}
                    aria-controls="login-help"
                    className="text-xs font-medium text-[#1E3A8A] hover:text-[#0A192F] hover:underline cursor-pointer"
                  >
                    Esqueceu a senha?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${
                      fieldErrors.password ? 'text-[#E11D48]' : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    autoFocus={!!email}
                    disabled={submitting}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
                      if (authError) setAuthError(null);
                    }}
                    onKeyDown={handlePasswordKey}
                    onKeyUp={handlePasswordKey}
                    onBlur={() => setCapsLock(false)}
                    aria-invalid={fieldErrors.password || authError ? true : undefined}
                    aria-describedby={
                      fieldErrors.password ? 'login-password-error' : authError ? 'login-error' : undefined
                    }
                    placeholder="Sua senha"
                    className={`${inputClass(!!fieldErrors.password)} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#0A192F] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="login-password-error" className="text-xs text-[#BE123C]">
                    {fieldErrors.password}
                  </p>
                )}
                {capsLock && (
                  <p className="text-xs text-[#B45309]" role="status">
                    Caps Lock está ativado.
                  </p>
                )}
              </div>

              {showHelp && (
                <div
                  id="login-help"
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs leading-relaxed text-[#1E3A8A]"
                >
                  <Info className="w-4 h-4 shrink-0 mt-px" aria-hidden="true" />
                  <span>
                    A redefinição de senha é feita pelo administrador do escritório. Peça a ele um novo
                    acesso ao Spinal.
                  </span>
                </div>
              )}

              <label className="flex items-center gap-2.5 text-sm text-[#334155] cursor-pointer select-none w-fit">
                <span className="relative inline-flex">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="peer appearance-none w-4 h-4 rounded border border-[#94A3B8] bg-white checked:bg-[#1E3A8A] checked:border-[#1E3A8A] cursor-pointer transition-colors"
                  />
                  <Check
                    className="absolute inset-0 m-auto w-3 h-3 text-white opacity-0 peer-checked:opacity-100 pointer-events-none"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                </span>
                Manter conectado neste dispositivo
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="group w-full h-11 rounded-lg bg-[#0A192F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#1E3A8A] active:bg-[#0F2942] disabled:opacity-80 disabled:cursor-wait transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Entrando…</span>
                  </>
                ) : (
                  <>
                    <span>Entrar</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </form>
          </section>

          <p className="text-sm text-center text-[#475569]">
            Ainda não conhece o Spinal?{' '}
            <a href="#/conheca" className="font-semibold text-[#1E3A8A] hover:text-[#0A192F] underline-offset-4 hover:underline">
              Veja a apresentação
            </a>
          </p>

          <p className="flex items-center justify-center gap-1.5 text-xs text-[#64748B] text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#047857]" aria-hidden="true" />
            Acesso restrito à equipe do escritório
          </p>
        </div>
      </main>
    </div>
  );
}
