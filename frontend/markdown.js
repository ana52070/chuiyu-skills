/**
 * Minimal, XSS-safe Markdown renderer (escapes raw HTML before formatting).
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeUrl(raw) {
  const trimmed = raw.trim();
  if (/^(https?:\/\/|\/|#|\.\/)/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return '#';
}

function formatInline(escapedText) {
  let s = escapedText;
  // Inline code
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Bold
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  // Links
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => {
    const href = safeUrl(url.replaceAll('&amp;', '&'));
    const external = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${href}"${external}>${label}</a>`;
  });
  return s;
}

export function renderMarkdown(md) {
  const raw = String(md ?? '').replaceAll('\r\n', '\n').trim();
  if (!raw) return '';

  const lines = raw.split('\n');
  const out = [];
  let inCode = false;
  let codeBuf = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };

  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      closeLists();
      if (!inCode) {
        inCode = true;
        codeBuf = [];
      } else {
        out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      codeBuf.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }

    if (/^###\s+/.test(trimmed)) {
      closeLists();
      out.push(`<h3>${formatInline(escapeHtml(trimmed.replace(/^###\s+/, '')))}</h3>`);
      continue;
    }
    if (/^##\s+/.test(trimmed)) {
      closeLists();
      out.push(`<h2>${formatInline(escapeHtml(trimmed.replace(/^##\s+/, '')))}</h2>`);
      continue;
    }
    if (/^#\s+/.test(trimmed)) {
      closeLists();
      out.push(`<h1>${formatInline(escapeHtml(trimmed.replace(/^#\s+/, '')))}</h1>`);
      continue;
    }
    if (/^>\s*/.test(trimmed)) {
      closeLists();
      out.push(`<blockquote>${formatInline(escapeHtml(trimmed.replace(/^>\s*/, '')))}</blockquote>`);
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li>${formatInline(escapeHtml(trimmed.replace(/^[-*]\s+/, '')))}</li>`);
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push('<ol>'); inOl = true; }
      out.push(`<li>${formatInline(escapeHtml(trimmed.replace(/^\d+\.\s+/, '')))}</li>`);
      continue;
    }

    closeLists();
    out.push(`<p>${formatInline(escapeHtml(trimmed))}</p>`);
  }

  closeLists();
  if (inCode) {
    out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
  }
  return out.join('\n');
}
