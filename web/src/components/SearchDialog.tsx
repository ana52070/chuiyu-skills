import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
      setTimeout(() => inputRef.current?.focus(), 25);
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
        hasDemo: Boolean(t.demo_html.trim()) || ['rag', 'token', 'mcp'].includes(t.slug),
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

  const pick = (hit: SearchHit) => {
    onSelect({ type: hit.type, slug: hit.slug });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-line-strong bg-bg-elevated text-fg shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
              <Search className="size-4 shrink-0 text-fg-soft" />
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
                className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-soft"
              />
              <kbd className="rounded-md border border-line bg-bg-subtle px-1.5 py-0.5 text-[10px] font-medium text-fg-soft">
                ESC
              </kbd>
            </div>

            <div className="lab-scroll max-h-[380px] overflow-y-auto p-2">
              {hits.length === 0 ? (
                <div className="py-12 text-center text-sm text-fg-soft">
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
                          'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition',
                          active ? 'bg-indigo-500/15 text-fg' : 'text-fg-muted hover:bg-bg-subtle'
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs',
                            hit.type === 'term'
                              ? 'border-indigo-400/30 bg-indigo-500/10 text-indigo-400'
                              : 'border-line bg-bg-subtle text-fg-soft'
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
                            <span className="truncate text-sm font-semibold text-fg">{hit.title}</span>
                            {hit.hasDemo && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                                <Sparkles className="size-2.5" />
                                交互
                              </span>
                            )}
                            <span className="ml-auto shrink-0 text-[11px] text-fg-soft">{hit.meta}</span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs text-fg-soft">{hit.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-line bg-bg-subtle/60 px-4 py-2 text-[11px] text-fg-soft">
              <span>{hits.length} 条结果</span>
              <span className="inline-flex items-center gap-1">
                按 <CornerDownLeft className="size-3" /> 打开
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
