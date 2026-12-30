import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity } from 'lucide-react';
import { cn } from '../lib/types';

interface AttentionPreset {
  label: string;
  tokens: string[];
  weights: number[][];
  defaultIdx: number;
  note: string;
}

const PRESETS: AttentionPreset[] = [
  {
    label: '指代消解',
    tokens: ['小猫', '没过马路', '因为', '它', '太累了'],
    weights: [
      [0.45, 0.22, 0.08, 0.15, 0.1],
      [0.24, 0.36, 0.12, 0.16, 0.12],
      [0.1, 0.2, 0.32, 0.18, 0.2],
      [0.62, 0.12, 0.06, 0.08, 0.12],
      [0.26, 0.12, 0.1, 0.34, 0.18],
    ],
    defaultIdx: 3,
    note: '点击任意词元，看模型如何把「它」的注意力 62% 锁定在「小猫」身上。',
  },
  {
    label: 'RAG 语义',
    tokens: ['报销', '餐费', '需要', '电子发票', '吗？'],
    weights: [
      [0.28, 0.32, 0.08, 0.26, 0.06],
      [0.34, 0.25, 0.07, 0.29, 0.05],
      [0.12, 0.14, 0.24, 0.38, 0.12],
      [0.44, 0.28, 0.08, 0.16, 0.04],
      [0.15, 0.15, 0.28, 0.28, 0.14],
    ],
    defaultIdx: 3,
    note: 'Self-Attention 在整句话里同时建立长距离关联，而不是机械逐字读取。',
  },
];

export function HeroMiniLab() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [focusIdx, setFocusIdx] = useState(PRESETS[0].defaultIdx);
  const [auto, setAuto] = useState(true);

  const preset = PRESETS[presetIdx];
  const weights = preset.weights[focusIdx];

  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => {
      setFocusIdx((prev) => (prev + 1) % preset.tokens.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [auto, preset.tokens.length]);

  const selectPreset = (i: number) => {
    setPresetIdx(i);
    setFocusIdx(PRESETS[i].defaultIdx);
    setAuto(false);
  };

  return (
    <div className="spotlight-card relative p-5 shadow-2xl shadow-indigo-500/5">
      {/* Window chrome */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-rose-500/75" />
            <span className="size-2.5 rounded-full bg-amber-400/75" />
            <span className="size-2.5 rounded-full bg-emerald-400/75" />
          </div>
          <span className="ml-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-fg-muted">
            <Activity className="size-3 text-cyan-400" />
            self-attention.live
          </span>
        </div>
        <div className="inline-flex rounded-full border border-line bg-bg-subtle/80 p-0.5 text-[11px]">
          {PRESETS.map((p, i) => (
            <button
              key={p.label}
              type="button"
              onClick={() => selectPreset(i)}
              className={cn(
                'relative rounded-full px-2.5 py-0.5 font-medium transition',
                presetIdx === i ? 'text-fg' : 'text-fg-soft hover:text-fg-muted'
              )}
            >
              {presetIdx === i && (
                <motion.span
                  layoutId="heroPresetPill"
                  className="absolute inset-0 rounded-full bg-bg-elevated shadow-sm ring-1 ring-line"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
              <span className="relative z-10">{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Curved SVG Attention Arcs */}
      <div className="relative pt-14">
        <svg
          viewBox="0 0 500 90"
          className="pointer-events-none absolute inset-x-0 top-0 h-[82px] w-full overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="attArc" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#818cf8" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>
          {preset.tokens.map((_, i) => {
            if (i === focusIdx) return null;
            const w = weights[i];
            const x1 = focusIdx * 100 + 50;
            const x2 = i * 100 + 50;
            const midX = (x1 + x2) / 2;
            const arcH = 18 + Math.abs(x2 - x1) * 0.22;
            return (
              <motion.path
                key={`${presetIdx}-${focusIdx}-${i}`}
                d={`M ${x1} 78 Q ${midX} ${78 - arcH} ${x2} 78`}
                fill="none"
                stroke="url(#attArc)"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{
                  pathLength: 1,
                  opacity: Math.max(0.15, Math.min(1, w * 1.65)),
                  strokeWidth: 1 + w * 5.2,
                }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              />
            );
          })}
        </svg>

        {/* Interactive Tokens Row */}
        <div className="grid grid-cols-5 gap-2">
          {preset.tokens.map((tok, i) => {
            const isFocus = i === focusIdx;
            const w = weights[i];
            return (
              <button
                key={`${presetIdx}-${tok}-${i}`}
                type="button"
                onClick={() => {
                  setFocusIdx(i);
                  setAuto(false);
                }}
                className={cn(
                  'group relative flex flex-col items-center rounded-xl border px-1.5 py-2.5 transition',
                  isFocus
                    ? 'border-indigo-400/70 bg-indigo-500/15 shadow-lg shadow-indigo-500/20'
                    : 'border-line bg-bg-subtle/70 hover:border-line-strong'
                )}
              >
                <span className="text-xs font-semibold text-fg sm:text-[13px]">{tok}</span>
                <span
                  className={cn(
                    'mt-1.5 font-mono text-[10px] tabular-nums',
                    isFocus
                      ? 'text-indigo-300'
                      : w > 0.3
                      ? 'text-cyan-400'
                      : 'text-fg-soft'
                  )}
                >
                  {isFocus ? 'QUERY' : `${Math.round(w * 100)}%`}
                </span>
                {/* Mini bottom heat bar */}
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-line">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400"
                    animate={{ width: `${isFocus ? 100 : Math.max(8, w * 100)}%` }}
                    transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Caption */}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-fg-muted">
        <span className="leading-relaxed">{preset.note}</span>
        <button
          type="button"
          onClick={() => setAuto((v) => !v)}
          className="shrink-0 rounded-md border border-line px-2 py-0.5 font-mono text-[10px] text-fg-soft transition hover:border-line-strong hover:text-fg"
        >
          {auto ? 'PAUSE' : 'AUTO'}
        </button>
      </div>
    </div>
  );
}
