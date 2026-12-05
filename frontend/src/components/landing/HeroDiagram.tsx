import { motion, useReducedMotion } from 'motion/react';

type Tone = 'ink' | 'paper' | 'rose' | 'amber' | 'emerald';

interface DiagramNode {
  id: string;
  x: number;
  y: number;
  label: string;
  tone: Tone;
  chip?: { label: string; tone: Tone };
}

const NODES: DiagramNode[] = [
  { id: 'law', x: 400, y: 42, label: 'Lei 14.905/2024', tone: 'ink' },
  { id: 'playbook', x: 400, y: 158, label: 'Playbook #P01 · Juros de mora', tone: 'paper' },
  { id: 'msa', x: 130, y: 300, label: 'MSA · Fornecimento', tone: 'paper', chip: { label: 'Alterar', tone: 'rose' } },
  { id: 'saas', x: 400, y: 300, label: 'SaaS · Licenciamento', tone: 'paper', chip: { label: 'Exceção', tone: 'amber' } },
  { id: 'nda', x: 670, y: 300, label: 'NDA · Confidencialidade', tone: 'paper', chip: { label: 'Vigente', tone: 'emerald' } },
];

const EDGES = [
  { id: 'e1', d: 'M400 58 L400 142', label: 'altera', lx: 400, ly: 100 },
  { id: 'e2', d: 'M400 174 C400 240 130 225 130 284', label: 'avalia', lx: 240, ly: 236 },
  { id: 'e3', d: 'M400 174 L400 284', label: 'avalia', lx: 400, ly: 236 },
  { id: 'e4', d: 'M400 174 C400 240 670 225 670 284', label: 'avalia', lx: 560, ly: 236 },
];

const TONE: Record<Tone, string> = {
  ink: 'bg-[#0A192F] text-white border-[#0A192F]',
  paper: 'bg-white text-[#0F172A] border-[#E2E8F0]',
  rose: 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]',
  amber: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]',
  emerald: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]',
};

const DOT: Record<Tone, string> = {
  ink: 'bg-[#60A5FA]',
  paper: 'bg-[#1E3A8A]',
  rose: 'bg-[#E11D48]',
  amber: 'bg-[#F59E0B]',
  emerald: 'bg-[#10B981]',
};

const ease = [0.22, 1, 0.36, 1] as const;

export function HeroDiagram() {
  const reduce = useReducedMotion();

  return (
    <div
      role="img"
      aria-label="Diagrama: a Lei 14.905/2024 altera a posição de juros de mora do playbook, que avalia cada contrato da carteira. O contrato de fornecimento precisa ser alterado, o de licenciamento tem exceção aprovada e o de confidencialidade está vigente."
      className="relative w-full aspect-[800/350]"
    >
      <svg viewBox="0 0 800 350" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        {EDGES.map((edge, i) => (
          <g key={edge.id}>
            <motion.path
              d={edge.d}
              fill="none"
              stroke="#94A3B8"
              strokeWidth={1.25}
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, delay: 0.5 + i * 0.25, ease }}
            />
            {!reduce && (
              <circle r={3.5} fill="#1E3A8A" opacity={0}>
                <set attributeName="opacity" to="1" begin={`${1.6 + i * 0.4}s`} />
                <animateMotion
                  dur="3.2s"
                  begin={`${1.6 + i * 0.4}s`}
                  repeatCount="indefinite"
                  path={edge.d}
                  keyPoints="0;1"
                  keyTimes="0;1"
                  calcMode="linear"
                />
              </circle>
            )}
          </g>
        ))}
      </svg>

      {EDGES.map((edge, i) => (
        <motion.span
          key={`${edge.id}-label`}
          aria-hidden="true"
          className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 bg-[#F4F7FB] font-mono text-[10px] sm:text-[11px] text-[#64748B]"
          style={{ left: `${(edge.lx / 800) * 100}%`, top: `${(edge.ly / 350) * 100}%` }}
          initial={{ opacity: reduce ? 1 : 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.9 + i * 0.25 }}
        >
          {edge.label}
        </motion.span>
      ))}

      {NODES.map((node, i) => (
        <motion.div
          key={node.id}
          aria-hidden="true"
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5"
          style={{ left: `${(node.x / 800) * 100}%`, top: `${(node.y / 350) * 100}%` }}
          initial={reduce ? false : { opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.42, delay: 0.25 + i * 0.22, ease: [0.2, 0.9, 0.3, 1.2] }}
        >
          <span
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs sm:text-[13px] font-medium shadow-[0_6px_16px_-8px_rgba(15,23,42,0.3)] ${TONE[node.tone]}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${DOT[node.tone]}`} />
            {node.label}
          </span>
          {node.chip && (
            <motion.span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE[node.chip.tone]}`}
              initial={reduce ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 1.9 + i * 0.15, ease }}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${DOT[node.chip.tone]}`} />
              {node.chip.label}
            </motion.span>
          )}
        </motion.div>
      ))}
    </div>
  );
}
