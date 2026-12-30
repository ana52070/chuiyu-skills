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
      <div className="overflow-hidden rounded-xl border border-fd-border bg-fd-card shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-fd-border bg-fd-muted/40 px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs font-medium text-fd-foreground">
            <span className="inline-flex size-5 items-center justify-center rounded-md bg-fd-primary/10 text-fd-primary">
              <Play className="size-3 fill-current" />
            </span>
            <span>交互动画演示</span>
            <span className="hidden items-center gap-1 rounded-full border border-fd-border bg-fd-background px-2 py-0.5 text-[11px] font-normal text-fd-muted-foreground sm:inline-flex">
              <ShieldCheck className="size-3 text-emerald-500" />
              沙箱隔离
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex items-center gap-1 rounded-md border border-transparent px-2 py-1 text-xs font-medium text-fd-muted-foreground transition hover:border-fd-border hover:bg-fd-accent hover:text-fd-foreground"
            >
              <RotateCcw className="size-3.5" />
              重播
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-transparent px-2 py-1 text-xs font-medium text-fd-muted-foreground transition hover:border-fd-border hover:bg-fd-accent hover:text-fd-foreground"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullscreen(false);
          }}
        >
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-fd-border bg-fd-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-fd-border px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Play className="size-4 text-fd-primary" />
                <span>{title} · 全屏交互演示</span>
              </div>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                aria-label="关闭全屏"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-fd-border text-fd-muted-foreground transition hover:bg-fd-accent hover:text-fd-foreground"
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
