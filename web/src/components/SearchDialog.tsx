import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CornerDownLeft, Search, Sparkles, Wrench } from 'lucide-react';
import { cn, STATUS_META, type Skill, type Term } from '../lib/types';

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
  skills: Skill[];
  terms: Term[];
  onSelect: (route: { type: 'skill' | 'term'; slug: string }) => void;
}

interface SearchHit {
  type: 'skill' | 'term';
  slug: string;
  title: string;
  subtitle: string;
  meta: string;
  hasDemo?: boolean;
}

export function SearchDialog({ open, onClose, skills, terms, onSelect }: SearchDialogProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const matchedTerms: SearchHit[] = terms
      .filter(
        (t) =>
          !q ||
          t.term.toLowerCase().includes(q) ||
          t.en_term.toLowerCase().includes(q) ||
          t.slug.toLowerCase().includes(q) ||
          t.plain_explanation.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      )
      .map((t) => ({
        type: 'term',
        slug: t.slug,
        title: t.term,
        subtitle: t.plain_explanation || t.en_term,
        meta: t.category,
        hasDemo: Boolean(t.demo_html.trim()),
      }));

    const matchedSkills: SearchHit[] = skills
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.slug.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.tags.some((tag) => tag.toLowerCase().includes(q))
      )
      .map((s) => ({
        type: 'skill',
        slug: s.slug,
        title: s.name,
        subtitle: s.summary,
        meta: STATUS_META[s.status].label,
      }));

    return [...matchedTerms, ...matchedSkills];
  }, [query, skills, terms]);

  useEffect(() => {
    if (activeIndex >= hits.length) setActiveIndex(0);
  }, [hits.length, activeIndex]);

  if (!open) return null;

  const pick = (hit: SearchHit) => {
    onSelect({ type: hit.type, slug: hit.slug });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="搜索知识库"
        className="w-full max-w-xl overflow-hidden rounded-xl border border-fd-border bg-fd-popover text-fd-popover-foreground shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-fd-border px-4 py-3">
          <Search className="size-4 shrink-0 text-fd-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, Math.max(0, hits.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && hits[activeIndex]) {
                e.preventDefault();
                pick(hits[activeIndex]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="搜索技术术语、Skills、白话解释或标签..."
            className="w-full bg-transparent text-sm text-fd-foreground outline-none placeholder:text-fd-muted-foreground"
          />
          <kbd className="hidden rounded border border-fd-border bg-fd-muted px-1.5 py-0.5 text-[10px] font-medium text-fd-muted-foreground sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="fd-scroll max-h-[380px] overflow-y-auto p-2">
          {hits.length === 0 ? (
            <div className="py-12 text-center text-sm text-fd-muted-foreground">
              没有找到与 “{query}” 匹配的内容
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              {hits.map((hit, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={`${hit.type}-${hit.slug}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => pick(hit)}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition',
                      active
                        ? 'bg-fd-accent text-fd-accent-foreground'
                        : 'text-fd-foreground hover:bg-fd-accent/60'
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md border text-xs',
                        hit.type === 'term'
                          ? 'border-fd-primary/30 bg-fd-primary/10 text-fd-primary'
                          : 'border-fd-border bg-fd-muted text-fd-muted-foreground'
                      )}
                    >
                      {hit.type === 'term' ? (
                        <BookOpen className="size-3.5" />
                      ) : (
                        <Wrench className="size-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{hit.title}</span>
                        {hit.hasDemo && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                            <Sparkles className="size-2.5" />
                            动画
                          </span>
                        )}
                        <span className="ml-auto shrink-0 text-[11px] text-fd-muted-foreground">
                          {hit.meta}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-fd-muted-foreground">
                        {hit.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-fd-border bg-fd-muted/30 px-4 py-2 text-[11px] text-fd-muted-foreground">
          <span>{hits.length} 条结果</span>
          <span className="inline-flex items-center gap-1">
            按 <CornerDownLeft className="size-3" /> 打开
          </span>
        </div>
      </div>
    </div>
  );
}
