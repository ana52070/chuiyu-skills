import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  FlaskConical,
  Info,
  Lock,
  Moon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Wrench,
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
import { NeuralCanvas } from './components/NeuralCanvas';
import { HeroMiniLab } from './components/HeroMiniLab';
import { SpotlightCard } from './components/SpotlightCard';
import { McpMiniPreview, RagMiniPreview, TokenMiniPreview } from './components/BentoPreviews';
import { RagSimulator } from './components/simulators/RagSimulator';
import { TokenSimulator } from './components/simulators/TokenSimulator';
import { McpSimulator } from './components/simulators/McpSimulator';
import { DemoPlayground } from './components/DemoPlayground';
import { MarkdownView } from './components/MarkdownView';
import { SearchDialog } from './components/SearchDialog';
import { AuthModal } from './components/AuthModal';
import { EditorModal } from './components/EditorModal';

type Route =
  | { view: 'home' }
  | { view: 'terms' }
  | { view: 'skills' }
  | { view: 'term'; slug: string }
  | { view: 'skill'; slug: string };

function parseHashRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { view: 'home' };
  const parts = hash.split('/').filter(Boolean);
  if (parts[0] === 'terms' && parts[1]) return { view: 'term', slug: decodeURIComponent(parts[1]) };
  if (parts[0] === 'terms') return { view: 'terms' };
  if (parts[0] === 'skills' && parts[1]) return { view: 'skill', slug: decodeURIComponent(parts[1]) };
  if (parts[0] === 'skills') return { view: 'skills' };
  return { view: 'home' };
}

function routeToHash(r: Route): string {
  switch (r.view) {
    case 'home': return '#/';
    case 'terms': return '#/terms';
    case 'skills': return '#/skills';
    case 'term': return `#/terms/${encodeURIComponent(r.slug)}`;
    case 'skill': return `#/skills/${encodeURIComponent(r.slug)}`;
  }
}

const NATIVE_SIMULATORS: Record<string, () => React.ReactNode> = {
  rag: () => <RagSimulator />,
  token: () => <TokenSimulator />,
  mcp: () => <McpSimulator />,
};

function termPreview(slug: string): React.ReactNode {
  if (slug === 'rag') return <RagMiniPreview />;
  if (slug === 'token') return <TokenMiniPreview />;
  if (slug === 'mcp') return <McpMiniPreview />;
  return (
    <div className="flex h-32 w-full items-center justify-center rounded-xl border border-line bg-[#090b13]/90 font-mono text-xs text-zinc-400">
      <Sparkles className="mr-1.5 size-3.5 text-indigo-400" />
      Interactive Sandbox
    </div>
  );
}

export function App() {
  const [route, setRoute] = useState<Route>(() => parseHashRoute());
  const [stats, setStats] = useState<Stats | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [searchOpen, setSearchOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [simMode, setSimMode] = useState<'native' | 'html'>('native');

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
    setSimMode('native');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      api.verifyAuth().then(() => setUnlocked(true)).catch(() => setUnlocked(false));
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

  const activeTerm = useMemo(
    () => (route.view === 'term' ? terms.find((t) => t.slug === route.slug) || null : null),
    [route, terms]
  );
  const activeSkill = useMemo(
    () => (route.view === 'skill' ? skills.find((s) => s.slug === route.slug) || null : null),
    [route, skills]
  );

  // Order flagship terms cleanly: RAG -> Token -> MCP -> rest
  const orderedTerms = useMemo(() => {
    const rank: Record<string, number> = { rag: 0, token: 1, mcp: 2 };
    return [...terms].sort((a, b) => (rank[a.slug] ?? 99) - (rank[b.slug] ?? 99));
  }, [terms]);

  const filteredTerms = useMemo(
    () => (termCatFilter ? orderedTerms.filter((t) => t.category === termCatFilter) : orderedTerms),
    [orderedTerms, termCatFilter]
  );

  const filteredSkills = useMemo(
    () => (skillStatusFilter ? skills.filter((s) => s.status === skillStatusFilter) : skills),
    [skills, skillStatusFilter]
  );

  const tocItems = useMemo(() => {
    if (activeTerm) {
      const items = [{ id: 'plain-box', text: '白话讲解', level: 2 }];
      if (NATIVE_SIMULATORS[activeTerm.slug] || activeTerm.demo_html.trim()) {
        items.push({ id: 'lab-stage', text: '交互实验室', level: 2 });
      }
      items.push(...extractToc(activeTerm.deep_dive_md));
      return items;
    }
    if (activeSkill) return extractToc(activeSkill.description_md);
    return [];
  }, [activeTerm, activeSkill]);

  const prevNext = useMemo(() => {
    if (route.view === 'term') {
      const idx = orderedTerms.findIndex((t) => t.slug === route.slug);
      if (idx === -1) return null;
      return {
        prev: idx > 0 ? { route: { view: 'term' as const, slug: orderedTerms[idx - 1].slug }, label: orderedTerms[idx - 1].term } : null,
        next: idx < orderedTerms.length - 1 ? { route: { view: 'term' as const, slug: orderedTerms[idx + 1].slug }, label: orderedTerms[idx + 1].term } : null,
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
  }, [route, orderedTerms, skills]);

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

  const navSection: 'home' | 'terms' | 'skills' =
    route.view === 'term' || route.view === 'terms'
      ? 'terms'
      : route.view === 'skill' || route.view === 'skills'
      ? 'skills'
      : 'home';

  return (
    <div className="relative min-h-screen bg-bg-base text-fg">
      {/* Ambient Aurora Backdrop */}
      <div className="aurora-bg" />

      {/* Floating Glass Navbar */}
      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-2xl border border-line bg-bg-elevated/80 px-3.5 shadow-lg shadow-black/5 backdrop-blur-xl sm:px-5">
          {/* Brand */}
          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="inline-flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-400 text-xs font-black text-white shadow-md shadow-indigo-500/30">
              AI
            </span>
            <div className="leading-none">
              <div className="text-sm font-bold tracking-tight text-fg">AI_with_me</div>
              <div className="mt-0.5 hidden font-mono text-[10px] text-fg-soft sm:block">
                interactive lab
              </div>
            </div>
          </button>

          {/* Animated Sliding Pill Nav */}
          <nav className="flex shrink-0 items-center gap-0.5 rounded-full border border-line bg-bg-subtle/70 p-1">
            {[
              { id: 'home' as const, label: '探索', shortLabel: '探索', icon: Sparkles },
              { id: 'terms' as const, label: '术语实验室', shortLabel: '术语', icon: FlaskConical },
              { id: 'skills' as const, label: 'Skills', shortLabel: 'Skills', icon: Wrench },
            ].map((item) => {
              const active = navSection === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate({ view: item.id })}
                  className={cn(
                    'relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold transition sm:px-3',
                    active ? 'text-fg' : 'text-fg-soft hover:text-fg-muted'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="navPill"
                      className="absolute inset-0 rounded-full bg-bg-elevated shadow-sm ring-1 ring-line-strong"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <Icon className="relative z-10 hidden size-3.5 sm:block" />
                  <span className="relative z-10 sm:hidden">{item.shortLabel}</span>
                  <span className="relative z-10 hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-8 items-center gap-2 rounded-xl border border-line bg-bg-subtle/60 px-2.5 text-xs text-fg-soft transition hover:border-line-strong hover:text-fg"
              aria-label="搜索"
            >
              <Search className="size-3.5" />
              <span className="hidden md:inline">搜索</span>
              <kbd className="hidden rounded border border-line bg-bg-elevated px-1 py-0.5 text-[9px] font-medium md:inline">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="切换明暗主题"
              className="inline-flex size-8 items-center justify-center rounded-xl border border-line bg-bg-subtle/60 text-fg-soft transition hover:border-line-strong hover:text-fg"
            >
              {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              title={unlocked ? '已解锁管理权限' : '解锁管理'}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-xl border transition',
                unlocked
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-400'
                  : 'border-line bg-bg-subtle/60 text-fg-soft hover:border-line-strong hover:text-fg'
              )}
            >
              {unlocked ? <Unlock className="size-3.5" /> : <Lock className="size-3.5" />}
            </button>
            {unlocked && (
              <button
                type="button"
                onClick={() =>
                  setEditorState({
                    open: true,
                    type: route.view === 'skills' || route.view === 'skill' ? 'skill' : 'term',
                  })
                }
                className="inline-flex h-8 items-center gap-1 rounded-xl bg-indigo-500 px-3 text-xs font-semibold text-white transition hover:bg-indigo-400"
              >
                <Plus className="size-3.5" />
                <span className="hidden sm:inline">新增</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:pt-12">
        {loading ? (
          <div className="py-24 text-center text-sm text-fg-soft">正在初始化知识实验室…</div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-400">
            加载失败：{error}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {route.view === 'home' && (
              <motion.div
                key="home"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-16"
              >
                {/* HERO FOLD — Interactive Right on Screen */}
                <section className="relative overflow-hidden rounded-3xl border border-line bg-bg-elevated/40 p-6 sm:p-10 lg:p-12">
                  <div className="grid-mask pointer-events-none absolute inset-0" />
                  <NeuralCanvas />

                  <div className="relative z-10 grid items-center gap-10 lg:grid-cols-12">
                    {/* Left Copy */}
                    <div className="space-y-6 lg:col-span-6">
                      <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 font-mono text-[11px] font-medium text-indigo-400">
                        <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                        AGENT-MAINTAINED · INTERACTIVE LAB
                      </div>

                      <h1 className="text-4xl font-extrabold leading-[1.12] tracking-[-0.035em] text-fg sm:text-5xl">
                        看懂 AI，
                        <br />
                        <span className="text-gradient">不只是背概念。</span>
                      </h1>

                      <p className="max-w-lg text-[15px] leading-relaxed text-fg-muted">
                        这里是我个人沉淀 AI Skills 与技术直觉的交互实验室。每个抽象术语都配白话拆解和<strong>真正能动手玩的动画模拟器</strong>，由 Agent 随时通过 API 持续生长。
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => navigate({ view: 'term', slug: orderedTerms[0]?.slug || 'rag' })}
                          className="inline-flex items-center gap-2 rounded-xl bg-fg px-5 py-2.5 text-sm font-semibold text-bg-base shadow-lg transition hover:opacity-90"
                        >
                          <FlaskConical className="size-4" />
                          开始互动体验
                          <ArrowRight className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSearchOpen(true)}
                          className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-bg-elevated/80 px-4 py-2.5 text-sm font-medium text-fg transition hover:bg-bg-subtle"
                        >
                          <Search className="size-4 text-fg-soft" />
                          快速检索
                          <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-fg-soft">
                            ⌘K
                          </kbd>
                        </button>
                      </div>

                      {/* Subtle live metrics strip */}
                      <div className="flex flex-wrap items-center gap-6 border-t border-line pt-5 font-mono text-xs text-fg-soft">
                        <div>
                          <span className="text-base font-bold text-fg tabular-nums">
                            {stats?.terms_total ?? terms.length}
                          </span>{' '}
                          个交互术语
                        </div>
                        <div>
                          <span className="text-base font-bold text-fg tabular-nums">
                            {stats?.skills_total ?? skills.length}
                          </span>{' '}
                          个精选 Skills
                        </div>
                        <div>
                          <span className="text-base font-bold text-emerald-400 tabular-nums">
                            {stats?.terms_with_demo ?? terms.length}
                          </span>{' '}
                          个可玩演示
                        </div>
                      </div>
                    </div>

                    {/* Right Live Interactive Attention Simulator */}
                    <div className="lg:col-span-6">
                      <HeroMiniLab />
                    </div>
                  </div>
                </section>

                {/* BENTO TERMS SHOWCASE — Zero Orphan Cards */}
                <section className="space-y-5">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-400">
                        Interactive Glossary
                      </div>
                      <h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">
                        技术术语实验室
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'terms' })}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-fg-muted transition hover:text-fg"
                    >
                      查看全部
                      <ArrowUpRight className="size-3.5" />
                    </button>
                  </div>

                  {/* Balanced 3-column bento row — zero orphan cards */}
                  <div className="grid gap-4 md:grid-cols-3">
                    {orderedTerms.map((t) => (
                      <SpotlightCard
                        key={t.id}
                        onClick={() => navigate({ view: 'term', slug: t.slug })}
                        className="group flex flex-col gap-4 p-5"
                      >
                        {termPreview(t.slug)}
                        <div className="flex flex-1 flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-medium text-fg-soft">
                              {t.category}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                              <Sparkles className="size-2.5" />
                              可交互
                            </span>
                          </div>
                          <h3 className="text-lg font-bold tracking-tight text-fg group-hover:text-brand">
                            {t.term}
                          </h3>
                          <p className="line-clamp-2 text-xs leading-relaxed text-fg-muted">
                            {t.plain_explanation}
                          </p>
                          <div className="mt-auto flex items-center gap-1 pt-2 text-xs font-semibold text-brand">
                            进入模拟器
                            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                          </div>
                        </div>
                      </SpotlightCard>
                    ))}
                  </div>
                </section>

                {/* SKILLS BENTO GRID — Balanced 3-column */}
                <section className="space-y-5">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-cyan-400">
                        Curated Workflows
                      </div>
                      <h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">
                        Skills · 爱用与学习清单
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'skills' })}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-fg-muted transition hover:text-fg"
                    >
                      查看全部
                      <ArrowUpRight className="size-3.5" />
                    </button>
                  </div>

                  <div
                    className={cn(
                      'grid gap-4',
                      skills.length === 1
                        ? 'grid-cols-1'
                        : skills.length === 2
                        ? 'md:grid-cols-2'
                        : 'md:grid-cols-3'
                    )}
                  >
                    {skills.map((s) => (
                      <SpotlightCard
                        key={s.id}
                        onClick={() => navigate({ view: 'skill', slug: s.slug })}
                        className="group flex flex-col gap-3 p-5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold',
                              STATUS_META[s.status].badgeClass
                            )}
                          >
                            <span className={cn('size-1.5 rounded-full', STATUS_META[s.status].dotClass)} />
                            {STATUS_META[s.status].label}
                          </span>
                          <span className="font-mono text-[11px] text-fg-soft">{s.category}</span>
                        </div>
                        <div>
                          <h3 className="text-base font-bold tracking-tight text-fg group-hover:text-brand">
                            {s.name}
                          </h3>
                          <div className="mt-0.5 font-mono text-[11px] text-fg-soft">{s.slug}</div>
                        </div>
                        <p className="line-clamp-3 flex-1 text-xs leading-relaxed text-fg-muted">
                          {s.summary}
                        </p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {s.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md border border-line bg-bg-subtle/80 px-2 py-0.5 text-[10px] text-fg-soft"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </SpotlightCard>
                    ))}
                  </div>
                </section>
              </motion.div>
            )}

            {route.view === 'terms' && (
              <motion.div
                key="terms"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24 }}
                className="space-y-7"
              >
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
                  <div>
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-400">
                      Interactive Lab
                    </div>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight">技术术语实验室</h1>
                    <p className="mt-2 text-sm text-fg-muted">
                      每个概念都尽量用生活比喻 + 真正可操作的动画模拟器讲透。
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTermCatFilter('')}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-semibold transition',
                        termCatFilter === ''
                          ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-300'
                          : 'border-line bg-bg-elevated text-fg-soft hover:text-fg'
                      )}
                    >
                      全部 ({orderedTerms.length})
                    </button>
                    {(stats?.term_categories || []).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTermCatFilter(cat)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-semibold transition',
                          termCatFilter === cat
                            ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-300'
                            : 'border-line bg-bg-elevated text-fg-soft hover:text-fg'
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredTerms.map((t) => (
                    <SpotlightCard
                      key={t.id}
                      onClick={() => navigate({ view: 'term', slug: t.slug })}
                      className="group flex flex-col gap-4 p-5"
                    >
                      {termPreview(t.slug)}
                      <div className="flex flex-1 flex-col gap-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono text-fg-soft">{t.category}</span>
                          <span className="text-emerald-400">● 含互动演示</span>
                        </div>
                        <h3 className="text-lg font-bold group-hover:text-brand">{t.term}</h3>
                        {t.en_term && <div className="-mt-1 font-mono text-[11px] text-fg-soft">{t.en_term}</div>}
                        <p className="line-clamp-3 flex-1 text-xs leading-relaxed text-fg-muted">
                          {t.plain_explanation}
                        </p>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>
              </motion.div>
            )}

            {route.view === 'skills' && (
              <motion.div
                key="skills"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24 }}
                className="space-y-7"
              >
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
                  <div>
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-cyan-400">
                      Workflow Library
                    </div>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight">Skills 收藏库</h1>
                    <p className="mt-2 text-sm text-fg-muted">
                      记录主力爱用、正在钻研和计划尝试的 AI Skills。
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['', 'favorite', 'learning', 'planned'] as const).map((st) => (
                      <button
                        key={st || 'all'}
                        type="button"
                        onClick={() => setSkillStatusFilter(st)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-semibold transition',
                          skillStatusFilter === st
                            ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-300'
                            : 'border-line bg-bg-elevated text-fg-soft hover:text-fg'
                        )}
                      >
                        {st === '' ? `全部 (${skills.length})` : STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={cn(
                    'grid gap-4',
                    filteredSkills.length === 1
                      ? 'grid-cols-1'
                      : filteredSkills.length === 2
                      ? 'md:grid-cols-2'
                      : 'md:grid-cols-2 lg:grid-cols-3'
                  )}
                >
                  {filteredSkills.map((s) => (
                    <SpotlightCard
                      key={s.id}
                      onClick={() => navigate({ view: 'skill', slug: s.slug })}
                      className="group flex flex-col gap-3 p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold',
                            STATUS_META[s.status].badgeClass
                          )}
                        >
                          <span className={cn('size-1.5 rounded-full', STATUS_META[s.status].dotClass)} />
                          {STATUS_META[s.status].label}
                        </span>
                        <span className="font-mono text-[11px] text-fg-soft">{s.category}</span>
                      </div>
                      <div>
                        <h3 className="text-base font-bold group-hover:text-brand">{s.name}</h3>
                        <div className="mt-0.5 font-mono text-[11px] text-fg-soft">{s.slug}</div>
                      </div>
                      <p className="line-clamp-3 flex-1 text-xs leading-relaxed text-fg-muted">
                        {s.summary}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {s.tags.map((tag) => (
                          <span key={tag} className="rounded-md border border-line bg-bg-subtle/80 px-2 py-0.5 text-[10px] text-fg-soft">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </SpotlightCard>
                  ))}
                </div>
              </motion.div>
            )}

            {(route.view === 'term' || route.view === 'skill') && (
              <motion.div
                key={`${route.view}-${route.slug}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="flex gap-10"
              >
                <article className="min-w-0 flex-1 space-y-8">
                  {/* Breadcrumb + Admin Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 text-xs text-fg-soft">
                      <button type="button" onClick={() => navigate({ view: 'home' })} className="hover:text-fg">
                        探索
                      </button>
                      <ChevronRight className="size-3.5 opacity-50" />
                      <button
                        type="button"
                        onClick={() => navigate({ view: route.view === 'term' ? 'terms' : 'skills' })}
                        className="hover:text-fg"
                      >
                        {route.view === 'term' ? '术语实验室' : 'Skills 库'}
                      </button>
                      <ChevronRight className="size-3.5 opacity-50" />
                      <span className="truncate font-medium text-fg">
                        {activeTerm?.term || activeSkill?.name || route.slug}
                      </span>
                    </div>

                    {unlocked && (activeTerm || activeSkill) && (
                      <div className="flex items-center gap-2">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-bg-elevated px-2.5 py-1 text-xs font-medium text-fg hover:bg-bg-subtle"
                        >
                          <Pencil className="size-3" /> 编辑
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteCurrent}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="size-3" /> 删除
                        </button>
                      </div>
                    )}
                  </div>

                  {activeTerm ? (
                    <>
                      <header className="space-y-3 border-b border-line pb-6">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-bg-subtle px-2.5 py-0.5 font-medium text-fg-muted">
                            <BookOpen className="size-3 text-indigo-400" />
                            {activeTerm.category}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 font-medium text-emerald-400">
                            <Sparkles className="size-3" />
                            交互模拟器
                          </span>
                          <span className="ml-auto font-mono text-[11px] text-fg-soft">
                            {formatDate(activeTerm.updated_at)}
                          </span>
                        </div>
                        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                          {activeTerm.term}
                        </h1>
                        {activeTerm.en_term && (
                          <p className="font-mono text-sm text-fg-soft">{activeTerm.en_term}</p>
                        )}
                      </header>

                      {activeTerm.plain_explanation && (
                        <section
                          id="plain-box"
                          className="scroll-mt-24 rounded-2xl border border-indigo-400/25 bg-indigo-500/[0.07] p-5"
                        >
                          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400">
                            <Info className="size-3.5" />
                            白话讲解
                          </div>
                          <p className="text-[15px] leading-relaxed text-fg">
                            {activeTerm.plain_explanation}
                          </p>
                        </section>
                      )}

                      {(NATIVE_SIMULATORS[activeTerm.slug] || activeTerm.demo_html.trim()) && (
                        <section id="lab-stage" className="scroll-mt-24 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-lg font-bold tracking-tight">交互实验室</h2>
                            {NATIVE_SIMULATORS[activeTerm.slug] && activeTerm.demo_html.trim() && (
                              <div className="inline-flex rounded-lg border border-line bg-bg-subtle p-0.5 text-[11px] font-medium">
                                <button
                                  type="button"
                                  onClick={() => setSimMode('native')}
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition',
                                    simMode === 'native' ? 'bg-bg-elevated text-fg shadow-sm' : 'text-fg-soft'
                                  )}
                                >
                                  <FlaskConical className="size-3" /> 原生模拟器
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSimMode('html')}
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition',
                                    simMode === 'html' ? 'bg-bg-elevated text-fg shadow-sm' : 'text-fg-soft'
                                  )}
                                >
                                  <Code2 className="size-3" /> HTML 沙箱版
                                </button>
                              </div>
                            )}
                          </div>

                          {NATIVE_SIMULATORS[activeTerm.slug] && simMode === 'native' ? (
                            NATIVE_SIMULATORS[activeTerm.slug]()
                          ) : (
                            <DemoPlayground title={activeTerm.term} html={activeTerm.demo_html} />
                          )}
                        </section>
                      )}

                      {activeTerm.deep_dive_md.trim() && (
                        <section className="pt-2">
                          <MarkdownView content={activeTerm.deep_dive_md} />
                        </section>
                      )}
                    </>
                  ) : activeSkill ? (
                    <>
                      <header className="space-y-3 border-b border-line pb-6">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold',
                              STATUS_META[activeSkill.status].badgeClass
                            )}
                          >
                            <span className={cn('size-1.5 rounded-full', STATUS_META[activeSkill.status].dotClass)} />
                            {STATUS_META[activeSkill.status].label}
                          </span>
                          <span className="rounded-full border border-line bg-bg-subtle px-2.5 py-0.5 font-medium text-fg-muted">
                            {activeSkill.category}
                          </span>
                          <span className="ml-auto font-mono text-[11px] text-fg-soft">
                            {formatDate(activeSkill.updated_at)}
                          </span>
                        </div>
                        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                          {activeSkill.name}
                        </h1>
                        <p className="font-mono text-xs text-fg-soft">{activeSkill.slug}</p>
                        {activeSkill.summary && (
                          <p className="text-base leading-relaxed text-fg-muted">{activeSkill.summary}</p>
                        )}
                      </header>

                      {(activeSkill.install_hint || activeSkill.source_url || activeSkill.tags.length > 0) && (
                        <section className="grid gap-4 rounded-2xl border border-line bg-bg-elevated p-5 text-xs sm:grid-cols-2">
                          {activeSkill.install_hint && (
                            <div className="space-y-1.5 sm:col-span-2">
                              <div className="font-semibold text-fg-soft">使用 / 安装提示</div>
                              <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-bg-base px-3.5 py-2.5 font-mono text-xs">
                                <span className="break-all text-fg">{activeSkill.install_hint}</span>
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
                                  className="shrink-0 text-fg-soft hover:text-fg"
                                >
                                  {copiedHint ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                                </button>
                              </div>
                            </div>
                          )}
                          {activeSkill.source_url && (
                            <div className="space-y-1">
                              <div className="font-semibold text-fg-soft">参考链接</div>
                              <a
                                href={activeSkill.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-brand hover:underline"
                              >
                                {activeSkill.source_url}
                                <ExternalLink className="size-3" />
                              </a>
                            </div>
                          )}
                          {activeSkill.tags.length > 0 && (
                            <div className="space-y-1">
                              <div className="font-semibold text-fg-soft">标签</div>
                              <div className="flex flex-wrap gap-1.5">
                                {activeSkill.tags.map((tag) => (
                                  <span key={tag} className="rounded-md border border-line bg-bg-subtle px-2 py-0.5 text-[11px] text-fg-muted">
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
                    </>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-line py-20 text-center text-sm text-fg-soft">
                      未找到该条目
                    </div>
                  )}

                  {/* Prev / Next */}
                  {prevNext && (prevNext.prev || prevNext.next) && (
                    <div className="grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
                      {prevNext.prev ? (
                        <SpotlightCard
                          onClick={() => navigate(prevNext.prev!.route)}
                          className="flex flex-col gap-1 p-4"
                        >
                          <span className="inline-flex items-center gap-1 text-[11px] text-fg-soft">
                            <ArrowLeft className="size-3" /> 上一篇
                          </span>
                          <span className="truncate text-sm font-semibold">{prevNext.prev.label}</span>
                        </SpotlightCard>
                      ) : (
                        <div />
                      )}
                      {prevNext.next && (
                        <SpotlightCard
                          onClick={() => navigate(prevNext.next!.route)}
                          className="flex flex-col items-end gap-1 p-4 text-right"
                        >
                          <span className="inline-flex items-center gap-1 text-[11px] text-fg-soft">
                            下一篇 <ArrowRight className="size-3" />
                          </span>
                          <span className="truncate text-sm font-semibold">{prevNext.next.label}</span>
                        </SpotlightCard>
                      )}
                    </div>
                  )}
                </article>

                {/* Right Sticky TOC */}
                {tocItems.length > 0 && (
                  <aside className="hidden w-[200px] shrink-0 xl:block">
                    <div className="sticky top-24 space-y-3">
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-fg-soft">
                        On This Page
                      </div>
                      <ul className="space-y-2 border-l border-line text-xs">
                        {tocItems.map((item) => (
                          <li key={item.id}>
                            <a
                              href={`#${item.id}`}
                              onClick={(e) => {
                                e.preventDefault();
                                document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' });
                              }}
                              className={cn(
                                '-ml-px block border-l border-transparent py-0.5 text-fg-soft transition hover:border-brand hover:text-fg',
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
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Minimal Footer */}
      <footer className="relative z-10 border-t border-line py-7">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-fg-soft sm:px-6">
          <span>AI_with_me · 交互式个人 AI 知识实验室（FastAPI + SQLite + React + Framer Motion）</span>
          <a
            href="./docs"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-fg-muted transition hover:text-fg"
          >
            REST API 文档
            <ArrowUpRight className="size-3.5" />
          </a>
        </div>
      </footer>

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
