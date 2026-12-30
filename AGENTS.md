# AGENTS.md — AI_with_me 知识库维护规范

本仓库是 `AI_with_me`（个人 AI 知识库，B/S 架构）的源码仓库：**公开访问、FastAPI + SQLite 后端、零构建依赖的现代单页前端**，内容由 AI Agent 与用户共同维护。

## 1. 安全红线（公开仓库）

- **严禁提交**服务器 IP、域名、SSH 密码、私钥、`ADMIN_TOKEN`、`.env`、SQLite 数据文件（`data/*.db`）或任何个人隐私信息。
- 所有写接口鉴权令牌仅通过环境变量 `ADMIN_TOKEN` 读取，禁止写死在源码或文档中。
- 技术术语的 `demo_html` 在前端强制运行于 `<iframe sandbox="allow-scripts">`（无 `allow-same-origin`），禁止绕过沙箱或要求读取父页面 `localStorage` / Cookie。

## 2. 目录结构

```text
├── backend/
│   ├── requirements.txt       # FastAPI / Uvicorn / Pydantic
│   └── app/
│       ├── config.py          # 环境变量配置
│       ├── db.py              # SQLite 初始化与连接管理
│       ├── auth.py            # Bearer Token 鉴权（未配置则 fail-closed 返回 503）
│       ├── schemas.py         # Pydantic 模型与校验
│       ├── seed.py            # 空库时的演示种子数据
│       └── main.py            # REST API 路由与静态资源托管
├── web/                       # Fumadocs UI + React 19 + Tailwind v4 + Vite 源码
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts         # base: './'，产物输出到 ../frontend/
│   └── src/
│       ├── index.css          # 引入 fumadocs-ui/css/ocean.css 与 preset.css
│       ├── App.tsx            # DocsLayout 风格侧边栏、概览、术语/Skill 阅读页与 TOC
│       └── components/        # SearchDialog(⌘K)、DemoPlayground、MarkdownView、Auth/EditorModal
├── frontend/                  # Vite 预构建静态产物（由 FastAPI 直接托管）
├── tests/test_api.py          # API 冒烟与鉴权测试
├── Dockerfile                 # 轻量生产镜像
└── docker-compose.yml         # 一键部署（默认仅绑定 127.0.0.1:8090）
```

## 3. Agent 维护知识库内容指南

日常增删改内容推荐直接调用线上（或本地）REST API，从环境变量读取基地址与令牌（例如 `AI_WITH_ME_URL`、`AI_WITH_ME_TOKEN`）：

- **查看统计**：`GET /api/stats`
- **Skills 管理**：
  - 列表/检索：`GET /api/skills?q=&status=&category=&tag=`
  - 新增：`POST /api/skills`（`Authorization: Bearer $AI_WITH_ME_TOKEN`）
  - 更新：`PUT /api/skills/{slug_or_id}`
  - 删除：`DELETE /api/skills/{slug_or_id}`
  - `status` 取值：`favorite`（爱用）、`learning`（学习中）、`planned`（计划学习）
- **技术术语（Terms）管理**：
  - 列表/检索：`GET /api/terms?q=&category=&tag=`
  - 新增：`POST /api/terms`（`Authorization: Bearer $AI_WITH_ME_TOKEN`）
  - 更新：`PUT /api/terms/{slug_or_id}`
  - 删除：`DELETE /api/terms/{slug_or_id}`

### 编写高质量 Skill 条目的标准

1. **每一个 Skill 的 `description_md` 都必须包含两部分**：
   - **`## 讲解（通俗导读）`**：讲清它是什么、解决什么痛点、核心流程、适用场景与附带目录结构。
   - **`## SKILL.md 原文`**：使用 ```` ````markdown ```` 代码块完整保留 `SKILL.md` 原文（含 YAML frontmatter），方便在线查阅与一键复制。
2. 禁止在 `install_hint` 或正文中写入个人本机用户名绝对路径、服务器地址或密钥凭据。

### 编写高质量术语条目的标准

1. **`plain_explanation`（白话讲解）**：优先用生活比喻讲清「是什么、解决什么痛点」，避免拿另一个术语解释术语。
2. **`deep_dive_md`（进阶说明）**：用清晰的 Markdown 分条写适用场景、常见坑、经验值。
3. **`demo_html`（交互动画讲解）**：
   - 必须是**完全自包含**的单文件 HTML（内联 `<style>` 与 `<script>`），不依赖外部 CDN 或外链字体，确保离线/受限网络也能秒开。
   - 适配宽度 360–900px、高度约 360–420px，避免纵向滚动条过长。
   - 优先提供可点击的步骤切换、播放/暂停或实时输入反馈，让用户真正「动手看懂」。

## 4. 开发与验证流程

- 改完后端或前端代码后，必须运行 `pytest -v` 通过所有 API 测试。
- 涉及前端路径改动时，必须保持**相对路径**（`./api/...`、`./styles.css`、`./app.js`），保证在根路径 `/` 与反向代理子路径（如 `/ai/`）下均可正常工作。
- 切勿在提交前遗留 `.env` 或真实数据库文件。
