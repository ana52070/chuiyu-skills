import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Home,
  Info,
  Lock,
  Menu,
  Moon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { api, getToken } from './lib/api';
import {
  cn,
  extractToc,
  formatDate,
  STATUS_META,
  type Skill,
  type SkillStatus,
  type Stats,
  type Term,
} from './lib/types';
import { MarkdownView } from './components/MarkdownView';
import { DemoPlayground } from './components/DemoPlayground';
import { SearchDialog } from './components/SearchDialog';
import { AuthModal } from './components/AuthModal';
import { EditorModal } from './components/EditorModal';

type Route =
  | { view: 'home' }
  | { view: 'skills' }
  | { view: 'terms' }
  | { view: 'skill'; slug: string }
  | { view: 'term'; slug: string };

function parseHashRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { view: 'home' };
  const parts = hash.split('/').filter(Boolean);
  if (parts[0] === 'skills' && parts[1]) return { view: 'skill', slug: decodeURIComponent(parts[1]) };
  if (parts[0] === 'skills') return { view: 'skills' };
  if (parts[0] === 'terms' && parts[1]) return { view: 'term', slug: decodeURIComponent(parts[1]) };
  if (parts[0] === 'terms') return { view: 'terms' };
  return { view: 'home' };
}

function routeToHash(r: Route): string {
  switch (r.view) {
    case 'home': return '#/';
    case 'skills': return '#/skills';
    case 'terms': return '#/terms';
    case 'skill': return `#/skills/${encodeURIComponent(r.slug)}`;
    case 'term': return `#/terms/${encodeURIComponent(r.slug)}`;
  }
}

export function App() {
  const [route, setRoute] = useState<Route>(() => parseHashRoute());
  const [stats, setStats] = useState<Stats | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [mobileMenu, setMobileMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const [editorState, setEditorState] = useState<{
    open: boolean;
    type: 'skill' | 'term';
    skill?: Skill | null;
    term?: Term | null;
  }>({ open: false, type: 'term' });

  const [skillStatusFilter, setSkillStatusFilter] = useState<'' | SkillStatus>('');
  const [termCatFilter, setTermCatFilter] = useState('');
  const [copiedHint, setCopiedHint] = useState(false);

  const navigate = useCallback((next: Route) => {
    window.location.hash = routeToHash(next);
    setRoute(next);
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [st, sk, tm] = await Promise.all([
        api.getStats(),
        api.listSkills(),
        api.listTerms(),
      ]);
      setStats(st);
      setSkills(sk);
      setTerms(tm);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    if (getToken()) {
      api
        .verifyAuth()
        .then(() => setUnlocked(true))
        .catch(() => setUnlocked(false));
    }
  }, [loadAll]);

  useEffect(() => {
    const onHash = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('ai_with_me_theme', next ? 'dark' : 'light');
    } catch {
      // ignore
    }
  };

  const activeSkill = useMemo(
    () => (route.view === 'skill' ? skills.find((s) => s.slug === route.slug) || null : null),
    [route, skills]
  );
  const activeTerm = useMemo(
    () => (route.view === 'term' ? terms.find((t) => t.slug === route.slug) || null : null),
    [route, terms]
  );

  const groupedSkills = useMemo(() => {
    const groups: Record<SkillStatus, Skill[]> = {
      favorite: [],
      learning: [],
      planned: [],
    };
    for (const s of skills) {
      groups[s.status].push(s);
    }
    return groups;
  }, [skills]);

  const filteredSkills = useMemo(
    () => (skillStatusFilter ? skills.filter((s) => s.status === skillStatusFilter) : skills),
    [skills, skillStatusFilter]
  );

  const filteredTerms = useMemo(
    () => (termCatFilter ? terms.filter((t) => t.category === termCatFilter) : terms),
    [terms, termCatFilter]
  );

  const tocItems = useMemo(() => {
    if (activeTerm) {
      const items = [];
      if (activeTerm.plain_explanation) items.push({ id: 'plain-explanation', text: '白话讲解', level: 2 });
      if (activeTerm.demo_html.trim()) items.push({ id: 'interactive-demo', text: '交互动画演示', level: 2 });
      items.push(...extractToc(activeTerm.deep_dive_md));
      return items;
    }
    if (activeSkill) {
      return extractToc(activeSkill.description_md);
    }
    return [];
  }, [activeTerm, activeSkill]);

  const prevNext = useMemo(() => {
    if (route.view === 'term') {
      const idx = terms.findIndex((t) => t.slug === route.slug);
      if (idx === -1) return null;
      return {
        prev: idx > 0 ? { route: { view: 'term' as const, slug: terms[idx - 1].slug }, label: terms[idx - 1].term } : null,
        next: idx < terms.length - 1 ? { route: { view: 'term' as const, slug: terms[idx + 1].slug }, label: terms[idx + 1].term } : null,
      };
    }
    if (route.view === 'skill') {
      const idx = skills.findIndex((s) => s.slug === route.slug);
      if (idx === -1) return null;
      return {
        prev: idx > 0 ? { route: { view: 'skill' as const, slug: skills[idx - 1].slug }, label: skills[idx - 1].name } : null,
        next: idx < skills.length - 1 ? { route: { view: 'skill' as const, slug: skills[idx + 1].slug }, label: skills[idx + 1].name } : null,
      };
    }
    return null;
  }, [route, terms, skills]);

  const handleDeleteCurrent = async () => {
    if (activeTerm) {
      if (!window.confirm(`确定删除术语「${activeTerm.term}」吗？`)) return;
      await api.deleteTerm(activeTerm.id);
      await loadAll();
      navigate({ view: 'terms' });
    } else if (activeSkill) {
      if (!window.confirm(`确定删除 Skill「${activeSkill.name}」吗？`)) return;
      await api.deleteSkill(activeSkill.id);
      await loadAll();
      navigate({ view: 'skills' });
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between px-4">
        <button
          type="button"
          onClick={() => navigate({ view: 'home' })}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-fd-primary text-xs font-bold text-fd-primary-foreground shadow-xs">
            A
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-fd-foreground">AI_with_me</div>
            <div className="text-[11px] text-fd-muted-foreground">Personal Knowledge</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenu(false)}
          className="inline-flex size-7 items-center justify-center rounded-md text-fd-muted-foreground hover:bg-fd-accent lg:hidden"
          aria-label="关闭侧栏"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Search Trigger */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg border border-fd-border bg-fd-secondary/60 px-2.5 py-1.5 text-xs text-fd-muted-foreground transition hover:bg-fd-accent hover:text-fd-foreground"
        >
          <Search className="size-3.5 shrink-0" />
          <span className="flex-1 text-left">搜索知识库...</span>
          <kbd className="rounded border border-fd-border bg-fd-background px-1.5 py-0.5 text-[10px] font-medium">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Navigation Tree */}
      <nav className="fd-scroll flex-1 space-y-5 overflow-y-auto px-3 pb-6 text-sm">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            className={cn(
              'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition',
              route.view === 'home'
                ? 'bg-fd-primary/10 text-fd-primary'
                : 'text-fd-muted-foreground hover:bg-fd-accent/70 hover:text-fd-foreground'
            )}
          >
            <Home className="size-3.5" />
            概览
          </button>
          <button
            type="button"
            onClick={() => navigate({ view: 'terms' })}
            className={cn(
              'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition',
              route.view === 'terms'
                ? 'bg-fd-primary/10 text-fd-primary'
                : 'text-fd-muted-foreground hover:bg-fd-accent/70 hover:text-fd-foreground'
            )}
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="size-3.5" />
              技术术语
            </span>
            <span className="text-[11px] tabular-nums opacity-70">{terms.length}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate({ view: 'skills' })}
            className={cn(
              'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition',
              route.view === 'skills'
                ? 'bg-fd-primary/10 text-fd-primary'
                : 'text-fd-muted-foreground hover:bg-fd-accent/70 hover:text-fd-foreground'
            )}
          >
            <span className="inline-flex items-center gap-2">
              <Wrench className="size-3.5" />
              Skills 收藏
            </span>
            <span className="text-[11px] tabular-nums opacity-70">{skills.length}</span>
          </button>
        </div>

        {/* Terms list */}
        <div>
          <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-fd-muted-foreground">
            术语词典
          </div>
          <div className="space-y-0.5 border-l border-fd-border ml-3.5 pl-2.5">
            {terms.length === 0 ? (
              <div className="px-2 py-1 text-xs text-fd-muted-foreground">暂无术语</div>
            ) : (
              terms.map((t) => {
                const active = route.view === 'term' && route.slug === t.slug;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => navigate({ view: 'term', slug: t.slug })}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition',
                      active
                        ? 'bg-fd-primary/10 font-medium text-fd-primary'
                        : 'text-fd-muted-foreground hover:bg-fd-accent/60 hover:text-fd-foreground'
                    )}
                  >
                    <span className="truncate">{t.term}</span>
                    {t.demo_html.trim() && (
                      <span
                        title="含交互动画"
                        className="size-1.5 shrink-0 rounded-full bg-emerald-500"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Skills grouped */}
        <div>
          <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-fd-muted-foreground">
            Skills 清单
          </div>
          {(['favorite', 'learning', 'planned'] as SkillStatus[]).map((st) => {
            const list = groupedSkills[st];
            if (list.length === 0) return null;
            return (
              <div key={st} className="mb-3">
                <div className="mb-1 flex items-center gap-1.5 px-2.5 text-[11px] font-medium text-fd-muted-foreground">
                  <span className={cn('size-1.5 rounded-full', STATUS_META[st].dotClass)} />
                  {STATUS_META[st].label}
                </div>
                <div className="ml-3.5 space-y-0.5 border-l border-fd-border pl-2.5">
                  {list.map((s) => {
                    const active = route.view === 'skill' && route.slug === s.slug;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => navigate({ view: 'skill', slug: s.slug })}
                        className={cn(
                          'flex w-full items-center rounded-md px-2 py-1.5 text-left text-[13px] transition',
                          active
                            ? 'bg-fd-primary/10 font-medium text-fd-primary'
                            : 'text-fd-muted-foreground hover:bg-fd-accent/60 hover:text-fd-foreground'
                        )}
                      >
                        <span className="truncate">{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Bottom utility bar */}
      <div className="border-t border-fd-border p-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
              unlocked
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-fd-border bg-fd-background text-fd-muted-foreground hover:text-fd-foreground'
            )}
          >
            {unlocked ? <Unlock className="size-3.5" /> : <Lock className="size-3.5" />}
            {unlocked ? '已解锁' : '管理'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            title="切换明暗主题"
            aria-label="切换明暗主题"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-fd-border bg-fd-background text-fd-muted-foreground transition hover:text-fd-foreground"
          >
            {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </button>
          <a
            href="./docs"
            target="_blank"
            rel="noopener noreferrer"
            title="REST API 文档"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-fd-border bg-fd-background text-fd-muted-foreground transition hover:text-fd-foreground"
          >
            <ExternalLink className="size-3.5" />
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-fd-background text-fd-foreground">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-fd-border bg-fd-card lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenu && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenu(false);
          }}
        >
          <aside className="h-full w-[272px] border-r border-fd-border bg-fd-card shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col lg:pl-[264px]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-fd-border bg-fd-background/80 px-4 backdrop-blur-md lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-xs text-fd-muted-foreground">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              aria-label="打开菜单"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-fd-border text-fd-foreground lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <button type="button" onClick={() => navigate({ view: 'home' })} className="hover:text-fd-foreground">
              AI_with_me
            </button>
            {route.view !== 'home' && (
              <>
                <ChevronRight className="size-3.5 shrink-0 opacity-50" />
                {route.view === 'terms' || route.view === 'term' ? (
                  <button type="button" onClick={() => navigate({ view: 'terms' })} className="hover:text-fd-foreground">
                    技术术语
                  </button>
                ) : (
                  <button type="button" onClick={() => navigate({ view: 'skills' })} className="hover:text-fd-foreground">
                    Skills 收藏
                  </button>
                )}
              </>
            )}
            {activeTerm && (
              <>
                <ChevronRight className="size-3.5 shrink-0 opacity-50" />
                <span className="truncate font-medium text-fd-foreground">{activeTerm.term}</span>
              </>
            )}
            {activeSkill && (
              <>
                <ChevronRight className="size-3.5 shrink-0 opacity-50" />
                <span className="truncate font-medium text-fd-foreground">{activeSkill.name}</span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex size-8 items-center justify-center rounded-lg border border-fd-border text-fd-muted-foreground lg:hidden"
              aria-label="搜索"
            >
              <Search className="size-4" />
            </button>
            {unlocked && (activeTerm || activeSkill) && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setEditorState({
                      open: true,
                      type: activeTerm ? 'term' : 'skill',
                      term: activeTerm,
                      skill: activeSkill,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-fd-border bg-fd-background px-2.5 py-1.5 text-xs font-medium text-fd-foreground transition hover:bg-fd-accent"
                >
                  <Pencil className="size-3.5" />
                  编辑
                </button>
                <button
                  type="button"
                  onClick={handleDeleteCurrent}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-500/15 dark:text-red-400"
                >
                  <Trash2 className="size-3.5" />
                  删除
                </button>
              </>
            )}
            {unlocked && (
              <button
                type="button"
                onClick={() =>
                  setEditorState({
                    open: true,
                    type: route.view === 'skills' || route.view === 'skill' ? 'skill' : 'term',
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-fd-primary px-3 py-1.5 text-xs font-semibold text-fd-primary-foreground transition hover:opacity-90"
              >
                <Plus className="size-3.5" />
                新增
              </button>
            )}
          </div>
        </header>

        {/* Body + Optional Right TOC */}
        <div className="mx-auto flex w-full max-w-6xl flex-1 gap-10 px-5 py-8 lg:px-10 lg:py-10">
          <main className="min-w-0 flex-1">
            {loading ? (
              <div className="py-20 text-center text-sm text-fd-muted-foreground">正在加载知识库…</div>
            ) : error ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
                加载失败：{error}
              </div>
            ) : route.view === 'home' ? (
              <div className="space-y-10">
                {/* Clean Fumadocs-style Intro */}
                <section className="fd-hero-grid rounded-2xl border border-fd-border bg-fd-card p-6 sm:p-8">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-fd-primary/25 bg-fd-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-fd-primary">
                    <Sparkles className="size-3" />
                    Agent-Maintained Knowledge Base
                  </div>
                  <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                    AI_with_me 个人知识库
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-fd-muted-foreground">
                    集中沉淀平时爱用或计划学习的 AI Skills，以及附带白话讲解与交互式动画的技术术语。支持网页在线维护与 Agent 通过 REST API 增量更新。
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'terms' })}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-fd-primary px-4 py-2 text-xs font-semibold text-fd-primary-foreground transition hover:opacity-90"
                    >
                      <BookOpen className="size-3.5" />
                      浏览技术术语（{stats?.terms_total ?? terms.length}）
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'skills' })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-fd-border bg-fd-background px-4 py-2 text-xs font-semibold text-fd-foreground transition hover:bg-fd-accent"
                    >
                      <Wrench className="size-3.5" />
                      查看 Skills 收藏（{stats?.skills_total ?? skills.length}）
                    </button>
                  </div>
                </section>

                {/* Two-column Fumadocs Cards */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold tracking-tight">技术术语 · 白话与交互动画</h2>
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'terms' })}
                      className="text-xs font-medium text-fd-primary hover:underline"
                    >
                      全部术语 →
                    </button>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {terms.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => navigate({ view: 'term', slug: t.slug })}
                        className="group flex flex-col gap-2 rounded-xl border border-fd-border bg-fd-card p-5 text-left transition hover:border-fd-primary/40 hover:bg-fd-accent/30"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fd-muted-foreground">
                            <BookOpen className="size-3.5 text-fd-primary" />
                            {t.category}
                          </span>
                          {t.demo_html.trim() && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                              <Sparkles className="size-2.5" />
                              交互动画
                            </span>
                          )}
                        </div>
                        <div className="text-[15px] font-semibold text-fd-foreground group-hover:text-fd-primary">
                          {t.term}
                        </div>
                        <p className="line-clamp-2 text-xs leading-relaxed text-fd-muted-foreground">
                          {t.plain_explanation}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold tracking-tight">Skills · 爱用与计划学习</h2>
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'skills' })}
                      className="text-xs font-medium text-fd-primary hover:underline"
                    >
                      全部 Skills →
                    </button>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {skills.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => navigate({ view: 'skill', slug: s.slug })}
                        className="group flex flex-col gap-2 rounded-xl border border-fd-border bg-fd-card p-5 text-left transition hover:border-fd-primary/40 hover:bg-fd-accent/30"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                              STATUS_META[s.status].badgeClass
                            )}
                          >
                            {STATUS_META[s.status].label}
                          </span>
                          <span className="text-[11px] text-fd-muted-foreground">{s.category}</span>
                        </div>
                        <div className="text-[15px] font-semibold text-fd-foreground group-hover:text-fd-primary">
                          {s.name}
                        </div>
                        <p className="line-clamp-2 text-xs leading-relaxed text-fd-muted-foreground">
                          {s.summary}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            ) : route.view === 'terms' ? (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">技术术语</h1>
                  <p className="mt-1.5 text-sm text-fd-muted-foreground">
                    用白话讲解与可互动动画，把抽象概念变成一眼看懂的直觉。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTermCatFilter('')}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium transition',
                      termCatFilter === ''
                        ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground'
                        : 'border-fd-border bg-fd-card text-fd-muted-foreground hover:text-fd-foreground'
                    )}
                  >
                    全部 ({terms.length})
                  </button>
                  {(stats?.term_categories || []).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTermCatFilter(cat)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-medium transition',
                        termCatFilter === cat
                          ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground'
                          : 'border-fd-border bg-fd-card text-fd-muted-foreground hover:text-fd-foreground'
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {filteredTerms.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => navigate({ view: 'term', slug: t.slug })}
                      className="group flex flex-col gap-2.5 rounded-xl border border-fd-border bg-fd-card p-5 text-left transition hover:border-fd-primary/40 hover:bg-fd-accent/30"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-fd-muted-foreground">{t.category}</span>
                        {t.demo_html.trim() && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                            <Sparkles className="size-2.5" />
                            交互动画
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-base font-semibold group-hover:text-fd-primary">{t.term}</div>
                        {t.en_term && <div className="font-mono text-[11px] text-fd-muted-foreground">{t.en_term}</div>}
                      </div>
                      <p className="line-clamp-3 text-xs leading-relaxed text-fd-muted-foreground">
                        {t.plain_explanation}
                      </p>
                      {t.tags.length > 0 && (
                        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                          {t.tags.map((tag) => (
                            <span key={tag} className="rounded-md bg-fd-muted px-2 py-0.5 text-[10px] text-fd-muted-foreground">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ) : route.view === 'skills' ? (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Skills 收藏</h1>
                  <p className="mt-1.5 text-sm text-fd-muted-foreground">
                    记录平时爱用的主力 Skill、正在学习的以及计划尝试的工具工作流。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['', 'favorite', 'learning', 'planned'] as const).map((st) => (
                    <button
                      key={st || 'all'}
                      type="button"
                      onClick={() => setSkillStatusFilter(st)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-medium transition',
                        skillStatusFilter === st
                          ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground'
                          : 'border-fd-border bg-fd-card text-fd-muted-foreground hover:text-fd-foreground'
                      )}
                    >
                      {st === '' ? `全部 (${skills.length})` : STATUS_META[st].label}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {filteredSkills.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => navigate({ view: 'skill', slug: s.slug })}
                      className="group flex flex-col gap-2.5 rounded-xl border border-fd-border bg-fd-card p-5 text-left transition hover:border-fd-primary/40 hover:bg-fd-accent/30"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                            STATUS_META[s.status].badgeClass
                          )}
                        >
                          {STATUS_META[s.status].label}
                        </span>
                        <span className="text-xs text-fd-muted-foreground">{s.category}</span>
                      </div>
                      <div>
                        <div className="text-base font-semibold group-hover:text-fd-primary">{s.name}</div>
                        <div className="font-mono text-[11px] text-fd-muted-foreground">{s.slug}</div>
                      </div>
                      <p className="line-clamp-3 text-xs leading-relaxed text-fd-muted-foreground">{s.summary}</p>
                      {s.tags.length > 0 && (
                        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                          {s.tags.map((tag) => (
                            <span key={tag} className="rounded-md bg-fd-muted px-2 py-0.5 text-[10px] text-fd-muted-foreground">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ) : activeTerm ? (
              <article className="space-y-8">
                <header className="space-y-3 border-b border-fd-border pb-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full border border-fd-border bg-fd-muted px-2.5 py-0.5 font-medium text-fd-muted-foreground">
                      {activeTerm.category}
                    </span>
                    {activeTerm.demo_html.trim() && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                        <Sparkles className="size-3" />
                        含交互动画
                      </span>
                    )}
                    <span className="ml-auto text-fd-muted-foreground">
                      更新于 {formatDate(activeTerm.updated_at)}
                    </span>
                  </div>
                  <h1 className="text-3xl font-bold tracking-tight">{activeTerm.term}</h1>
                  {activeTerm.en_term && (
                    <p className="font-mono text-sm text-fd-muted-foreground">{activeTerm.en_term}</p>
                  )}
                  {activeTerm.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {activeTerm.tags.map((tag) => (
                        <span key={tag} className="rounded-md border border-fd-border bg-fd-card px-2 py-0.5 text-[11px] text-fd-muted-foreground">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </header>

                {activeTerm.plain_explanation && (
                  <section id="plain-explanation" className="scroll-mt-20">
                    <div className="flex gap-3 rounded-xl border border-fd-primary/25 bg-fd-primary/5 p-4">
                      <Info className="mt-0.5 size-4 shrink-0 text-fd-primary" />
                      <div className="space-y-1">
                        <div className="text-xs font-semibold uppercase tracking-wide text-fd-primary">
                          白话讲解
                        </div>
                        <p className="text-sm leading-relaxed text-fd-foreground">
                          {activeTerm.plain_explanation}
                        </p>
                      </div>
                    </div>
                  </section>
                )}

                {activeTerm.demo_html.trim() && (
                  <section id="interactive-demo" className="scroll-mt-20 space-y-2.5">
                    <h2 className="text-lg font-semibold tracking-tight">交互动画演示</h2>
                    <DemoPlayground title={activeTerm.term} html={activeTerm.demo_html} />
                  </section>
                )}

                {activeTerm.deep_dive_md.trim() && (
                  <section className="pt-2">
                    <MarkdownView content={activeTerm.deep_dive_md} />
                  </section>
                )}
              </article>
            ) : activeSkill ? (
              <article className="space-y-8">
                <header className="space-y-3 border-b border-fd-border pb-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold',
                        STATUS_META[activeSkill.status].badgeClass
                      )}
                    >
                      {STATUS_META[activeSkill.status].label}
                    </span>
                    <span className="rounded-full border border-fd-border bg-fd-muted px-2.5 py-0.5 font-medium text-fd-muted-foreground">
                      {activeSkill.category}
                    </span>
                    <span className="ml-auto text-fd-muted-foreground">
                      更新于 {formatDate(activeSkill.updated_at)}
                    </span>
                  </div>
                  <h1 className="text-3xl font-bold tracking-tight">{activeSkill.name}</h1>
                  <p className="font-mono text-xs text-fd-muted-foreground">{activeSkill.slug}</p>
                  {activeSkill.summary && (
                    <p className="text-base leading-relaxed text-fd-muted-foreground">{activeSkill.summary}</p>
                  )}
                </header>

                {(activeSkill.install_hint || activeSkill.source_url || activeSkill.tags.length > 0) && (
                  <section className="grid gap-3 rounded-xl border border-fd-border bg-fd-card p-4 text-xs sm:grid-cols-2">
                    {activeSkill.install_hint && (
                      <div className="space-y-1 sm:col-span-2">
                        <div className="font-semibold text-fd-muted-foreground">使用 / 安装提示</div>
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-fd-border bg-fd-background px-3 py-2 font-mono text-xs">
                          <span className="break-all">{activeSkill.install_hint}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(activeSkill.install_hint);
                                setCopiedHint(true);
                                setTimeout(() => setCopiedHint(false), 1500);
                              } catch {
                                // ignore
                              }
                            }}
                            className="shrink-0 text-fd-muted-foreground hover:text-fd-foreground"
                            aria-label="复制"
                          >
                            {copiedHint ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                          </button>
                        </div>
                      </div>
                    )}
                    {activeSkill.source_url && (
                      <div className="space-y-1">
                        <div className="font-semibold text-fd-muted-foreground">参考链接</div>
                        <a
                          href={activeSkill.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-fd-primary hover:underline"
                        >
                          {activeSkill.source_url}
                          <ExternalLink className="size-3" />
                        </a>
                      </div>
                    )}
                    {activeSkill.tags.length > 0 && (
                      <div className="space-y-1">
                        <div className="font-semibold text-fd-muted-foreground">标签</div>
                        <div className="flex flex-wrap gap-1.5">
                          {activeSkill.tags.map((tag) => (
                            <span key={tag} className="rounded-md bg-fd-muted px-2 py-0.5 text-[11px] text-fd-muted-foreground">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {activeSkill.description_md.trim() && (
                  <MarkdownView content={activeSkill.description_md} />
                )}
              </article>
            ) : (
              <div className="rounded-xl border border-dashed border-fd-border py-16 text-center text-sm text-fd-muted-foreground">
                未找到该条目，可能已被删除。
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => navigate({ view: 'home' })}
                    className="text-fd-primary hover:underline"
                  >
                    返回首页
                  </button>
                </div>
              </div>
            )}

            {/* Prev / Next Navigation Cards (classic Fumadocs footer) */}
            {prevNext && (prevNext.prev || prevNext.next) && (
              <div className="mt-12 grid gap-3 border-t border-fd-border pt-6 sm:grid-cols-2">
                {prevNext.prev ? (
                  <button
                    type="button"
                    onClick={() => navigate(prevNext.prev!.route)}
                    className="flex flex-col gap-1 rounded-xl border border-fd-border bg-fd-card p-4 text-left transition hover:border-fd-primary/40 hover:bg-fd-accent/30"
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-fd-muted-foreground">
                      <ArrowLeft className="size-3" />
                      上一篇
                    </span>
                    <span className="truncate text-sm font-semibold">{prevNext.prev.label}</span>
                  </button>
                ) : (
                  <div />
                )}
                {prevNext.next && (
                  <button
                    type="button"
                    onClick={() => navigate(prevNext.next!.route)}
                    className="flex flex-col items-end gap-1 rounded-xl border border-fd-border bg-fd-card p-4 text-right transition hover:border-fd-primary/40 hover:bg-fd-accent/30"
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-fd-muted-foreground">
                      下一篇
                      <ArrowRight className="size-3" />
                    </span>
                    <span className="truncate text-sm font-semibold">{prevNext.next.label}</span>
                  </button>
                )}
              </div>
            )}
          </main>

          {/* Right-hand On This Page TOC */}
          {tocItems.length > 0 && (
            <aside className="hidden w-[210px] shrink-0 xl:block">
              <div className="sticky top-24 space-y-3">
                <div className="text-xs font-semibold text-fd-foreground">本页目录</div>
                <ul className="space-y-1.5 border-l border-fd-border text-xs">
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className={cn(
                          'block border-l border-transparent -ml-px py-0.5 text-fd-muted-foreground transition hover:border-fd-primary hover:text-fd-foreground',
                          item.level === 3 ? 'pl-6' : 'pl-3'
                        )}
                      >
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Modals */}
      <SearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        skills={skills}
        terms={terms}
        onSelect={({ type, slug }) =>
          navigate(type === 'term' ? { view: 'term', slug } : { view: 'skill', slug })
        }
      />

      <AuthModal
        open={authOpen}
        unlocked={unlocked}
        onClose={() => setAuthOpen(false)}
        onStatusChange={(next) => setUnlocked(next)}
      />

      <EditorModal
        open={editorState.open}
        initialType={editorState.type}
        editingSkill={editorState.skill}
        editingTerm={editorState.term}
        onClose={() => setEditorState({ open: false, type: 'term' })}
        onSaved={async (saved) => {
          await loadAll();
          navigate(
            saved.type === 'term'
              ? { view: 'term', slug: saved.item.slug }
              : { view: 'skill', slug: saved.item.slug }
          );
        }}
      />
    </div>
  );
}
