import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Gauge, Layers } from 'lucide-react';
import { cn } from '../../lib/types';

const PRESETS = [
  { label: '中文解释', text: '大模型其实是在预测下一个最有概率的词元，并把上下文窗口当成短期记忆。' },
  { label: '英文等价', text: 'LLMs predict the next most probable token using the context window as short-term memory.' },
  { label: '中英混合', text: 'RAG + MCP 让 Agent 不仅能查知识库，还能安全调用 tools/call。' },
];

const WINDOWS = [
  { label: '8K', value: 8192 },
  { label: '32K', value: 32768 },
  { label: '128K', value: 128000 },
  { label: '200K', value: 200000 },
];

const TOKEN_COLORS = [
  'border-indigo-400/35 bg-indigo-500/15 text-indigo-200',
  'border-sky-400/35 bg-sky-500/15 text-sky-200',
  'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  'border-amber-400/35 bg-amber-500/15 text-amber-200',
  'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-200',
  'border-rose-400/35 bg-rose-500/15 text-rose-200',
];

const COMMON_ZH = ['大模型', '上下文', '窗口', '记忆', '知识库', '安全', '调用', '预测', '下一个', '其实', '词元', '概率', '短期'];

function tokenize(text: string): { text: string; id: number }[] {
  const out: { text: string; id: number }[] = [];
  const hash = (s: string) => {
    let h = 2137;
    for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) % 95000;
    return h + 1200;
  };
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[A-Za-z0-9_]/.test(ch)) {
      let j = i;
      while (j < text.length && /[A-Za-z0-9_]/.test(text[j]) && j - i < 6) j++;
      const seg = text.slice(i, j);
      out.push({ text: seg, id: hash(seg) });
      i = j;
      continue;
    }
    let matched = '';
    for (const w of COMMON_ZH) {
      if (text.startsWith(w, i) && w.length > matched.length) matched = w;
    }
    if (matched) {
      out.push({ text: matched, id: hash(matched) });
      i += matched.length;
      continue;
    }
    out.push({ text: ch, id: hash(ch) });
    i++;
  }
  return out;
}

export function TokenSimulator() {
  const [text, setText] = useState(PRESETS[2].text);
  const [winIdx, setWinIdx] = useState(2);
  const [repeatDocs, setRepeatDocs] = useState(120);

  const tokens = useMemo(() => tokenize(text), [text]);
  const windowSize = WINDOWS[winIdx].value;
  const simulatedTotal = tokens.length * repeatDocs;
  const fillPct = Math.min(100, (simulatedTotal / windowSize) * 100);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-[#0a0c14] text-zinc-100 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setText(p.text)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition',
                text === p.text
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-zinc-200'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="font-mono text-xs text-zinc-400">
          教学级 BPE 近似模拟
        </div>
      </div>

      <div className="space-y-4 p-5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="输入任意中英文句子实时观察切分..."
          className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400/70 focus:ring-2 focus:ring-sky-500/20"
        />

        {/* Animated Token Stream */}
        <div className="min-h-[96px] rounded-xl border border-white/10 bg-[#06070c] p-3.5">
          <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="size-3 text-sky-400" />
              TOKEN STREAM
            </span>
            <span>{text.length} 字符 → <strong className="text-sky-300">{tokens.length}</strong> tokens</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tokens.map((tok, i) => (
              <motion.span
                key={`${i}-${tok.text}`}
                layout
                initial={{ opacity: 0, scale: 0.85, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(i * 0.015, 0.25) }}
                className={cn(
                  'inline-flex flex-col items-center rounded-lg border px-2.5 py-1.5',
                  TOKEN_COLORS[i % TOKEN_COLORS.length]
                )}
              >
                <span className="text-xs font-semibold leading-none">{tok.text}</span>
                <span className="mt-1 font-mono text-[9px] opacity-65">#{tok.id}</span>
              </motion.span>
            ))}
          </div>
        </div>

        {/* Context Window Pressure Gauge */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
              <Gauge className="size-3.5 text-emerald-400" />
              上下文窗口压力测试
            </span>
            <div className="flex gap-1">
              {WINDOWS.map((w, i) => (
                <button
                  key={w.label}
                  type="button"
                  onClick={() => setWinIdx(i)}
                  className={cn(
                    'rounded-md border px-2 py-0.5 font-mono text-[11px] transition',
                    winIdx === i
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3 text-xs text-zinc-400">
            <span>塞入 {repeatDocs} 段同样长度的对话/日志：</span>
            <input
              type="range"
              min={1}
              max={1000}
              value={repeatDocs}
              onChange={(e) => setRepeatDocs(Number(e.target.value))}
              className="flex-1 accent-emerald-400"
            />
            <span className="w-24 text-right font-mono text-zinc-200">
              {simulatedTotal.toLocaleString()} tok
            </span>
          </div>

          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/10">
            <motion.div
              className={cn(
                'h-full rounded-full transition-colors',
                fillPct > 85
                  ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                  : fillPct > 55
                  ? 'bg-gradient-to-r from-sky-400 to-amber-400'
                  : 'bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400'
              )}
              animate={{ width: `${Math.max(2, fillPct)}%` }}
              transition={{ type: 'spring', stiffness: 180, damping: 24 }}
            />
          </div>
          <div className="mt-2 flex justify-between font-mono text-[11px]">
            <span className={fillPct >= 100 ? 'text-rose-400' : 'text-zinc-400'}>
              {fillPct >= 100
                ? '⚠ 已超出窗口上限！早期内容会被截断丢弃'
                : `已占用 ${fillPct.toFixed(1)}% 窗口容量`}
            </span>
            <span className="text-zinc-500">{WINDOWS[winIdx].label} limit</span>
          </div>
        </div>
      </div>
    </div>
  );
}
