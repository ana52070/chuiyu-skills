import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Database, Search, Sparkles } from 'lucide-react';
import { cn } from '../../lib/types';

interface CorpusDoc {
  id: string;
  label: string;
  snippet: string;
  x: number;
  y: number;
  cluster: 'finance' | 'deploy' | 'code';
}

const CORPUS: CorpusDoc[] = [
  { id: 'd1', label: '差旅报销规范 v3', snippet: '工作日出差餐补上限 100 元/人/天，需附电子发票。', x: 18, y: 20, cluster: 'finance' },
  { id: 'd2', label: '发票抬头说明', snippet: '开具增值税电子普通发票时需填写完整税号。', x: 40, y: 40, cluster: 'finance' },
  { id: 'd3', label: '年度预算审批流', snippet: '超过 5000 元支出需经部门负责人二级审批。', x: 16, y: 54, cluster: 'finance' },
  { id: 'd4', label: 'Caddy 反代配置', snippet: '使用 handle_path /ai/* 将流量转发到 127.0.0.1:8090。', x: 76, y: 18, cluster: 'deploy' },
  { id: 'd5', label: 'Docker 持久化卷', snippet: 'SQLite 数据库需挂载到宿主机 ./data 防止重建丢失。', x: 84, y: 44, cluster: 'deploy' },
  { id: 'd6', label: 'TLS 证书自动续期', snippet: 'Caddy 在独立域名下会自动申请与续期 Let’s Encrypt 证书。', x: 60, y: 36, cluster: 'deploy' },
  { id: 'd7', label: 'Python asyncio 指南', snippet: 'I/O 密集型任务使用 async/await 与 asyncio.gather 并发。', x: 44, y: 72, cluster: 'code' },
  { id: 'd8', label: 'FastAPI 依赖注入', snippet: '通过 Depends() 复用鉴权与数据库连接逻辑。', x: 68, y: 82, cluster: 'code' },
  { id: 'd9', label: 'SQLite WAL 模式', snippet: '启用 PRAGMA journal_mode=WAL 提升读写并发稳定性。', x: 26, y: 84, cluster: 'code' },
];

const QUERIES = [
  {
    id: 'q1',
    text: '出差餐补上限是多少？要发票吗？',
    x: 29,
    y: 34,
    answer: '根据《差旅报销规范 v3》：工作日出差餐补上限为 100 元/人/天，且需附电子发票（抬头说明见引用 #2）。',
  },
  {
    id: 'q2',
    text: '怎么把容器安全挂到 /ai/ 子路径？',
    x: 74,
    y: 31,
    answer: '建议用 Caddy handle_path /ai/* 反代到本机 127.0.0.1:8090，同时把 SQLite 数据目录挂载为持久化卷（见引用 #1、#2）。',
  },
  {
    id: 'q3',
    text: 'FastAPI 怎么提高并发读写体验？',
    x: 49,
    y: 80,
    answer: 'I/O 任务使用 async/await 配合 Depends() 复用资源，并开启 SQLite WAL 模式减少读写锁冲突（见引用 #1–#3）。',
  },
];

const CLUSTER_COLORS = {
  finance: '#f59e0b',
  deploy: '#38bdf8',
  code: '#a78bfa',
};

export function RagSimulator() {
  const [queryIdx, setQueryIdx] = useState(0);
  const [topK, setTopK] = useState(2);
  const [typed, setTyped] = useState('');

  const query = QUERIES[queryIdx];

  const ranked = useMemo(() => {
    return CORPUS.map((doc) => {
      const dist = Math.hypot(doc.x - query.x, doc.y - query.y);
      const score = Math.max(0.18, Math.min(0.98, 1 - dist / 90));
      return { ...doc, dist, score };
    }).sort((a, b) => b.score - a.score);
  }, [query]);

  const hits = ranked.slice(0, topK);
  const hitIds = new Set(hits.map((h) => h.id));

  useEffect(() => {
    setTyped('');
    let i = 0;
    const timer = setInterval(() => {
      i += 2;
      setTyped(query.answer.slice(0, i));
      if (i >= query.answer.length) clearInterval(timer);
    }, 24);
    return () => clearInterval(timer);
  }, [query.answer, topK]);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-[#0a0c14] text-zinc-100 shadow-2xl">
      {/* Top control bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {QUERIES.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setQueryIdx(i)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition',
                queryIdx === i
                  ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-zinc-200'
              )}
            >
              提问 {i + 1}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="font-mono">Top-K = {topK}</span>
          <input
            type="range"
            min={1}
            max={4}
            value={topK}
            onChange={(e) => setTopK(Number(e.target.value))}
            className="w-20 accent-indigo-400"
          />
        </div>
      </div>

      {/* Main split */}
      <div className="grid gap-0 lg:grid-cols-12">
        {/* Left: 2D Vector Space */}
        <div className="relative border-b border-white/10 p-4 lg:col-span-7 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Search className="size-3 text-sky-400" />
              2D Semantic Vector Space
            </span>
            <span>点击「提问 1/2/3」或拖动 Top-K</span>
          </div>
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/10 bg-[#06070c]">
            <svg viewBox="0 0 100 100" className="h-full w-full">
              {/* Subtle grid */}
              {[20, 40, 60, 80].map((v) => (
                <g key={v} stroke="rgba(255,255,255,0.05)" strokeWidth="0.3">
                  <line x1={v} y1="0" x2={v} y2="100" />
                  <line x1="0" y1={v} x2="100" y2={v} />
                </g>
              ))}

              {/* Radar scan circle centered on query */}
              <motion.circle
                key={`${query.id}-${topK}`}
                cx={query.x}
                cy={query.y}
                r={hits[hits.length - 1].dist + 3}
                fill="rgba(99, 102, 241, 0.08)"
                stroke="rgba(129, 140, 248, 0.45)"
                strokeWidth="0.5"
                strokeDasharray="2 2"
                initial={{ r: 2, opacity: 0.9 }}
                animate={{ r: hits[hits.length - 1].dist + 3, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              />

              {/* Match lines */}
              {hits.map((h) => (
                <motion.line
                  key={`line-${query.id}-${h.id}`}
                  x1={query.x}
                  y1={query.y}
                  x2={h.x}
                  y2={h.y}
                  stroke="#38bdf8"
                  strokeWidth="0.65"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.85 }}
                  transition={{ duration: 0.4 }}
                />
              ))}

              {/* Document dots */}
              {CORPUS.map((doc) => {
                const isHit = hitIds.has(doc.id);
                return (
                  <g key={doc.id}>
                    {isHit && (
                      <circle
                        cx={doc.x}
                        cy={doc.y}
                        r={3.8}
                        fill="rgba(56,189,248,0.22)"
                      />
                    )}
                    <circle
                      cx={doc.x}
                      cy={doc.y}
                      r={isHit ? 2.1 : 1.4}
                      fill={isHit ? '#38bdf8' : CLUSTER_COLORS[doc.cluster]}
                      opacity={isHit ? 1 : 0.48}
                    />
                    <text
                      x={doc.x}
                      y={doc.y < 24 ? doc.y - 3.6 : doc.y + 5.2}
                      textAnchor="middle"
                      fontSize="2.7"
                      fill={isHit ? '#e0f2fe' : 'rgba(161,161,170,0.62)'}
                      style={{ paintOrder: 'stroke', stroke: '#06070c', strokeWidth: 1.4 }}
                    >
                      {doc.label}
                    </text>
                  </g>
                );
              })}

              {/* Query marker */}
              <motion.g
                animate={{ x: query.x, y: query.y }}
                transition={{ type: 'spring', stiffness: 180, damping: 20 }}
              >
                <circle r="3.4" fill="rgba(129,140,248,0.3)" />
                <circle r="1.9" fill="#818cf8" stroke="#fff" strokeWidth="0.5" />
                <text
                  y="-4.5"
                  textAnchor="middle"
                  fontSize="3.1"
                  fill="#c7d2fe"
                  fontWeight="700"
                  style={{ paintOrder: 'stroke', stroke: '#06070c', strokeWidth: 1.5 }}
                >
                  QUERY
                </text>
              </motion.g>
            </svg>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber-400" /> 财务制度
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-sky-400" /> 部署运维
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-violet-400" /> 开发文档
            </span>
          </div>
        </div>

        {/* Right: Retrieval + Generation Pipeline */}
        <div className="flex flex-col gap-3 p-4 lg:col-span-5">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-300">
              1 · 当前提问
            </div>
            <div className="mt-1 text-sm font-medium text-white">{query.text}</div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-sky-300">
              <Database className="size-3" />
              2 · 向量命中片段（余弦相似度）
            </div>
            <div className="space-y-2">
              {hits.map((h, i) => (
                <div key={h.id} className="rounded-lg border border-sky-400/20 bg-sky-500/10 p-2">
                  <div className="flex items-center justify-between text-xs font-medium text-sky-100">
                    <span>#{i + 1} {h.label}</span>
                    <span className="font-mono text-[11px] text-sky-300">
                      {(h.score * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">{h.snippet}</p>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      className="h-full rounded-full bg-sky-400"
                      initial={{ width: 0 }}
                      animate={{ width: `${h.score * 100}%` }}
                      transition={{ duration: 0.4 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-auto rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-emerald-300">
              <Sparkles className="size-3" />
              3 · LLM 有据可依生成
            </div>
            <p className="text-xs leading-relaxed text-emerald-50">
              {typed}
              {typed.length < query.answer.length && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-emerald-300 align-middle" />
              )}
            </p>
            {typed.length >= query.answer.length && (
              <div className="mt-2 inline-flex items-center gap-1 text-[10px] text-emerald-300">
                <CheckCircle2 className="size-3" />
                已引用 {hits.length} 条真实知识片段，显著降低幻觉
                <ArrowRight className="size-3 opacity-60" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
