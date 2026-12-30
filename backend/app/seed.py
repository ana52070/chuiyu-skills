"""Seed initial demo Skills and Technical Terms with interactive HTML animations."""

from __future__ import annotations

from .db import dump_tags, get_conn, utc_now_iso

RAG_DEMO_HTML = r"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%);
    color: #0f172a;
    padding: 18px;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 14px;
  }
  .header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
  .title { font-size: 14px; font-weight: 700; color: #312e81; }
  .controls { display: flex; gap: 6px; }
  button {
    border: 1px solid #c7d2fe; background: #fff; color: #3730a3;
    padding: 5px 10px; border-radius: 8px; font-size: 12px; font-weight: 600;
    cursor: pointer; transition: all .2s ease;
  }
  button:hover { background: #e0e7ff; }
  button.primary { background: #4f46e5; border-color: #4f46e5; color: #fff; }
  button.primary:hover { background: #4338ca; }
  .flow {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    position: relative;
    align-items: stretch;
  }
  @media (max-width: 640px) { .flow { grid-template-columns: 1fr 1fr; } }
  .node {
    background: rgba(255,255,255,.85);
    border: 2px solid #e2e8f0;
    border-radius: 14px;
    padding: 12px 10px;
    cursor: pointer;
    transition: all .35s cubic-bezier(.22,1,.36,1);
    display: flex; flex-direction: column; gap: 6px;
    position: relative;
  }
  .node .badge {
    width: 24px; height: 24px; border-radius: 999px;
    background: #e2e8f0; color: #475569;
    font-size: 12px; font-weight: 700;
    display: inline-flex; align-items: center; justify-content: center;
    transition: all .35s ease;
  }
  .node .label { font-size: 13px; font-weight: 700; }
  .node .sub { font-size: 11px; color: #64748b; line-height: 1.4; }
  .node.done { border-color: #a5b4fc; background: #fff; }
  .node.done .badge { background: #6366f1; color: #fff; }
  .node.active {
    border-color: #4f46e5;
    background: #fff;
    transform: translateY(-4px) scale(1.02);
    box-shadow: 0 10px 24px rgba(79, 70, 229, .18);
  }
  .node.active .badge { background: #4f46e5; color: #fff; animation: pulse 1.2s infinite; }
  @keyframes pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(79,70,229,.45); }
    50% { box-shadow: 0 0 0 8px rgba(79,70,229,0); }
  }
  .progress-wrap { height: 6px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
  .progress-bar { height: 100%; width: 25%; background: linear-gradient(90deg, #6366f1, #06b6d4); border-radius: 999px; transition: width .45s ease; }
  .detail {
    background: #fff; border: 1px solid #e2e8f0; border-radius: 12px;
    padding: 12px 14px; display: flex; flex-direction: column; gap: 6px;
    box-shadow: 0 4px 12px rgba(15,23,42,.04);
  }
  .detail-title { font-size: 13px; font-weight: 700; color: #4338ca; }
  .detail-desc { font-size: 12.5px; color: #334155; line-height: 1.55; }
  .packet {
    margin-top: 4px; background: #0f172a; color: #e2e8f0;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px; padding: 8px 10px; border-radius: 8px;
    line-height: 1.5; white-space: pre-wrap;
  }
  .kw { color: #7dd3fc; }
  .ok { color: #86efac; }
</style>
</head>
<body>
  <div class="header">
    <div class="title">🎬 RAG 检索增强生成 · 分步演示（可点击任意步骤）</div>
    <div class="controls">
      <button id="prevBtn">上一步</button>
      <button id="playBtn" class="primary">暂停</button>
      <button id="nextBtn">下一步</button>
    </div>
  </div>

  <div class="progress-wrap"><div class="progress-bar" id="bar"></div></div>

  <div class="flow" id="flow">
    <div class="node" data-step="0">
      <span class="badge">1</span>
      <div class="label">用户提问</div>
      <div class="sub">把问题转为向量坐标</div>
    </div>
    <div class="node" data-step="1">
      <span class="badge">2</span>
      <div class="label">检索知识库</div>
      <div class="sub">找出最相关的文档片段</div>
    </div>
    <div class="node" data-step="2">
      <span class="badge">3</span>
      <div class="label">拼接上下文</div>
      <div class="sub">参考资料 + 原问题一起送给 AI</div>
    </div>
    <div class="node" data-step="3">
      <span class="badge">4</span>
      <div class="label">有据可依地回答</div>
      <div class="sub">减少胡说八道，附来源引用</div>
    </div>
  </div>

  <div class="detail">
    <div class="detail-title" id="dTitle"></div>
    <div class="detail-desc" id="dDesc"></div>
    <div class="packet" id="dCode"></div>
  </div>

<script>
const steps = [
  {
    title: "步骤 1 · 把你的问题翻成「语义向量」",
    desc: "就像先理解问题的意思而不是死匹配关键字，系统会用 Embedding 模型把问题变成一串数字坐标，方便去知识库里找意思相近的段落。",
    code: '问题: "公司报销餐费的上限是多少？"\n向量: [0.18, -0.42, 0.77, 0.05, ...]'
  },
  {
    title: "步骤 2 · 在知识库中捞出 Top-K 相关片段",
    desc: "向量数据库快速比对相似度，把最像的 2–3 段真实制度文件捞出来——相当于先帮 AI「翻开书到正确那一页」。",
    code: '命中片段 #1 (相似度 0.91): 《差旅报销规范 v3》第 4 条\n  "工作日出差餐补上限为 100 元/人/天，需附电子发票。"\n命中片段 #2 (相似度 0.76): 《发票抬头说明》'
  },
  {
    title: "步骤 3 · 把参考资料塞进 Prompt",
    desc: "系统把「查到的原文」和「你的原问题」拼成一条完整的提示词，明确要求 AI 优先依据这些资料作答，不要凭空编造。",
    code: '[System] 仅基于以下资料回答，若无依据请说明。\n[Context] 工作日出差餐补上限为 100 元/人/天...\n[User] 公司报销餐费的上限是多少？'
  },
  {
    title: "步骤 4 · 生成精准、可追溯的回答",
    desc: "LLM 根据刚塞进来的最新资料组织自然语言答案，并顺手附上出处，既解决模型知识过期问题，也大幅降低「幻觉」。",
    code: '回答: 工作日出差餐补上限为 100 元/人/天，\n      报销时需附电子发票。\n来源: 《差旅报销规范 v3》第 4 条'
  }
];

let current = 0;
let playing = true;
const nodes = Array.from(document.querySelectorAll('.node'));
const bar = document.getElementById('bar');
const dTitle = document.getElementById('dTitle');
const dDesc = document.getElementById('dDesc');
const dCode = document.getElementById('dCode');
const playBtn = document.getElementById('playBtn');

function render(idx) {
  current = (idx + steps.length) % steps.length;
  nodes.forEach((n, i) => {
    n.classList.toggle('active', i === current);
    n.classList.toggle('done', i < current);
  });
  bar.style.width = ((current + 1) / steps.length * 100) + '%';
  dTitle.textContent = steps[current].title;
  dDesc.textContent = steps[current].desc;
  dCode.textContent = steps[current].code;
}

nodes.forEach((n, i) => n.addEventListener('click', () => { render(i); }));
document.getElementById('prevBtn').addEventListener('click', () => render(current - 1));
document.getElementById('nextBtn').addEventListener('click', () => render(current + 1));
playBtn.addEventListener('click', () => {
  playing = !playing;
  playBtn.textContent = playing ? '暂停' : '自动播放';
});

render(0);
setInterval(() => { if (playing) render(current + 1); }, 3200);
</script>
</body>
</html>
"""

TOKEN_DEMO_HTML = r"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    background: linear-gradient(135deg, #f8fafc 0%, #ecfeff 100%);
    color: #0f172a; padding: 18px; min-height: 100vh;
    display: flex; flex-direction: column; justify-content: center; gap: 12px;
  }
  .title { font-size: 14px; font-weight: 700; color: #0f766e; }
  .presets { display: flex; flex-wrap: wrap; gap: 6px; }
  .preset {
    border: 1px solid #99f6e4; background: #fff; color: #0f766e;
    border-radius: 999px; padding: 4px 10px; font-size: 11.5px; cursor: pointer; font-weight: 600;
  }
  .preset:hover { background: #ccfbf1; }
  input[type="text"] {
    width: 100%; border: 1.5px solid #cbd5e1; border-radius: 10px;
    padding: 9px 12px; font-size: 13px; background: #fff; outline: none;
    transition: border-color .2s;
  }
  input[type="text"]:focus { border-color: #0d9488; }
  .chips {
    min-height: 76px; background: #fff; border: 1px solid #e2e8f0;
    border-radius: 12px; padding: 12px; display: flex; flex-wrap: wrap; gap: 6px; align-content: flex-start;
  }
  .tok {
    display: inline-flex; flex-direction: column; align-items: center;
    padding: 4px 7px; border-radius: 8px; font-size: 13px; font-weight: 600;
    animation: pop .25s ease both;
    border: 1px solid rgba(15,23,42,.08);
  }
  .tok small { font-size: 9.5px; font-weight: 500; opacity: .65; margin-top: 1px; font-family: ui-monospace, monospace; }
  @keyframes pop {
    from { opacity: 0; transform: translateY(6px) scale(.92); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .stat {
    background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 10px;
  }
  .stat-k { font-size: 11px; color: #64748b; }
  .stat-v { font-size: 16px; font-weight: 800; color: #0f766e; margin-top: 2px; }
  .note { font-size: 11.5px; color: #475569; line-height: 1.45; }
</style>
</head>
<body>
  <div class="title">🧩 Token 词元切分 · 互动演示（自己输入试试）</div>
  <div class="presets">
    <button class="preset" data-text="大模型其实是在预测下一个 Token！">中文短句</button>
    <button class="preset" data-text="AI agents turn natural language into actions.">英文短句</button>
    <button class="preset" data-text="RAG + MCP = 更聪明的个人知识库">中英混合</button>
  </div>
  <input id="inp" type="text" value="RAG + MCP = 更聪明的个人知识库" placeholder="输入任意文字观察切分效果..." />
  <div class="chips" id="chips"></div>
  <div class="stats">
    <div class="stat"><div class="stat-k">字符数</div><div class="stat-v" id="chars">0</div></div>
    <div class="stat"><div class="stat-k">估算 Token 数</div><div class="stat-v" id="toks">0</div></div>
    <div class="stat"><div class="stat-k">占 128k 窗口</div><div class="stat-v" id="pct">0%</div></div>
  </div>
  <div class="note">提示：真实 Tokenizer（如 BPE）会按词频词表切分，此处为教学级近似模拟——可以看到英文常按单词/词根切分，中文常按字或常见双字词切分。</div>

<script>
const palette = ['#dbeafe','#fce7f3','#dcfce7','#fef3c7','#ede9fe','#ffedd5','#cffafe','#f1f5f9'];
const commonZh = ['个人','知识','模型','预测','聪明','其实','工作','系统','说明','演示'];
function pseudoTokenize(text) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[A-Za-z0-9]/.test(ch)) {
      let j = i;
      while (j < text.length && /[A-Za-z0-9]/.test(text[j]) && j - i < 7) j++;
      tokens.push(text.slice(i, j));
      i = j;
      continue;
    }
    const two = text.slice(i, i + 2);
    if (commonZh.includes(two)) {
      tokens.push(two);
      i += 2;
      continue;
    }
    tokens.push(ch);
    i++;
  }
  return tokens;
}
function hashId(s) {
  let h = 1042;
  for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) % 98000;
  return h + 1000;
}
const inp = document.getElementById('inp');
const chips = document.getElementById('chips');
function update() {
  const val = inp.value;
  const list = pseudoTokenize(val);
  chips.innerHTML = '';
  list.forEach((t, idx) => {
    const el = document.createElement('span');
    el.className = 'tok';
    el.style.background = palette[idx % palette.length];
    el.style.animationDelay = Math.min(idx * 25, 350) + 'ms';
    const txt = document.createTextNode(t);
    const small = document.createElement('small');
    small.textContent = '#' + hashId(t);
    el.appendChild(txt);
    el.appendChild(small);
    chips.appendChild(el);
  });
  document.getElementById('chars').textContent = String(val.length);
  document.getElementById('toks').textContent = String(list.length);
  document.getElementById('pct').textContent = (list.length / 128000 * 100).toFixed(3) + '%';
}
inp.addEventListener('input', update);
document.querySelectorAll('.preset').forEach(btn => {
  btn.addEventListener('click', () => { inp.value = btn.dataset.text; update(); });
});
update();
</script>
</body>
</html>
"""

MCP_DEMO_HTML = r"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    background: linear-gradient(135deg, #fff7ed 0%, #f8fafc 100%);
    color: #0f172a; padding: 18px; min-height: 100vh;
    display: flex; flex-direction: column; justify-content: center; gap: 14px;
  }
  .title { font-size: 14px; font-weight: 700; color: #9a3412; }
  .stage {
    display: grid; grid-template-columns: 1.1fr 0.7fr 1.2fr; gap: 12px; align-items: center;
  }
  @media (max-width: 600px) { .stage { grid-template-columns: 1fr; } }
  .host {
    background: #fff; border: 2px solid #fdba74; border-radius: 14px;
    padding: 14px; text-align: center; box-shadow: 0 8px 20px rgba(234,88,12,.1);
  }
  .host strong { display: block; font-size: 14px; color: #9a3412; }
  .host span { font-size: 11.5px; color: #64748b; display: block; margin-top: 4px; }
  .bus {
    display: flex; flex-direction: column; align-items: center; gap: 6px;
  }
  .bus-pill {
    background: #ea580c; color: #fff; font-size: 11px; font-weight: 700;
    padding: 5px 10px; border-radius: 999px; letter-spacing: .04em;
  }
  .track {
    width: 100%; height: 6px; background: #fed7aa; border-radius: 999px; position: relative; overflow: hidden;
  }
  .dot {
    position: absolute; top: 0; width: 22px; height: 6px; border-radius: 999px;
    background: #c2410c; animation: slide 1.4s ease-in-out infinite alternate;
  }
  @keyframes slide { from { left: 0; } to { left: calc(100% - 22px); } }
  .servers { display: flex; flex-direction: column; gap: 8px; }
  .srv {
    background: #fff; border: 1.5px solid #e2e8f0; border-radius: 12px;
    padding: 9px 12px; cursor: pointer; display: flex; justify-content: space-between; align-items: center;
    transition: all .25s ease;
  }
  .srv:hover { border-color: #fb923c; }
  .srv.active { border-color: #ea580c; background: #fff7ed; transform: translateX(4px); }
  .srv b { font-size: 12.5px; }
  .srv small { font-size: 11px; color: #64748b; }
  .log {
    background: #0f172a; color: #f8fafc; border-radius: 12px; padding: 11px 13px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px; line-height: 1.55; white-space: pre-wrap;
  }
  .hint { font-size: 11.5px; color: #64748b; }
</style>
</head>
<body>
  <div class="title">🔌 MCP 模型上下文协议 · 像 USB-C 一样插拔工具</div>
  <div class="stage">
    <div class="host">
      <strong>AI Agent Host</strong>
      <span>Claude / Codex / 任意支持 MCP 的客户端</span>
    </div>
    <div class="bus">
      <div class="bus-pill">统一 MCP 协议</div>
      <div class="track"><div class="dot"></div></div>
      <span class="hint">JSON-RPC 调用</span>
    </div>
    <div class="servers" id="servers">
      <div class="srv active" data-id="fs"><div><b>文件系统 Server</b><br><small>读写本地代码与笔记</small></div><span>→</span></div>
      <div class="srv" data-id="browser"><div><b>浏览器 Server</b><br><small>查看页面与点击表单</small></div><span>→</span></div>
      <div class="srv" data-id="db"><div><b>数据库 Server</b><br><small>安全查询业务表结构</small></div><span>→</span></div>
    </div>
  </div>
  <div class="log" id="log"></div>

<script>
const examples = {
  fs: '请求 → tools/call: { "name": "read_file", "path": "README.md" }\n返回 ← { "content": "# AI_with_me\\n个人知识库..." }\n效果: Agent 无需为每个软件写专属插件，同一套协议即可读写文件。',
  browser: '请求 → tools/call: { "name": "snapshot", "tabId": "t1" }\n返回 ← { "elements": ["搜索框", "新增术语按钮"] }\n效果: Agent 通过统一工具接口感知并操作网页界面。',
  db: '请求 → tools/call: { "name": "query", "sql": "SELECT COUNT(*) FROM terms" }\n返回 ← { "rows": [{ "count": 3 }] }\n效果: 只暴露受控查询能力，凭据留在 Server 侧，不泄露给模型。'
};
const srvs = Array.from(document.querySelectorAll('.srv'));
const log = document.getElementById('log');
function select(id) {
  srvs.forEach(s => s.classList.toggle('active', s.dataset.id === id));
  log.textContent = examples[id];
}
srvs.forEach(s => s.addEventListener('click', () => select(s.dataset.id)));
select('fs');
</script>
</body>
</html>
"""

SEED_SKILLS = [
    {
        "slug": "brainstorming",
        "name": "Brainstorming（需求澄清与方案探索）",
        "category": "规划设计",
        "status": "favorite",
        "summary": "在动手写代码或做新功能前，先通过苏格拉底式提问摸清目标、约束和备选方案，避免做偏返工。",
        "description_md": (
            "## 为什么爱用\n\n"
            "复杂需求最怕「没想清楚就开写」。这个 Skill 会逼着 Agent 先读现有上下文、"
            "用简洁问题帮你对齐核心权衡，再给 2–3 个具体方案让你拍板。\n\n"
            "## 适用场景\n\n"
            "- 新建项目、重构架构、从 0 到 1 设计功能\n"
            "- 自己心里只有一个模糊想法，需要有人帮着收敛\n\n"
            "## 使用心得\n\n"
            "- 不适用于单行修 bug 或已经明确写死的极简任务"
        ),
        "source_url": "",
        "install_hint": "放入 agent 的 skills/brainstorming/SKILL.md 目录即可启用",
        "tags": ["规划", "需求分析", "高频"],
    },
    {
        "slug": "systematic-debugging",
        "name": "Systematic Debugging（系统化排错）",
        "category": "工程排错",
        "status": "favorite",
        "summary": "遇到 bug、测试失败或诡异行为时，强制先定位根因再改代码，禁止原地盲打补丁。",
        "description_md": (
            "## 核心套路\n\n"
            "1. 复现现象并收集最小可信证据（日志、堆栈、输入）\n"
            "2. 提出假设并用小实验验证，排除无关变量\n"
            "3. 确认根因后再做最小修复并补回归验证\n\n"
            "## 效果\n\n"
            "明显减少「修好 A 弄坏 B」以及连续打 5 次补丁越改越乱的情况。"
        ),
        "source_url": "",
        "install_hint": "遇到疑难 bug 时直接提示 Agent 按 systematic-debugging 流程排查",
        "tags": ["Debug", "根因分析", "高频"],
    },
    {
        "slug": "ui-render",
        "name": "UI Render（对话内可视化卡片）",
        "category": "效率展示",
        "status": "planned",
        "summary": "把复杂结果渲染成交互式卡片、表格、图表和折叠面板，比纯文本输出更直观好读。",
        "description_md": (
            "## 计划学习方向\n\n"
            "- 对比数据表格、指标仪表盘与结构化表单的输出模板\n"
            "- 研究怎么和自己的知识库总结流程结合起来\n\n"
            "> 状态：计划在近期日常任务里多试几次，再决定是否纳入主力工作流。"
        ),
        "source_url": "",
        "install_hint": "按需在支持 UI 渲染的客户端中启用",
        "tags": ["可视化", "待尝试"],
    },
]

SEED_TERMS = [
    {
        "slug": "rag",
        "term": "RAG（检索增强生成）",
        "en_term": "Retrieval-Augmented Generation",
        "category": "Agent 架构",
        "plain_explanation": "就是让 AI 答题前「先开卷翻书」：先把和你问题最相关的资料片段查出来，再连同问题一起塞给大模型组织答案，既能用上最新私有知识，又大幅减少胡说八道。",
        "deep_dive_md": (
            "## 什么时候最该用 RAG\n\n"
            "- 知识经常变化（如公司文档、个人学习库、产品手册）\n"
            "- 不想花高成本做微调（Fine-tuning），但希望回答有出处可核验\n\n"
            "## 常见坑\n\n"
            "- **切块（Chunking）太碎或太大**：太碎丢上下文，太大稀释相关性\n"
            "- **只靠向量检索**：精确编号、专有名词建议叠加关键词检索（Hybrid Search）"
        ),
        "demo_html": RAG_DEMO_HTML,
        "tags": ["RAG", "向量检索", "知识库"],
    },
    {
        "slug": "token",
        "term": "Token（词元）",
        "en_term": "Token / Tokenizer",
        "category": "LLM 基础",
        "plain_explanation": "大模型眼里的「最小阅读积木」。它并不是一个字一个字看，而是先用分词器（Tokenizer）把文字切成一个个常见词根、汉字或标点编号，再按 Token 数量计费和计算上下文长度。",
        "deep_dive_md": (
            "## 直观经验值\n\n"
            "- 英文大致 `1 token ≈ 0.75 个单词`（约 4 个字符）\n"
            "- 中文取决于具体模型的词表，通常 `1 个汉字 ≈ 0.6 ~ 1.5 tokens`\n\n"
            "## 为什么要关心 Token\n\n"
            "- 决定 **API 成本**（输入 + 输出都会算钱）\n"
            "- 决定 **上下文窗口**（塞太多无关日志会挤占记忆、降低注意力）"
        ),
        "demo_html": TOKEN_DEMO_HTML,
        "tags": ["Tokenizer", "上下文", "入门"],
    },
    {
        "slug": "mcp",
        "term": "MCP（模型上下文协议）",
        "en_term": "Model Context Protocol",
        "category": "Agent 架构",
        "plain_explanation": "可以把它理解成 AI 世界的「USB-C 统一接口」。以前每个工具都要给不同 AI 客户端单独写插件；有了 MCP 后，只要工具暴露成标准的 MCP Server，任何支持的 Agent 都能即插即用。",
        "deep_dive_md": (
            "## 三层角色\n\n"
            "- **Host**：你正在使用的 AI 应用（IDE / CLI / 桌面客户端）\n"
            "- **Client**：Host 内部负责维护连接和转发消息的适配器\n"
            "- **Server**：真正干活的小服务（查数据库、操作浏览器、读写文件等）\n\n"
            "## 安全收益\n\n"
            "API Key 和数据库密码留在 Server 端，模型只能看到受控的工具参数与返回值。"
        ),
        "demo_html": MCP_DEMO_HTML,
        "tags": ["MCP", "协议", "工具调用"],
    },
]


def seed_if_empty() -> bool:
    """Insert initial demo records only when both tables are empty."""
    with get_conn() as conn:
        skill_count = conn.execute("SELECT COUNT(*) FROM skills").fetchone()[0]
        term_count = conn.execute("SELECT COUNT(*) FROM terms").fetchone()[0]
        if skill_count > 0 or term_count > 0:
            return False

        now = utc_now_iso()
        for item in SEED_SKILLS:
            conn.execute(
                """
                INSERT INTO skills (
                    slug, name, category, status, summary, description_md,
                    source_url, install_hint, tags_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    item["slug"],
                    item["name"],
                    item["category"],
                    item["status"],
                    item["summary"],
                    item["description_md"],
                    item["source_url"],
                    item["install_hint"],
                    dump_tags(item["tags"]),
                    now,
                    now,
                ),
            )

        for item in SEED_TERMS:
            conn.execute(
                """
                INSERT INTO terms (
                    slug, term, en_term, category, plain_explanation, deep_dive_md,
                    demo_html, tags_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    item["slug"],
                    item["term"],
                    item["en_term"],
                    item["category"],
                    item["plain_explanation"],
                    item["deep_dive_md"],
                    item["demo_html"],
                    dump_tags(item["tags"]),
                    now,
                    now,
                ),
            )
    return True
