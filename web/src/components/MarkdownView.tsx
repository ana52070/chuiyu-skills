import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import { headingId } from '../lib/types';

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return extractText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const raw = extractText(children).replace(/\n$/, '');

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="group relative my-4">
      <button
        type="button"
        onClick={onCopy}
        aria-label="复制代码"
        className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-fd-border bg-fd-background/90 px-2 py-1 text-xs font-medium text-fd-muted-foreground opacity-0 backdrop-blur transition hover:text-fd-foreground group-hover:opacity-100"
      >
        {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
        {copied ? '已复制' : '复制'}
      </button>
      <pre>{children}</pre>
    </div>
  );
}

export function MarkdownView({ content }: { content: string }) {
  if (!content.trim()) return null;
  return (
    <div className="fd-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children }) => <h2 id={headingId(extractText(children))}>{children}</h2>,
          h3: ({ children }) => <h3 id={headingId(extractText(children))}>{children}</h3>,
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          a: ({ href, children }) => {
            const safe = href && /^(https?:\/\/|\/|#|\.\/)/i.test(href) ? href : '#';
            const external = /^https?:\/\//i.test(safe);
            return (
              <a
                href={safe}
                target={external ? '_blank' : undefined}
                rel={external ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
