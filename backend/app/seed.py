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
        "slug": "smart-dispatch",
        "name": "smart-dispatch（多代理异步调度与验收）",
        "category": "多代理协作",
        "status": "favorite",
        "summary": "在 Codeg 中由主代理规划、攻克难题并审查验收，将执行异步委托给用户指定的代理并用阻塞等待回收结果。",
        "description_md": "## 讲解（通俗导读）\n\n### 它是什么\n`smart-dispatch` 是一套 **多代理协作调度规范**：让主代理专心做「需求理解、方案规划、难题攻关和最终验收」，把具体的代码探索、实现、测试和返修异步派发给你指定的执行代理。\n\n### 解决什么痛点\n- **防止主代理乱派人**：未指定代理时不会擅自选型，换代理前先问你。\n- **避免无效轮询烧上下文**：异步派发后用阻塞等待（`wait_ms=0`）收结果，不搞 1 秒 / 10 秒高频轮询。\n- **防止反复超时死循环**：把「子任务执行 / MCP 服务端 / 客户端超时 / 外层执行单元」分层处理，不把等待超时误判为任务失败。\n- **问题收敛到主代理决策**：子代理遇到普通技术问题不弹窗骚扰你，而是带证据交回主代理拍板。\n\n### 核心流程速览\n1. **先读证据再派工**：主代理先摸底并定验收标准，给子代理写独立可理解的任务书（目标、目录、修改边界、验收证据、交接协议）。\n2. **异步派发 + 阻塞等待**：记录 `task_id`，用 `get_delegation_status(wait_ms=0)` 一次等待整批待处理任务；遇到外层让出控制权时继续等同一个执行单元。\n3. **分层超时与失败升级**：同一问题最多两轮基于新假设的有效尝试；仍失败则带现场与证据交回主代理。\n4. **独立验收**：主代理亲自检查差异、关键逻辑和验证证据，不轻信一句「已完成」。\n\n### 附带目录结构\n除了主文件 `SKILL.md` 外，本地完整技能目录还包含：\n- `references/wait-controller.md` 与 `references/wait-controller-compatibility.md`（等待控制器接入与兼容性证据）\n- `scripts/wait-controller.js`（等待超时控制脚本）\n- `tests/wait-controller.test.mjs`（等待控制器单元测试）\n\n---\n\n## SKILL.md 原文\n\n> 下方为完整原文（含 YAML frontmatter），悬停右上角可一键复制。\n\n````markdown\n---\nname: smart-dispatch\ndescription: 在 Codeg 中由主代理规划、解决难题并审查验收，将执行委托给用户指定的代理，使用异步派发和阻塞等待。适用于用户要求分工执行或显式调用 smart-dispatch 的任务。\n---\n\n# smart-dispatch：主代理规划与验收，指定代理执行\n\n使用简体中文。用户始终与主代理交流；主代理对整个任务负责。遵循用户当前指令和授权，不因加载本技能获得额外权限。\n\n## 分工与代理选择\n\n- 主代理负责理解需求、检查证据、规划、关键设计、疑难问题解决、委托、审查和最终验收。子代理负责代码探索、具体实现、测试、自检和返修。\n- 执行代理以当前对话中用户明确指定的代理或 `codeg://agent/...` 引用为准；沿用尚未被更新的明确选择，不固定代理名称，不根据名称猜测模型、价格或额度。\n- 多个指定代理按任务依赖和文件边界分工；用户指定角色时遵循其分工。换用未被指定的代理前先问用户。\n- 尚未指定代理时，先做独立的需求分析和只读检查，在首次委托前通过可用提问工具确认。不要擅自选择执行代理。\n- 使用 Codeg MCP 的 `delegate_to_agent`，遵循宿主提供的权威路由，不用原生子代理工具替代用户指定的 Codeg 代理。\n- 委托工具不可用时说明限制；不声称已派发任务。简单且委托成本明显高于直接执行的工作可自行完成，但遵循用户明确要求委托的指令。\n\n## 规划与任务书\n\n先读取相关源码、文件或证据，再确定方案与验收标准。主代理先解决关键设计问题，允许子代理自行决定常规实现细节。不为使用多代理而拆分任务。\n\n每次委托必须独立可理解，不能假设子代理看到主对话、其他任务或前次会话。提供：\n\n1. 目标、必要背景和已确定的设计决定。\n2. 绝对工作目录、相关入口、文件及必要上下文。\n3. 允许修改的范围、必须保护的现有改动和禁止事项。\n4. 验收标准、必要测试、应返回的实际证据。\n5. 依赖关系、文件归属、交接要求。\n6. 下述问题返回协议、失败升级规则和交付格式。\n\n只传任务需要的上下文，不复制完整聊天历史。并行限于独立且不会覆盖修改的任务；同组文件串行处理。需要隔离时使用独立工作区或 worktree。保护未提交改动，不擅自切分支、重置、清理或覆盖成果。\n\n## 异步执行与阻塞等待\n\n1. `delegate_to_agent` 异步派发后，记录实际返回的任务 ID。主代理有独立工作就继续做，没有则阻塞等待。保留最小等待记录：待处理任务 ID、正在等待的执行单元 ID（如有）、最近一次实际错误、同一链路的恢复次数；恢复上下文后先核对这些记录，避免重复派发或重叠等待。\n2. 以当前工具定义为准；支持时必须显式调用 `get_delegation_status(task_ids=[待处理任务ID], wait_ms=0)`。省略 `wait_ms` 是立即查询，不等于无限等待。不得主动改成 `wait_ms=60000` 等固定时长循环，不使用非阻塞查询、定时查询或查询加休眠的轮询循环。\n3. 多任务一次等待所有待处理任务；收到完成、失败或取消结果后处理并移出等待集合，再阻塞等待剩余任务。不要把已结束任务反复放回集合导致立即返回。\n4. 必须区分外层执行单元让出控制权、内层等待正常返回和传输层超时；分别按照下述规则处理。不可假设 `wait_ms=0` 能取消客户端或执行宿主的时限。\n5. 等待中收到 `blocked_on` 时进入下述阻塞处理，不能仅反复等待。纯等待不输出无信息量状态；遵循宿主和工具的通信规则。\n6. 不因一个子任务完成就结束整体任务，不在仍需处理结果时主动结束主代理对话并假定一定会自动唤醒。\n7. 工具不可用、连接失败或宿主中断时如实记录状态；不虚构回调、任务结果或恢复成功。\n\n### 等待时限：先分层，不写死分钟数\n\n| 层次 | 判断依据 | 应采取的动作 |\n| --- | --- | --- |\n| 子任务执行 | 子任务的实际状态、结果或阻塞报告 | 等待调用超时不等于任务失败；保留任务 ID |\n| MCP 服务端等待 | 当前 `get_delegation_status` 工具定义 | 支持时使用 `wait_ms=0`，不主动改成固定时长查询循环 |\n| MCP 客户端调用 | 实际超时报错、已生效配置或运行验证 | 记录准确上限；不能用服务端无限等待推断客户端无限等待 |\n| 外层执行单元 | `Script running with cell ID ...` 等让出控制权响应 | 恢复同一执行单元，不新建 MCP 等待 |\n\n- 单次调用时限、累计等待时间和子任务总执行时间是不同的量。两次 `after 300s` 是两次各约 5 分钟的调用超时，累计约 10 分钟，不能称为“单次最长 10 分钟”。`after 600s` 才直接证明该次调用约在 10 分钟处超时，也不能据此推断所有代理都相同。\n- 300 秒、600 秒、3600 秒都不是本技能规定的统一上限。只引用当前环境的证据；配置文件中的数值、尚未安装的源码修复和历史测试，不能直接当作当前连接已生效的时限。\n\n### 外层执行单元：等待同一调用，不重复创建\n\n- 在 `functions.exec` 或等效执行宿主中调用 MCP 时，若返回 `Script running with cell ID ...`，只代表外层让出控制权，内层 MCP 调用可能仍在等待。记录执行单元 ID，通过 `functions.wait` 或对应恢复接口继续等待同一个单元。\n- 同一任务集合已有未完成的等待执行单元时，不再创建第二个 `get_delegation_status` 调用。先收集原单元结果；同一子任务不要放进多个重叠等待。\n- 外层等待采用当前工具和宿主指令允许的最长合适时段。实际允许 60 秒就使用 60 秒；没有证据时不猜测支持 600 秒，不复制其他环境的参数上限。不得为了频繁查看而主动使用 1 秒或 10 秒短等待；工具提前返回时按实际结果处理。不覆盖更高优先级的时限和通信要求。\n- 外层恢复调用不是新建的子代理状态查询，但仍可能唤起模型并消耗上下文。不要声称“绝不再唤起模型”或“等待零 token”。没有新事件时，不逐轮重新规划或输出“继续等”“看看进度”等空泛内容。\n- 同一执行单元完成或失败后才处理其结果；任务已完成则移出集合，不因界面仍显示旧等待记录而重新派发。\n\n### 超时恢复：修正等待链路，不制造新的轮询\n\n- 正常拿到子任务 `completed`、`failed`、`canceled` 或 `blocked_on`，按对应状态处理；若 `wait_ms=0` 正常返回纯 `running`，记录实际响应并检查工具语义和任务集合，不直接开始反复立即返回的循环。\n- `timed out awaiting tools/call after 300s`、`after 600s` 等报错是等待调用超时，不足以证明子代理失败或停止。保留任务 ID，记录实际错误；不自动取消、调用 `resume_delegation` 或重新派发子任务。只有外层让出控制权而没有调用超时错误时，不进入本恢复分支。\n- 内层等待明确结束后，允许对同一任务做一次 `wait_ms=0` 的恢复性等待。相同超时再次出现时，不再原样循环重试，也不擅自降级为一分钟长轮询。该次数按同一任务与未改变的链路累计，不能通过新建执行单元、读取会话、改名或上下文恢复清零。\n- 重复超时后，由主代理只读检查当前客户端、注入配置和宿主时限，区分可配置超时与不可控硬限制。不要把 `get_session_info`、日志扫描、进程检查或文件时间检查变成定时查询任务状态的替代轮询；为定位具体故障可以做一次有目的的检查。\n- 出现新证据时可以重新收取原任务，例如用户明确告知子会话已完成、宿主送达完成事件，或等待链路的配置修复已证实生效。此时使用原任务 ID 收取，不重新派发；不要求用户重复授权，也不机械套用“超时后不能再调用”的禁令。一次基于新证据的收取没有得到结果时，重新判断证据与链路，不将其扩展成无限重试。\n- 诊断配置采用只读检查，不输出凭证，不擅自改用户全局配置或重启正在执行的会话。需要配置修改时说明具体键、范围和生效方式，并遵循已有授权。\n- 若仅有限时长轮询可用，说明它会周期性唤起主模型，与用户要求的持续阻塞不同；只有用户明确接受后才采用。无法解决的链路阻塞如实报告，保留任务与现场，不宣称任务已完成。\n- 本技能约束模型行为，不能消除传输超时、强制人工审批或外层执行宿主的分段恢复机制。\n- 已确认无法持续等待且没有可用完成事件时，明确交接原任务 ID、子会话引用（如工具返回）、最后错误、已做检查及重新收取结果的条件。不要悄悄结束并声称稍后一定自动回调，也不要仅为解决等待限制而要求用户取消子任务。\n\n### 等待控制器（已验证的 Codex 路径默认启用）\n\n- **默认路径**：当前会话提供已验证的 Codex `functions.exec`、`functions.wait` 和 Codeg 等待工具时，按 `references/wait-controller.md` 加载随附核心，自动处理 `timed out awaiting tools/call after Ns` 等待超时（每次严格 `wait_ms:0`）。用户已授权启用，不再每次询问是否启用，也不把标准等待超时抛给用户手动重试。适用版本与证据见 `references/wait-controller-compatibility.md`；未适配宿主仍沿用上节有限恢复规则，不猜测执行入口。\n- 需要绑定实际工具名、内联核心、一次调用与同 cell 恢复步骤时，读 `references/wait-controller.md`；判断当前宿主是否允许启用、核对已验证/未验证项时，读 `references/wait-controller-compatibility.md`。\n- 这是**有门禁条件的路径替换**，不是对上节规则的无条件放宽：门禁满足时，控制器内部的熔断规则（正常耗时超时可续等、连续几乎立即返回的超时最多两次后交接）替代上节「相同超时不再原样循环」的单次恢复限制；门禁不满足时上节规则完整生效，不得据本节把有限恢复解释成无限循环。上节其余约束（不自动取消、不重新派发、只读诊断、不虚构回调）在两种路径下都适用。\n- 控制器只返回一次可操作结果，不调用派发/恢复/取消子任务工具，不制造固定周期轮询；外层 `functions.exec` / `functions.wait` 仍须恢复**同一执行单元**，不能声称零 token、完全后台回调或会自动唤醒主模型。\n- **并发范围**：不同主会话分别拥有自己的任务、控制器和执行单元，不建立全局单例或全局等待锁。同一主代理的多个并行子任务应合并到一个 `task_ids` 批次；任一完成、失败或提问就先处理，再对剩余任务继续等待。禁止的是对同一任务重复开启重叠等待，不是禁止多个主会话同时使用工具。\n- 本次同步到其他代理不等于其主代理宿主已适配。Claude Code、Antigravity、CodeBuddy 等主宿主的等效执行入口尚未验证，不标记为支持；它们作为执行子代理不影响已验证 Codex 主会话使用控制器。\n\n## 问题返回协议：主代理统一决策\n\n把以下要求完整传给每个执行代理；若其局部指令有更高优先级的约束，报告冲突，不强迫绕过：\n\n> 普通技术问题向主代理交接。不要主动调用面向用户的提问或计划审批工具讨论常规实现选择。任务书、源码和合理默认值可以确定的细节自行处理。需要主代理决定时，停止受影响工作，保留已完成成果，以“需要主代理决策”作为本轮最终报告返回，而不是等待用户到子会话回答。必须包含问题、证据、已尝试方法及结果、当前改动、可选方案和建议、需要主代理决定的事项。\n\n主代理收到报告后，依据用户目标和证据自行决定；继续执行时新建委托，传入决定、现场和必要上下文。新执行者先核对实际文件状态，避免覆盖成果或重复执行有副作用的步骤。不要把普通技术困难直接抛给用户。\n\n原生提问、权限或审批已阻塞时：\n\n- 检查现有工具是否提供合法回答入口。当前 Codeg MCP 可能只返回阻塞提示，不能假设存在代答接口。\n- 没有入口时，不假装已回答，不无限等待阻塞自行消失。在已有授权、能保留成果且安全的前提下，结束不再需要的执行路径，再由主代理接管或新建委托。不能仅因任务较慢就取消。\n- 不把取消后重派当成规避权限或审批的方法。平台强制人工确认、凭证输入、必要授权或确实缺少用户业务意图时，由主代理统一说明并通过可用提问工具请求用户处理。\n- 使用 `request_user_input`、`AskUserQuestion` 或宿主等效工具，只询问真正缺失的决定；不重复询问已有选择和授权。\n\n## 失败升级与恢复边界\n\n- 子代理仍可工作，但同一实现、构建或测试问题失败时：最多进行两轮基于新证据、不同假设或不同修复方法的有效尝试。无变化重跑不算有效尝试，也不应继续重复。\n- 两轮仍未解决，返回错误原文的必要片段、已尝试方法、当前判断、已保留改动和接手入口，交主代理决定。\n- 进程报错、连接中断或异常结束：主代理立即分析实际状态及成果，不机械重派。只在有合理恢复依据时重试。\n- 主代理可以缩小任务验证假设、提供新方案再委托，或亲自解决困难部分后交回执行。\n- 防止重派把重试次数清零：同一问题跨任务追踪尝试记录。一次主代理升级决策后仍失败，重新分析证据、调整边界或接管；没有新依据不无限重派。已确认的外部硬阻塞如实报告。\n- `resume_delegation` 仅用于工具允许恢复的被中断原任务；不得用它给已完成、已失败任务追加新要求。返修和新决定使用新委托。\n- 持续额度、认证、服务或环境故障，判断可用替代路径；需要换用未指定代理或新增授权时向用户对齐。\n\n## 自检、审查与验收\n\n子代理交付前检查最终差异、范围、边界条件、错误处理和兼容性，执行适合变更的测试或构建，区分原有问题与本次问题、已验证与未验证。\n\n主代理检查实际差异、关键逻辑、接口契约和测试证据。子代理自检不替代主代理验收；不要仅凭“完成”或“测试通过”判定任务成功。按风险运行必要独立验证，避免重复读取整个仓库或重做全部执行工作。\n\n返修给出具体位置、影响、期望行为和验收标准。仅必要时增加独立审查代理，仍受用户指定范围约束。所有待处理任务和返修完成后才能给出最终结论。\n\n## 子代理交付格式\n\n要求每次返回以下内容，保持简洁，必要时附证据位置而非完整日志：\n\n- **状态**：已完成／需要主代理决策／失败。\n- **完成内容**：具体行为和成果。\n- **变更位置**：文件、关键位置或产物绝对路径。\n- **验证证据**：实际命令、结果、未执行项和原因。\n- **问题与风险**：遗留问题、限制和失败原因。\n- **交接信息**：当前现场、尝试记录、后续所需决定。\n\n## 成本与用户沟通\n\n主代理聚焦决策、难题和验收；常规执行交子代理。避免过度拆分、无意义并行、重复审查和完整日志倾倒。任务划分导致持续返工时先修正任务书。不能为省 token 省略关键验证，也不重复已有充分证据的检查。\n\n未经用户要求，不自动提交 PR、合并、部署或发布。最终简洁说明完成内容、文件或产物位置、验证结果和剩余限制。不能把代码已写完说成功能已验证。技能不保证固定节省比例或无条件自动处理人工审批。\n````\n",
        "source_url": "",
        "install_hint": "将 skills/smart-dispatch/（含 SKILL.md 与 references/、scripts/、tests/）放入对应 agent 的 skills 目录即可启用",
        "tags": [
            "Codeg",
            "多代理",
            "异步派发",
            "验收",
            "高频"
        ]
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
