interface SpinalLogoProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZES = {
  sm: { mark: 'w-7 h-7', word: 'text-lg' },
  md: { mark: 'w-8 h-8', word: 'text-xl' },
  lg: { mark: 'w-10 h-10', word: 'text-2xl' },
};

export function SpinalMark({ tone = 'dark', className = '' }: { tone?: 'dark' | 'light'; className?: string }) {
  const tile = tone === 'dark' ? '#0A192F' : '#FFFFFF';
  const bar = tone === 'dark' ? '#FFFFFF' : '#0A192F';
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill={tile} />
      <path d="M16 6.5v19" stroke={bar} strokeOpacity="0.28" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="10" y="8" width="12" height="3.6" rx="1.8" fill={bar} />
      <rect x="7.5" y="14.2" width="17" height="3.6" rx="1.8" fill="#60A5FA" />
      <rect x="10" y="20.4" width="12" height="3.6" rx="1.8" fill={bar} />
    </svg>
  );
}

export function SpinalLogo({ tone = 'dark', size = 'md', showWordmark = true, className = '' }: SpinalLogoProps) {
  const s = SIZES[size];
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <SpinalMark tone={tone} className={`${s.mark} shrink-0`} />
      {showWordmark && (
        <span
          className={`font-editorial font-semibold tracking-[-0.01em] leading-none ${s.word} ${
            tone === 'dark' ? 'text-[#0A192F]' : 'text-white'
          }`}
        >
          Spinal
        </span>
      )}
    </span>
  );
}
