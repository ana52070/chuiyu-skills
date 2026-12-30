import { useState } from 'react';
import { motion } from 'framer-motion';
import { Database, FolderCode, Globe, Send, ShieldCheck, Zap } from 'lucide-react';
import { cn } from '../../lib/types';

interface ServerSpec {
  id: 'fs' | 'browser' | 'db' | 'api';
  name: string;
  desc: string;
  color: string;
  y: number;
  icon: typeof FolderCode;
  req: string;
  res: string;
  securityNote: string;
}

const SERVERS: ServerSpec[] = [
  {
    id: 'fs',
    name: '文件系统 Server',
    desc: '读写代码与笔记',
    color: '#fb923c',
    y: 44,
    icon: FolderCode,
    req: '{\n  "jsonrpc": "2.0",\n  "method": "tools/call",\n  "params": { "name": "read_file", "arguments": { "path": "README.md" } }\n}',
    res: '{\n  "result": { "content": [{ "type": "text", "text": "# AI_with_me\\n个人知识库..." }] }\n}',
    securityNote: '仅开放白名单工作目录，阻止越权读取系统私钥。',
  },
  {
    id: 'browser',
    name: '浏览器 Server',
    desc: '查看页面与操作',
    color: '#38bdf8',
    y: 112,
    icon: Globe,
    req: '{\n  "jsonrpc": "2.0",\n  "method": "tools/call",\n  "params": { "name": "browser_snapshot", "arguments": { "tabId": "t1" } }\n}',
    res: '{\n  "result": { "elements": ["搜索栏", "术语实验室", "管理解锁"] }\n}',
    securityNote: '基于用户授权的共享标签页运行，不私自抓 cookie。',
  },
  {
    id: 'db',
    name: '数据库 Server',
    desc: '安全查询与统计',
    color: '#34d399',
    y: 180,
    icon: Database,
    req: '{\n  "jsonrpc": "2.0",\n  "method": "tools/call",\n  "params": { "name": "query", "arguments": { "sql": "SELECT COUNT(*) FROM terms" } }\n}',
    res: '{\n  "result": { "rows": [{ "count": 3 }] }\n}',
    securityNote: '数据库密码严格留在 Server 侧，模型永远看不到凭据。',
  },
  {
    id: 'api',
    name: '知识库 API Server',
    desc: '自动沉淀新条目',
    color: '#a78bfa',
    y: 248,
    icon: Zap,
    req: '{\n  "jsonrpc": "2.0",\n  "method": "tools/call",\n  "params": { "name": "upsert_term", "arguments": { "slug": "lora", "term": "LoRA" } }\n}',
    res: '{\n  "result": { "status": "created", "url": "/ai/#/terms/lora" }\n}',
    securityNote: '通过 Bearer Token 鉴权写入，支持随时吊销和轮换。',
  },
];

export function McpSimulator() {
  const [activeId, setActiveId] = useState<ServerSpec['id']>('fs');
  const [pulseCount, setPulseCount] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'request' | 'response'>('idle');

  const active = SERVERS.find((s) => s.id === activeId)!;

  const fire = (id: ServerSpec['id']) => {
    setActiveId(id);
    setPulseCount((c) => c + 1);
    setPhase('request');
    setTimeout(() => setPhase('response'), 620);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-[#0a0c14] text-zinc-100 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-3">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-zinc-300">
          <span className="size-2 rounded-full bg-emerald-400" />
          点击任意 MCP Server 触发一次完整 JSON-RPC 往返
        </span>
        <button
          type="button"
          onClick={() => fire(activeId)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400"
        >
          <Send className="size-3" />
          发送工具调用
        </button>
      </div>

      <div className="grid gap-0 lg:grid-cols-12">
        {/* Left: Bezier Topology */}
        <div className="border-b border-white/10 p-4 lg:col-span-7 lg:border-b-0 lg:border-r">
          <svg viewBox="0 0 540 296" className="h-auto w-full">
            <defs>
              <filter id="glow">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Curved pipes Host -> Hub -> Server */}
            {SERVERS.map((s) => {
              const isAct = s.id === activeId;
              const d = `M 250 148 C 300 148, 305 ${s.y}, 356 ${s.y}`;
              return (
                <g key={s.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={isAct ? s.color : 'rgba(255,255,255,0.12)'}
                    strokeWidth={isAct ? 2.4 : 1.2}
                    strokeOpacity={isAct ? 0.9 : 1}
                    className={isAct ? 'animate-flow-dash' : undefined}
                  />
                  {isAct && phase !== 'idle' && (
                    <motion.circle
                      key={`pkt-${pulseCount}-${phase}`}
                      r={5}
                      fill={phase === 'request' ? '#38bdf8' : '#34d399'}
                      filter="url(#glow)"
                      initial={{ offsetDistance: phase === 'request' ? '0%' : '100%' }}
                      animate={{ offsetDistance: phase === 'request' ? '100%' : '0%' }}
                      transition={{ duration: 0.58, ease: 'easeInOut' }}
                      style={{ offsetPath: `path('${d}')` }}
                    />
                  )}
                </g>
              );
            })}

            {/* Host -> MCP Hub pipe */}
            <path d="M 134 148 L 194 148" fill="none" stroke="#818cf8" strokeWidth="2.5" className="animate-flow-dash" />

            {/* AI Agent Host */}
            <rect x="16" y="102" width="118" height="92" rx="16" fill="rgba(99,102,241,0.16)" stroke="#818cf8" strokeWidth="1.5" />
            <text x="75" y="140" textAnchor="middle" fill="#e0e7ff" fontSize="13" fontWeight="700">AI Agent</text>
            <text x="75" y="158" textAnchor="middle" fill="#a5b4fc" fontSize="10" fontFamily="monospace">HOST CLIENT</text>
            <text x="75" y="176" textAnchor="middle" fill="#94a3b8" fontSize="9">Claude / Codex</text>

            {/* MCP Protocol Hub */}
            <rect x="194" y="116" width="58" height="64" rx="14" fill="#11131e" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <text x="223" y="145" textAnchor="middle" fill="#fafafa" fontSize="11" fontFamily="monospace" fontWeight="700">MCP</text>
            <text x="223" y="162" textAnchor="middle" fill="#38bdf8" fontSize="8" fontFamily="monospace">USB-C</text>

            {/* Clickable Servers */}
            {SERVERS.map((s) => {
              const isAct = s.id === activeId;
              return (
                <g
                  key={`node-${s.id}`}
                  onClick={() => fire(s.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x="356"
                    y={s.y - 24}
                    width="168"
                    height="48"
                    rx="12"
                    fill={isAct ? `${s.color}22` : 'rgba(255,255,255,0.03)'}
                    stroke={isAct ? s.color : 'rgba(255,255,255,0.12)'}
                    strokeWidth={isAct ? 1.8 : 1}
                  />
                  <circle cx="378" cy={s.y} r="5" fill={s.color} />
                  <text x="392" y={s.y - 3} fill={isAct ? '#fff' : '#d4d4d8'} fontSize="11.5" fontWeight="600">
                    {s.name}
                  </text>
                  <text x="392" y={s.y + 13} fill="#a1a1aa" fontSize="9.5">
                    {s.desc}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: JSON-RPC Frame Inspector */}
        <div className="flex flex-col gap-3 p-4 lg:col-span-5">
          <div className="rounded-xl border border-sky-400/25 bg-sky-500/5 p-3">
            <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
              → Request（Host → {active.name}）
            </div>
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-sky-100">
              {active.req}
            </pre>
          </div>
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/5 p-3">
            <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              ← Response（Server → Host）
            </div>
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-100">
              {active.res}
            </pre>
          </div>
          <div className="mt-auto flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-zinc-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
            <span>{active.securityNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
