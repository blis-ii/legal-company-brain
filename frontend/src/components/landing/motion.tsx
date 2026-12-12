import { type ReactNode, useEffect, useRef } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';

export const EASE = [0.22, 1, 0.36, 1] as const;

export function Reveal({
  children,
  className = '',
  delay = 0,
  y = 28,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.75, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({
  title,
  copy,
  align = 'left',
  dark = false,
}: {
  title: ReactNode;
  copy?: string;
  align?: 'left' | 'center';
  dark?: boolean;
}) {
  return (
    <div className={`${align === 'center' ? 'mx-auto text-center' : ''} max-w-4xl`}>
      <Reveal>
        <h2 className={`landing-section-title ${dark ? 'text-[#F6F6F6]' : 'text-[#0F0F0F]'}`}>{title}</h2>
      </Reveal>
      {copy && (
        <Reveal delay={0.08}>
          <p className={`landing-copy mt-6 ${align === 'center' ? 'mx-auto' : ''} ${dark ? '!text-[#B5B5B5]' : ''}`}>
            {copy}
          </p>
        </Reveal>
      )}
    </div>
  );
}

export function CountUp({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const count = useMotionValue(0);
  const display = useTransform(count, (latest) =>
    `${prefix}${latest.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`
  );

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      count.set(value);
      return;
    }
    const controls = animate(count, value, { duration: 1.35, ease: EASE });
    return () => controls.stop();
  }, [count, inView, reduce, value]);

  return <motion.span ref={ref} className={className}>{display}</motion.span>;
}

export function ScrollProgress({ progress }: { progress: MotionValue<number> }) {
  const scaleX = useSpring(progress, { stiffness: 120, damping: 28, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#0F0F0F]"
      style={{ scaleX }}
    />
  );
}

export function SectionProgress({
  target,
  offset = ['start end', 'end start'],
}: {
  target: React.RefObject<HTMLElement | null>;
  offset?: ['start end', 'end start'] | ['start start', 'end end'];
}) {
  const { scrollYProgress } = useScroll({ target, offset });
  const pathLength = useSpring(scrollYProgress, { stiffness: 85, damping: 24 });
  return (
    <svg className="h-full w-full" viewBox="0 0 2 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M1 0V100" stroke="#D9D9D9" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <motion.path
        d="M1 0V100"
        stroke="#0F0F0F"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        style={{ pathLength }}
      />
    </svg>
  );
}