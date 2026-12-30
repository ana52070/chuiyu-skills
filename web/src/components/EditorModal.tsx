import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Code2, Eye, Wrench, X } from 'lucide-react';
import { api } from '../lib/api';
import { cn, type Skill, type SkillStatus, type Term } from '../lib/types';

interface EditorModalProps {
  open: boolean;
  initialType: 'skill' | 'term';
  editingSkill?: Skill | null;
  editingTerm?: Term | null;
  onClose: () => void;
  onSaved: (result: { type: 'skill'; item: Skill } | { type: 'term'; item: Term }) => void;
}

export function EditorModal({
  open,
  initialType,
  editingSkill,
  editingTerm,
  onClose,
  onSaved,
}: EditorModalProps) {
  const isEditing = Boolean(editingSkill || editingTerm);
  const [type, setType] = useState<'skill' | 'term'>(initialType);
  const [demoTab, setDemoTab] = useState<'code' | 'preview'>('code');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Shared + Skill fields
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<SkillStatus>('learning');
  const [summary, setSummary] = useState('');
  const [descriptionMd, setDescriptionMd] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [installHint, setInstallHint] = useState('');
  const [tags, setTags] = useState('');

  // Term fields
  const [term, setTerm] = useState('');
  const [enTerm, setEnTerm] = useState('');
  const [plain, setPlain] = useState('');
  const [deepDiveMd, setDeepDiveMd] = useState('');
  const [demoHtml, setDemoHtml] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setDemoTab('code');
    if (editingSkill) {
      setType('skill');
      setSlug(editingSkill.slug);
      setName(editingSkill.name);
      setCategory(editingSkill.category);
      setStatus(editingSkill.status);
      setSummary(editingSkill.summary);
      setDescriptionMd(editingSkill.description_md);
      setSourceUrl(editingSkill.source_url);
      setInstallHint(editingSkill.install_hint);
      setTags(editingSkill.tags.join(', '));
    } else if (editingTerm) {
      setType('term');
      setSlug(editingTerm.slug);
      setTerm(editingTerm.term);
      setEnTerm(editingTerm.en_term);
      setCategory(editingTerm.category);
      setPlain(editingTerm.plain_explanation);
      setDeepDiveMd(editingTerm.deep_dive_md);
      setDemoHtml(editingTerm.demo_html);
      setTags(editingTerm.tags.join(', '));
    } else {
      setType(initialType);
      setSlug('');
      setName('');
      setCategory(initialType === 'skill' ? '规划设计' : 'LLM 基础');
      setStatus('learning');
      setSummary('');
      setDescriptionMd('');
      setSourceUrl('');
      setInstallHint('');
      setTerm('');
      setEnTerm('');
      setPlain('');
      setDeepDiveMd('');
      setDemoHtml('');
      setTags('');
    }
  }, [open, initialType, editingSkill, editingTerm]);

  if (!open) return null;

  const parseTags = (raw: string) =>
    raw
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (type === 'skill') {
        const payload = {
          slug: slug.trim(),
          name: name.trim(),
          category: category.trim() || 'general',
          status,
          summary: summary.trim(),
          description_md: descriptionMd,
          source_url: sourceUrl.trim(),
          install_hint: installHint.trim(),
          tags: parseTags(tags),
        };
        const saved = editingSkill
          ? await api.updateSkill(editingSkill.id, payload)
          : await api.createSkill(payload);
        onSaved({ type: 'skill', item: saved });
      } else {
        const payload = {
          slug: slug.trim(),
          term: term.trim(),
          en_term: enTerm.trim(),
          category: category.trim() || 'LLM 基础',
          plain_explanation: plain.trim(),
          deep_dive_md: deepDiveMd,
          demo_html: demoHtml,
          tags: parseTags(tags),
        };
        const saved = editingTerm
          ? await api.updateTerm(editingTerm.id, payload)
          : await api.createTerm(payload);
        onSaved({ type: 'term', item: saved });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-fd-border bg-fd-background px-3 py-2 text-sm text-fd-foreground outline-none transition focus:border-fd-primary focus:ring-2 focus:ring-fd-primary/20';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-fd-border bg-fd-popover text-fd-popover-foreground shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-fd-border px-5 py-3.5">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold">
              {isEditing ? `编辑${type === 'skill' ? ' Skill' : '技术术语'}` : '新增知识条目'}
            </h3>
            {!isEditing && (
              <div className="inline-flex rounded-lg border border-fd-border bg-fd-muted p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setType('term');
                    setCategory('LLM 基础');
                  }}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition',
                    type === 'term'
                      ? 'bg-fd-background text-fd-foreground shadow-xs'
                      : 'text-fd-muted-foreground hover:text-fd-foreground'
                  )}
                >
                  <BookOpen className="size-3.5" />
                  技术术语
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType('skill');
                    setCategory('规划设计');
                  }}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition',
                    type === 'skill'
                      ? 'bg-fd-background text-fd-foreground shadow-xs'
                      : 'text-fd-muted-foreground hover:text-fd-foreground'
                  )}
                >
                  <Wrench className="size-3.5" />
                  Skill
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="inline-flex size-7 items-center justify-center rounded-md text-fd-muted-foreground transition hover:bg-fd-accent hover:text-fd-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="fd-scroll flex-1 space-y-4 overflow-y-auto p-5">
          {type === 'skill' ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Slug（kebab-case）</span>
                  <input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="my-skill" className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">名称</span>
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Skill 展示名称" className={inputCls} />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">分类</span>
                  <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="规划设计 / 工程排错" className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">状态</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value as SkillStatus)} className={inputCls}>
                    <option value="favorite">爱用</option>
                    <option value="learning">学习中</option>
                    <option value="planned">计划学习</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">一句话简介</span>
                <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="这个 Skill 解决什么问题、何时启用" className={inputCls} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">参考链接（可选）</span>
                  <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">标签（逗号分隔）</span>
                  <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="规划, 高频" className={inputCls} />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">使用 / 安装说明</span>
                <input value={installHint} onChange={(e) => setInstallHint(e.target.value)} placeholder="如何启用或调用" className={inputCls} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">详细笔记（Markdown）</span>
                <textarea rows={7} value={descriptionMd} onChange={(e) => setDescriptionMd(e.target.value)} placeholder="## 适用场景" className={inputCls} />
              </label>
            </>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Slug（kebab-case）</span>
                  <input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="context-window" className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">术语名称</span>
                  <input required value={term} onChange={(e) => setTerm(e.target.value)} placeholder="上下文窗口" className={inputCls} />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">英文原名（可选）</span>
                  <input value={enTerm} onChange={(e) => setEnTerm(e.target.value)} placeholder="Context Window" className={inputCls} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">分类</span>
                  <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="LLM 基础 / Agent 架构" className={inputCls} />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">白话讲解</span>
                <textarea rows={3} value={plain} onChange={(e) => setPlain(e.target.value)} placeholder="用生活比喻讲清是什么、解决什么痛点" className={inputCls} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">标签（逗号分隔）</span>
                <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="入门, 上下文" className={inputCls} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">进阶笔记（Markdown）</span>
                <textarea rows={5} value={deepDiveMd} onChange={(e) => setDeepDiveMd(e.target.value)} placeholder="## 核心要点" className={inputCls} />
              </label>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">交互动画 HTML（沙箱 iframe 隔离）</span>
                  <div className="inline-flex rounded-md border border-fd-border bg-fd-muted p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setDemoTab('code')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded px-2 py-0.5',
                        demoTab === 'code' ? 'bg-fd-background text-fd-foreground shadow-xs' : 'text-fd-muted-foreground'
                      )}
                    >
                      <Code2 className="size-3" />
                      源码
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoTab('preview')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded px-2 py-0.5',
                        demoTab === 'preview' ? 'bg-fd-background text-fd-foreground shadow-xs' : 'text-fd-muted-foreground'
                      )}
                    >
                      <Eye className="size-3" />
                      实时预览
                    </button>
                  </div>
                </div>
                {demoTab === 'code' ? (
                  <textarea
                    rows={8}
                    value={demoHtml}
                    onChange={(e) => setDemoHtml(e.target.value)}
                    placeholder="<!DOCTYPE html><html>... 内联 CSS & JS 的自包含交互演示</html>"
                    className={cn(inputCls, 'font-mono text-xs')}
                  />
                ) : demoHtml.trim() ? (
                  <div className="overflow-hidden rounded-lg border border-fd-border bg-white">
                    <iframe
                      srcDoc={demoHtml}
                      sandbox="allow-scripts"
                      title="动画预览"
                      className="h-[340px] w-full border-0"
                    />
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-fd-border py-10 text-center text-xs text-fd-muted-foreground">
                    暂无 HTML 动画代码
                  </div>
                )}
              </div>
            </>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-fd-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-fd-border px-3.5 py-1.5 text-xs font-medium text-fd-muted-foreground transition hover:bg-fd-accent hover:text-fd-foreground"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-fd-primary px-4 py-1.5 text-xs font-semibold text-fd-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {saving ? '保存中...' : isEditing ? '保存修改' : '立即创建'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
