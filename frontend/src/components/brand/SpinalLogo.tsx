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
  const tile = tone === 'dark' ? '#0F0F0F' : '#F6F6F6';
  const bar = tone === 'dark' ? '#F6F6F6' : '#0F0F0F';
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" fill={tile} />
      <rect x="10" y="7" width="12" height="3" fill={bar} />
      <rect x="7" y="14.5" width="18" height="3" fill={bar} />
      <rect x="10" y="22" width="12" height="3" fill={bar} fillOpacity="0.45" />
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
          className={`font-sans font-medium tracking-[-0.02em] leading-none ${s.word} ${
            tone === 'dark' ? 'text-[#0F0F0F]' : 'text-[#F6F6F6]'
          }`}
        >
          Spinal
        </span>
      )}
    </span>
  );
}
