import { useState } from 'react';
import { Maximize2, Play, RotateCcw, ShieldCheck, X } from 'lucide-react';

interface DemoPlaygroundProps {
  title: string;
  html: string;
}

export function DemoPlayground({ title, html }: DemoPlaygroundProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-line bg-[#0a0c14] shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <span className="inline-flex size-5 items-center justify-center rounded-md bg-indigo-500/20 text-indigo-300">
              <Play className="size-3 fill-current" />
            </span>
            <span>沙箱交互演示</span>
            <span className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-normal text-zinc-400 sm:inline-flex">
              <ShieldCheck className="size-3 text-emerald-400" />
              allow-scripts 隔离
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="size-3.5" />
              重播
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <Maximize2 className="size-3.5" />
              全屏
            </button>
          </div>
        </div>
        <iframe
          key={reloadKey}
          srcDoc={html}
          sandbox="allow-scripts"
          title={`${title} 交互动画`}
          className="block h-[400px] w-full border-0 bg-white"
        />
      </div>

      {fullscreen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullscreen(false);
          }}
        >
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-[#0a0c14] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
              <span className="text-sm font-semibold">{title} · 全屏交互演示</span>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                aria-label="关闭全屏"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-white/15 text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
            <iframe
              srcDoc={html}
              sandbox="allow-scripts"
              title={`${title} 全屏交互动画`}
              className="h-full w-full flex-1 border-0 bg-white"
            />
          </div>
        </div>
      )}
    </>
  );
}
