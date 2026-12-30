import { motion } from 'framer-motion';

export function RagMiniPreview() {
  const docs = [
    { x: 52, y: 24, hit: true },
    { x: 78, y: 40, hit: true },
    { x: 118, y: 22, hit: false },
    { x: 152, y: 58, hit: false },
    { x: 40, y: 74, hit: false },
    { x: 102, y: 82, hit: false },
    { x: 175, y: 28, hit: false },
    { x: 205, y: 70, hit: false },
    { x: 64, y: 54, hit: true },
  ];
  const q = { x: 62, y: 38 };

  return (
    <div className="relative h-32 w-full overflow-hidden rounded-xl border border-line bg-[#090b13]/90">
      <svg viewBox="0 0 240 104" className="h-full w-full">
        {/* Expanding radar ring */}
        <motion.circle
          cx={q.x}
          cy={q.y}
          r={12}
          fill="rgba(99, 102, 241, 0.08)"
          stroke="rgba(129, 140, 248, 0.45)"
          strokeWidth="1"
          animate={{ r: [10, 42, 42], opacity: [0.9, 0.25, 0] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeOut' }}
        />
        {/* Links from query to top-K docs */}
        {docs
          .filter((d) => d.hit)
          .map((d, i) => (
            <motion.line
              key={i}
              x1={q.x}
              y1={q.y}
              x2={d.x}
              y2={d.y}
              stroke="#38bdf8"
              strokeWidth="1.5"
              strokeOpacity="0.8"
              className="animate-flow-dash"
            />
          ))}
        {/* Beam from retrieved cluster to LLM output box */}
        <path
          d="M 78 40 C 128 40, 148 52, 188 52"
          fill="none"
          stroke="url(#ragGrad)"
          strokeWidth="1.8"
          className="animate-flow-dash"
        />
        <defs>
          <linearGradient id="ragGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
        {/* Vector dots */}
        {docs.map((d, i) => (
          <circle
            key={i}
            cx={d.x}
            cy={d.y}
            r={d.hit ? 4 : 2.6}
            fill={d.hit ? '#38bdf8' : 'rgba(161,161,170,0.4)'}
          />
        ))}
        {/* Query dot */}
        <circle cx={q.x} cy={q.y} r={5} fill="#818cf8" />
        {/* Output pill */}
        <rect x="182" y="38" width="44" height="28" rx="7" fill="rgba(16,185,129,0.16)" stroke="#34d399" strokeWidth="1" />
        <text x="204" y="55" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontFamily="monospace" fontWeight="700">
          LLM
        </text>
      </svg>
    </div>
  );
}

export function TokenMiniPreview() {
  const pills = [
    { t: 'RAG', c: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30', id: '18421' },
    { t: '让', c: 'bg-sky-500/20 text-sky-300 border-sky-400/30', id: '9024' },
    { t: '模型', c: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30', id: '44120' },
    { t: '更', c: 'bg-amber-500/20 text-amber-300 border-amber-400/30', id: '3318' },
    { t: '懂', c: 'bg-pink-500/20 text-pink-300 border-pink-400/30', id: '51907' },
    { t: '你', c: 'bg-violet-500/20 text-violet-300 border-violet-400/30', id: '2176' },
  ];

  return (
    <div className="flex h-32 w-full flex-col justify-between rounded-xl border border-line bg-[#090b13]/90 p-3">
      <div className="flex flex-wrap gap-1.5">
        {pills.map((p, idx) => (
          <motion.div
            key={p.t}
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: idx * 0.18, ease: 'easeInOut' }}
            className={`inline-flex flex-col items-center rounded-md border px-2 py-1 ${p.c}`}
          >
            <span className="text-[11px] font-semibold leading-none">{p.t}</span>
            <span className="mt-0.5 font-mono text-[8px] opacity-70">#{p.id}</span>
          </motion.div>
        ))}
      </div>
      <div className="space-y-1">
        <div className="flex justify-between font-mono text-[9px] text-zinc-400">
          <span>context window</span>
          <span className="text-emerald-400">6 / 128k tokens</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400"
            animate={{ width: ['18%', '56%', '34%'] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      </div>
    </div>
  );
}

export function McpMiniPreview() {
  return (
    <div className="relative h-32 w-full overflow-hidden rounded-xl border border-line bg-[#090b13]/90">
      <svg viewBox="0 0 240 104" className="h-full w-full">
        {/* Curves from Host to 3 MCP servers */}
        <path d="M 58 52 C 102 52, 118 22, 166 22" fill="none" stroke="rgba(251,146,60,0.6)" strokeWidth="1.5" className="animate-flow-dash" />
        <path d="M 58 52 L 166 52" fill="none" stroke="rgba(56,189,248,0.65)" strokeWidth="1.5" className="animate-flow-dash" />
        <path d="M 58 52 C 102 52, 118 82, 166 82" fill="none" stroke="rgba(52,211,153,0.6)" strokeWidth="1.5" className="animate-flow-dash" />

        {/* Host node */}
        <rect x="14" y="34" width="44" height="36" rx="9" fill="rgba(129,140,248,0.18)" stroke="#818cf8" strokeWidth="1.2" />
        <text x="36" y="55" textAnchor="middle" fill="#c7d2fe" fontSize="9" fontFamily="monospace" fontWeight="700">HOST</text>

        {/* MCP Hub badge */}
        <rect x="92" y="42" width="38" height="20" rx="10" fill="#0f172a" stroke="rgba(255,255,255,0.22)" />
        <text x="111" y="55" textAnchor="middle" fill="#e4e4e7" fontSize="8" fontFamily="monospace" fontWeight="700">MCP</text>

        {/* Servers */}
        {[
          { y: 12, label: 'FS', stroke: '#fb923c', fill: 'rgba(251,146,60,0.16)', text: '#fdba74' },
          { y: 42, label: 'WEB', stroke: '#38bdf8', fill: 'rgba(56,189,248,0.16)', text: '#7dd3fc' },
          { y: 72, label: 'SQL', stroke: '#34d399', fill: 'rgba(52,211,153,0.16)', text: '#6ee7b7' },
        ].map((s) => (
          <g key={s.label}>
            <rect x="166" y={s.y} width="56" height="20" rx="6" fill={s.fill} stroke={s.stroke} strokeWidth="1" />
            <text x="194" y={s.y + 13} textAnchor="middle" fill={s.text} fontSize="8.5" fontFamily="monospace" fontWeight="700">
              {s.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
