import { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react';

function Word({
  children,
  progress,
  range,
  accent,
}: {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
  accent: boolean;
}) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  return (
    <motion.span style={{ opacity }} className={accent ? 'text-[#93C5FD]' : undefined}>
      {children}{' '}
    </motion.span>
  );
}

/** Texto que acende palavra por palavra conforme a rolagem. Palavras entre *asteriscos* ganham destaque. */
export function RevealText({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] });
  let inAccent = false;
  const words = text.split(' ').map((raw) => {
    const opens = raw.startsWith('*');
    const closes = /\*[.,;:!?]?$/.test(raw);
    const accent = inAccent || opens;
    if (opens) inAccent = true;
    if (closes) inAccent = false;
    return { word: raw.replace(/\*/g, ''), accent };
  });

  return (
    <p ref={ref} className={className}>
      <span className="sr-only">{text.replace(/\*/g, '')}</span>
      <span aria-hidden="true">
        {words.map(({ word, accent }, i) => {
          const start = i / words.length;
          return (
            <Word key={i} progress={scrollYProgress} range={[start, start + 1 / words.length]} accent={accent}>
              {word}
            </Word>
          );
        })}
      </span>
    </p>
  );
}
