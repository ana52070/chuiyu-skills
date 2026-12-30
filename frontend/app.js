import { api, getToken, setToken } from './api.js';
import { escapeHtml, renderMarkdown } from './markdown.js';

const STATUS_LABELS = {
  favorite: '爱用',
  learning: '学习中',
  planned: '计划学习',
};

const state = {
  tab: 'overview',
  query: '',
  skillStatus: '',
  category: '',
  tag: '',
  adminUnlocked: false,
  stats: null,
  skills: [],
  terms: [],
  activeDetail: null, // { type: 'skill'|'term', item }
  editing: null, // { type: 'skill'|'term', item | null }
};

const el = (id) => document.getElementById(id);

function showToast(message, type = 'info') {
  const stack = el('toastStack');
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.textContent = message;
  stack.appendChild(node);
  setTimeout(() => node.remove(), 3200);
}

function initTheme() {
  const saved = localStorage.getItem('ai_with_me_theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('ai_with_me_theme', next);
}

function updateAuthUI() {
  const btn = el('authBtn');
  const label = el('authLabel');
  const createBtn = el('createBtn');
  const logoutBtn = el('logoutBtn');
  const editBtn = el('drawerEditBtn');
  const delBtn = el('drawerDeleteBtn');

  if (state.adminUnlocked) {
    btn.classList.add('unlocked');
    label.textContent = '已解锁管理';
    createBtn.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    if (state.activeDetail) {
      editBtn.classList.remove('hidden');
      delBtn.classList.remove('hidden');
    }
  } else {
    btn.classList.remove('unlocked');
    label.textContent = '管理解锁';
    createBtn.classList.add('hidden');
    logoutBtn.classList.add('hidden');
    editBtn.classList.add('hidden');
    delBtn.classList.add('hidden');
  }
}

async function checkStoredToken() {
  if (!getToken()) {
    state.adminUnlocked = false;
    updateAuthUI();
    return;
  }
  try {
    await api.verifyAuth();
    state.adminUnlocked = true;
  } catch {
    state.adminUnlocked = false;
  }
  updateAuthUI();
}

async function refreshData() {
  try {
    const [stats, skills, terms] = await Promise.all([
      api.getStats(),
      api.listSkills({
        q: state.query,
        status: state.tab === 'skills' ? state.skillStatus : '',
        category: state.tab === 'skills' ? state.category : '',
        tag: state.tag,
      }),
      api.listTerms({
        q: state.query,
        category: state.tab === 'terms' ? state.category : '',
        tag: state.tag,
      }),
    ]);

    state.stats = stats;
    state.skills = skills;
    state.terms = terms;

    el('navSkillsCount').textContent = stats.skills_total;
    el('navTermsCount').textContent = stats.terms_total;
    el('statSkillsTotal').textContent = stats.skills_total;
    el('statSkillsSub').textContent = `爱用 ${stats.skills_by_status.favorite || 0} · 学习中 ${stats.skills_by_status.learning || 0} · 计划 ${stats.skills_by_status.planned || 0}`;
    el('statTermsTotal').textContent = stats.terms_total;
    el('statTermsSub').textContent = `含交互动画 ${stats.terms_with_demo} 个`;

    renderFilters();
    renderContent();
  } catch (err) {
    el('contentArea').innerHTML = `<div class="empty-state">加载失败：${escapeHtml(err.message)}</div>`;
  }
}

function renderFilters() {
  const row = el('filterRow');
  const chips = [];

  if (state.tag) {
    chips.push(`<button class="filter-chip active" data-clear-tag="1">标签：${escapeHtml(state.tag)} ✕</button>`);
  }

  if (state.tab === 'skills') {
    const statusOpts = [
      ['', '全部状态'],
      ['favorite', '爱用'],
      ['learning', '学习中'],
      ['planned', '计划学习'],
    ];
    for (const [val, label] of statusOpts) {
      chips.push(
        `<button class="filter-chip ${state.skillStatus === val ? 'active' : ''}" data-status="${val}">${label}</button>`
      );
    }
    const cats = (state.stats && state.stats.skill_categories) || [];
    for (const cat of cats) {
      chips.push(
        `<button class="filter-chip ${state.category === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
      );
    }
  } else if (state.tab === 'terms') {
    chips.push(
      `<button class="filter-chip ${state.category === '' ? 'active' : ''}" data-cat="">全部分类</button>`
    );
    const cats = (state.stats && state.stats.term_categories) || [];
    for (const cat of cats) {
      chips.push(
        `<button class="filter-chip ${state.category === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
      );
    }
  }

  row.innerHTML = chips.join('');
}

function skillCardHtml(item) {
  const statusLabel = STATUS_LABELS[item.status] || item.status;
  const tags = (item.tags || []).slice(0, 4).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('');
  return `
    <button type="button" class="card" data-open-type="skill" data-open-id="${item.id}">
      <div class="card-top">
        <span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(statusLabel)}</span>
        <span class="badge badge-cat">${escapeHtml(item.category)}</span>
      </div>
      <h3>${escapeHtml(item.name)}</h3>
      <div class="card-sub">${escapeHtml(item.slug)}</div>
      <p>${escapeHtml(item.summary || '暂无简介')}</p>
      ${tags ? `<div class="tag-row">${tags}</div>` : ''}
    </button>
  `;
}

function termCardHtml(item) {
  const hasDemo = Boolean(item.demo_html && item.demo_html.trim());
  const tags = (item.tags || []).slice(0, 4).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('');
  return `
    <button type="button" class="card" data-open-type="term" data-open-id="${item.id}">
      <div class="card-top">
        ${hasDemo ? '<span class="badge badge-demo">含交互动画</span>' : '<span class="badge badge-cat">图文术语</span>'}
        <span class="badge badge-cat">${escapeHtml(item.category)}</span>
      </div>
      <h3>${escapeHtml(item.term)}</h3>
      ${item.en_term ? `<div class="card-sub">${escapeHtml(item.en_term)}</div>` : ''}
      <p>${escapeHtml(item.plain_explanation || '暂无白话讲解')}</p>
      ${tags ? `<div class="tag-row">${tags}</div>` : ''}
    </button>
  `;
}

function renderContent() {
  const area = el('contentArea');
  el('heroSection').classList.toggle('hidden', state.tab !== 'overview');

  if (state.tab === 'overview') {
    const skillsHtml = state.skills.length
      ? `<div class="card-grid">${state.skills.slice(0, 6).map(skillCardHtml).join('')}</div>`
      : '<div class="empty-state">还没有匹配的 Skill 条目。</div>';
    const termsHtml = state.terms.length
      ? `<div class="card-grid">${state.terms.slice(0, 6).map(termCardHtml).join('')}</div>`
      : '<div class="empty-state">还没有匹配的技术术语。</div>';

    area.innerHTML = `
      <div class="section-block">
        <div class="section-head">
          <h2>技术术语 · 白话与动画</h2>
          <button type="button" class="section-link" data-jump-tab="terms">查看全部 →</button>
        </div>
        ${termsHtml}
      </div>
      <div class="section-block">
        <div class="section-head">
          <h2>Skills · 爱用与学习清单</h2>
          <button type="button" class="section-link" data-jump-tab="skills">查看全部 →</button>
        </div>
        ${skillsHtml}
      </div>
    `;
    return;
  }

  if (state.tab === 'skills') {
    area.innerHTML = state.skills.length
      ? `<div class="card-grid">${state.skills.map(skillCardHtml).join('')}</div>`
      : '<div class="empty-state">没有找到符合条件的 Skill。换个关键词或清空筛选试试。</div>';
    return;
  }

  area.innerHTML = state.terms.length
    ? `<div class="card-grid">${state.terms.map(termCardHtml).join('')}</div>`
    : '<div class="empty-state">没有找到符合条件的技术术语。换个关键词或清空筛选试试。</div>';
}

function openDetail(type, item) {
  state.activeDetail = { type, item };
  const meta = el('drawerMeta');
  const title = el('drawerTitle');
  const body = el('drawerBody');

  if (type === 'skill') {
    const statusLabel = STATUS_LABELS[item.status] || item.status;
    meta.innerHTML = `
      <span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(statusLabel)}</span>
      <span class="badge badge-cat">${escapeHtml(item.category)}</span>
      <span class="badge badge-cat">${escapeHtml(item.slug)}</span>
    `;
    title.textContent = item.name;
    const tags = (item.tags || [])
      .map((t) => `<button type="button" class="tag" data-pick-tag="${escapeHtml(t)}" style="border:none;cursor:pointer;">#${escapeHtml(t)}</button>`)
      .join('');
    body.innerHTML = `
      ${item.summary ? `<div class="plain-box"><div class="plain-box-label">一句话简介</div><p>${escapeHtml(item.summary)}</p></div>` : ''}
      <dl class="info-kv">
        <dt>分类</dt><dd>${escapeHtml(item.category)}</dd>
        <dt>状态</dt><dd>${escapeHtml(statusLabel)}</dd>
        ${item.install_hint ? `<dt>使用/安装</dt><dd>${escapeHtml(item.install_hint)}</dd>` : ''}
        ${item.source_url ? `<dt>参考链接</dt><dd><a href="${escapeHtml(item.source_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.source_url)} ↗</a></dd>` : ''}
        ${tags ? `<dt>标签</dt><dd class="tag-row">${tags}</dd>` : ''}
        <dt>更新时间</dt><dd>${escapeHtml(item.updated_at.replace('T', ' ').replace('+00:00', ' UTC'))}</dd>
      </dl>
      ${item.description_md ? `<div class="prose">${renderMarkdown(item.description_md)}</div>` : ''}
    `;
  } else {
    const hasDemo = Boolean(item.demo_html && item.demo_html.trim());
    meta.innerHTML = `
      ${hasDemo ? '<span class="badge badge-demo">含交互动画</span>' : '<span class="badge badge-cat">图文术语</span>'}
      <span class="badge badge-cat">${escapeHtml(item.category)}</span>
      ${item.en_term ? `<span class="badge badge-cat">${escapeHtml(item.en_term)}</span>` : ''}
    `;
    title.textContent = item.term;
    const tags = (item.tags || [])
      .map((t) => `<button type="button" class="tag" data-pick-tag="${escapeHtml(t)}" style="border:none;cursor:pointer;">#${escapeHtml(t)}</button>`)
      .join('');
    body.innerHTML = `
      ${item.plain_explanation ? `<div class="plain-box"><div class="plain-box-label">白话讲解</div><p>${escapeHtml(item.plain_explanation)}</p></div>` : ''}
      ${hasDemo ? `
        <div class="demo-box">
          <div class="demo-toolbar">
            <span>动画交互演示（沙箱隔离运行）</span>
            <div class="demo-toolbar-btns">
              <button type="button" class="btn-ghost" id="demoReloadBtn">重新播放</button>
              <button type="button" class="btn-ghost" id="demoExpandBtn">全屏查看</button>
            </div>
          </div>
          <iframe class="demo-frame" id="drawerDemoFrame" sandbox="allow-scripts" title="${escapeHtml(item.term)} 交互动画"></iframe>
        </div>
      ` : ''}
      ${item.deep_dive_md ? `<div class="prose">${renderMarkdown(item.deep_dive_md)}</div>` : ''}
      ${tags ? `<div class="tag-row">${tags}</div>` : ''}
      <dl class="info-kv">
        <dt>Slug</dt><dd><code>${escapeHtml(item.slug)}</code></dd>
        <dt>更新时间</dt><dd>${escapeHtml(item.updated_at.replace('T', ' ').replace('+00:00', ' UTC'))}</dd>
      </dl>
    `;

    if (hasDemo) {
      const frame = el('drawerDemoFrame');
      frame.srcdoc = item.demo_html;
      el('demoReloadBtn').addEventListener('click', () => {
        frame.srcdoc = '';
        requestAnimationFrame(() => { frame.srcdoc = item.demo_html; });
      });
      el('demoExpandBtn').addEventListener('click', () => {
        el('demoFullscreenTitle').textContent = `${item.term} · 全屏交互动画`;
        el('demoFullscreenFrame').srcdoc = item.demo_html;
        el('demoFullscreenOverlay').classList.remove('hidden');
      });
    }
  }

  updateAuthUI();
  el('detailOverlay').classList.remove('hidden');
}

function closeDetail() {
  state.activeDetail = null;
  el('detailOverlay').classList.add('hidden');
  el('drawerBody').innerHTML = '';
}

function openEditor(type, item = null) {
  state.editing = { type, item };
  el('editorTitle').textContent = item ? `编辑${type === 'skill' ? ' Skill' : '术语'}` : '新增知识条目';
  el('editorError').classList.add('hidden');

  const sw = el('editorTypeSwitch');
  sw.classList.toggle('hidden', Boolean(item));
  sw.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.etype === type);
  });

  renderEditorFields(type, item);
  el('editorOverlay').classList.remove('hidden');
}

function renderEditorFields(type, item) {
  const form = el('editorForm');
  const tagsVal = item ? (item.tags || []).join(', ') : '';

  if (type === 'skill') {
    form.innerHTML = `
      <div class="form-row">
        <label class="field">
          <span>Slug（kebab-case，必填）</span>
          <input name="slug" value="${escapeHtml(item?.slug || '')}" placeholder="如 my-skill" required />
        </label>
        <label class="field">
          <span>名称（必填）</span>
          <input name="name" value="${escapeHtml(item?.name || '')}" placeholder="Skill 展示名称" required />
        </label>
      </div>
      <div class="form-row">
        <label class="field">
          <span>分类</span>
          <input name="category" value="${escapeHtml(item?.category || 'general')}" placeholder="如 规划设计 / 工程排错" />
        </label>
        <label class="field">
          <span>状态</span>
          <select name="status">
            <option value="favorite" ${item?.status === 'favorite' ? 'selected' : ''}>爱用</option>
            <option value="learning" ${!item || item?.status === 'learning' ? 'selected' : ''}>学习中</option>
            <option value="planned" ${item?.status === 'planned' ? 'selected' : ''}>计划学习</option>
          </select>
        </label>
      </div>
      <label class="field">
        <span>一句话简介</span>
        <input name="summary" value="${escapeHtml(item?.summary || '')}" placeholder="这个 Skill 解决什么问题、何时用它" />
      </label>
      <div class="form-row">
        <label class="field">
          <span>来源链接（可选）</span>
          <input name="source_url" value="${escapeHtml(item?.source_url || '')}" placeholder="https://..." />
        </label>
        <label class="field">
          <span>标签（逗号分隔）</span>
          <input name="tags" value="${escapeHtml(tagsVal)}" placeholder="规划, 高频" />
        </label>
      </div>
      <label class="field">
        <span>使用 / 安装提示</span>
        <input name="install_hint" value="${escapeHtml(item?.install_hint || '')}" placeholder="如何启用或调用" />
      </label>
      <label class="field">
        <span>详细说明（Markdown）</span>
        <textarea name="description_md" rows="7" placeholder="## 为什么爱用&#10;...">${escapeHtml(item?.description_md || '')}</textarea>
      </label>
      <div class="modal-footer">
        <button type="button" class="btn-ghost" id="editorCancelBtn">取消</button>
        <button type="submit" class="btn-primary">${item ? '保存修改' : '创建 Skill'}</button>
      </div>
    `;
  } else {
    form.innerHTML = `
      <div class="form-row">
        <label class="field">
          <span>Slug（kebab-case，必填）</span>
          <input name="slug" value="${escapeHtml(item?.slug || '')}" placeholder="如 context-window" required />
        </label>
        <label class="field">
          <span>术语名称（必填）</span>
          <input name="term" value="${escapeHtml(item?.term || '')}" placeholder="如 上下文窗口" required />
        </label>
      </div>
      <div class="form-row">
        <label class="field">
          <span>英文原名（可选）</span>
          <input name="en_term" value="${escapeHtml(item?.en_term || '')}" placeholder="Context Window" />
        </label>
        <label class="field">
          <span>分类</span>
          <input name="category" value="${escapeHtml(item?.category || 'LLM 基础')}" placeholder="如 LLM 基础 / Agent 架构" />
        </label>
      </div>
      <label class="field">
        <span>白话讲解</span>
        <textarea name="plain_explanation" rows="3" placeholder="用大白话、生活比喻讲清这个术语是什么">${escapeHtml(item?.plain_explanation || '')}</textarea>
      </label>
      <label class="field">
        <span>标签（逗号分隔）</span>
        <input name="tags" value="${escapeHtml(tagsVal)}" placeholder="入门, 上下文" />
      </label>
      <label class="field">
        <span>进阶笔记（Markdown）</span>
        <textarea name="deep_dive_md" rows="5" placeholder="## 核心要点&#10;...">${escapeHtml(item?.deep_dive_md || '')}</textarea>
      </label>
      <label class="field">
        <span>交互动画 HTML（可选，独立运行于沙箱 iframe）</span>
        <textarea name="demo_html" class="mono" rows="8" placeholder="<!DOCTYPE html>... 内联 CSS 与 JS 的完整互动演示">${escapeHtml(item?.demo_html || '')}</textarea>
      </label>
      <div class="modal-footer">
        <button type="button" class="btn-ghost" id="editorCancelBtn">取消</button>
        <button type="submit" class="btn-primary">${item ? '保存修改' : '创建术语'}</button>
      </div>
    `;
  }

  el('editorCancelBtn').addEventListener('click', closeEditor);
}

function closeEditor() {
  state.editing = null;
  el('editorOverlay').classList.add('hidden');
}

function parseTagsInput(raw) {
  return String(raw || '')
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function switchTab(tab) {
  state.tab = tab;
  state.category = '';
  state.skillStatus = '';
  document.querySelectorAll('.nav-pill').forEach((p) => {
    p.classList.toggle('active', p.dataset.tab === tab);
  });
  refreshData();
}

function bindEvents() {
  el('themeBtn').addEventListener('click', toggleTheme);
  el('brandLink').addEventListener('click', (e) => {
    e.preventDefault();
    state.query = '';
    state.tag = '';
    el('searchInput').value = '';
    switchTab('overview');
  });

  document.querySelectorAll('.nav-pill').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  let searchTimer = null;
  el('searchInput').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = e.target.value.trim();
      refreshData();
    }, 180);
  });

  el('filterRow').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.clearTag) {
      state.tag = '';
    } else if (btn.dataset.status !== undefined) {
      state.skillStatus = btn.dataset.status;
    } else if (btn.dataset.cat !== undefined) {
      state.category = state.category === btn.dataset.cat && btn.dataset.cat !== '' ? '' : btn.dataset.cat;
    }
    refreshData();
  });

  el('contentArea').addEventListener('click', async (e) => {
    const jump = e.target.closest('[data-jump-tab]');
    if (jump) {
      switchTab(jump.dataset.jumpTab);
      return;
    }
    const card = e.target.closest('[data-open-type]');
    if (!card) return;
    const type = card.dataset.openType;
    const id = card.dataset.openId;
    try {
      const item = type === 'skill' ? await api.getSkill(id) : await api.getTerm(id);
      openDetail(type, item);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  el('drawerBody').addEventListener('click', (e) => {
    const tagBtn = e.target.closest('[data-pick-tag]');
    if (!tagBtn) return;
    state.tag = tagBtn.dataset.pickTag;
    closeDetail();
    refreshData();
  });

  el('drawerCloseBtn').addEventListener('click', closeDetail);
  el('detailOverlay').addEventListener('click', (e) => {
    if (e.target === el('detailOverlay')) closeDetail();
  });

  el('drawerEditBtn').addEventListener('click', () => {
    if (!state.activeDetail) return;
    openEditor(state.activeDetail.type, state.activeDetail.item);
  });

  el('drawerDeleteBtn').addEventListener('click', async () => {
    if (!state.activeDetail) return;
    const { type, item } = state.activeDetail;
    const label = type === 'skill' ? item.name : item.term;
    if (!window.confirm(`确定删除「${label}」吗？此操作不可撤销。`)) return;
    try {
      if (type === 'skill') await api.deleteSkill(item.id);
      else await api.deleteTerm(item.id);
      showToast('已删除', 'success');
      closeDetail();
      await refreshData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  el('demoFullscreenClose').addEventListener('click', () => {
    el('demoFullscreenOverlay').classList.add('hidden');
    el('demoFullscreenFrame').srcdoc = '';
  });
  el('demoFullscreenOverlay').addEventListener('click', (e) => {
    if (e.target === el('demoFullscreenOverlay')) {
      el('demoFullscreenOverlay').classList.add('hidden');
      el('demoFullscreenFrame').srcdoc = '';
    }
  });

  // Auth modal
  el('authBtn').addEventListener('click', () => {
    el('authError').classList.add('hidden');
    el('tokenInput').value = getToken();
    el('authModalOverlay').classList.remove('hidden');
  });
  el('authModalClose').addEventListener('click', () => el('authModalOverlay').classList.add('hidden'));
  el('authModalOverlay').addEventListener('click', (e) => {
    if (e.target === el('authModalOverlay')) el('authModalOverlay').classList.add('hidden');
  });
  el('logoutBtn').addEventListener('click', () => {
    setToken('');
    state.adminUnlocked = false;
    updateAuthUI();
    el('authModalOverlay').classList.add('hidden');
    showToast('已退出管理模式');
  });
  el('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = el('authError');
    errBox.classList.add('hidden');
    const token = el('tokenInput').value.trim();
    setToken(token);
    try {
      await api.verifyAuth();
      state.adminUnlocked = true;
      updateAuthUI();
      el('authModalOverlay').classList.add('hidden');
      showToast('已解锁管理权限', 'success');
    } catch (err) {
      setToken('');
      state.adminUnlocked = false;
      updateAuthUI();
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  });

  // Create / Edit modal
  el('createBtn').addEventListener('click', () => {
    const defaultType = state.tab === 'skills' ? 'skill' : 'term';
    openEditor(defaultType, null);
  });
  el('editorClose').addEventListener('click', closeEditor);
  el('editorOverlay').addEventListener('click', (e) => {
    if (e.target === el('editorOverlay')) closeEditor();
  });
  el('editorTypeSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !state.editing || state.editing.item) return;
    const type = btn.dataset.etype;
    state.editing.type = type;
    el('editorTypeSwitch').querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.etype === type);
    });
    renderEditorFields(type, null);
  });
  el('editorForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.editing) return;
    const errBox = el('editorError');
    errBox.classList.add('hidden');
    const fd = new FormData(e.target);
    const { type, item } = state.editing;

    const payload = type === 'skill'
      ? {
          slug: fd.get('slug'),
          name: fd.get('name'),
          category: fd.get('category') || 'general',
          status: fd.get('status') || 'learning',
          summary: fd.get('summary') || '',
          source_url: fd.get('source_url') || '',
          install_hint: fd.get('install_hint') || '',
          description_md: fd.get('description_md') || '',
          tags: parseTagsInput(fd.get('tags')),
        }
      : {
          slug: fd.get('slug'),
          term: fd.get('term'),
          en_term: fd.get('en_term') || '',
          category: fd.get('category') || 'LLM 基础',
          plain_explanation: fd.get('plain_explanation') || '',
          deep_dive_md: fd.get('deep_dive_md') || '',
          demo_html: fd.get('demo_html') || '',
          tags: parseTagsInput(fd.get('tags')),
        };

    try {
      let saved;
      if (type === 'skill') {
        saved = item ? await api.updateSkill(item.id, payload) : await api.createSkill(payload);
      } else {
        saved = item ? await api.updateTerm(item.id, payload) : await api.createTerm(payload);
      }
      showToast(item ? '已保存修改' : '已创建条目', 'success');
      closeEditor();
      await refreshData();
      openDetail(type, saved);
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      el('searchInput').focus();
    } else if (e.key === 'Escape') {
      if (!el('demoFullscreenOverlay').classList.contains('hidden')) {
        el('demoFullscreenOverlay').classList.add('hidden');
        el('demoFullscreenFrame').srcdoc = '';
      } else if (!el('editorOverlay').classList.contains('hidden')) {
        closeEditor();
      } else if (!el('authModalOverlay').classList.contains('hidden')) {
        el('authModalOverlay').classList.add('hidden');
      } else if (!el('detailOverlay').classList.contains('hidden')) {
        closeDetail();
      }
    }
  });
}

async function bootstrap() {
  initTheme();
  bindEvents();
  await checkStoredToken();
  await refreshData();
}

bootstrap();
