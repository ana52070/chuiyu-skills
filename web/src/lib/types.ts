import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type SkillStatus = 'favorite' | 'learning' | 'planned';

export interface Skill {
  id: number;
  slug: string;
  name: string;
  category: string;
  status: SkillStatus;
  summary: string;
  description_md: string;
  source_url: string;
  install_hint: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Term {
  id: number;
  slug: string;
  term: string;
  en_term: string;
  category: string;
  plain_explanation: string;
  deep_dive_md: string;
  demo_html: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Stats {
  skills_total: number;
  skills_by_status: Record<SkillStatus, number>;
  skill_categories: string[];
  terms_total: number;
  terms_with_demo: number;
  term_categories: string[];
}

export const STATUS_META: Record<
  SkillStatus,
  { label: string; badgeClass: string; dotClass: string; order: number }
> = {
  favorite: {
    label: '爱用',
    badgeClass:
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    order: 0,
  },
  learning: {
    label: '学习中',
    badgeClass:
      'border-fd-primary/30 bg-fd-primary/10 text-fd-primary',
    dotClass: 'bg-fd-primary',
    order: 1,
  },
  planned: {
    label: '计划学习',
    badgeClass:
      'border-fd-border bg-fd-muted text-fd-muted-foreground',
    dotClass: 'bg-fd-muted-foreground/60',
    order: 2,
  },
};

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export function headingId(text: string): string {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-') || 'section'
  );
}

export function extractToc(md: string): TocItem[] {
  const lines = String(md || '').split('\n');
  const items: TocItem[] = [];
  let inCode = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/[`*_~]/g, '');
      items.push({ id: headingId(text), text, level });
    }
  }
  return items;
}

export function formatDate(iso: string): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}
