# AI_with_me

个人 AI 知识库（B/S 前后端一体化，**公开只读 + Bearer Token 写保护**）：

- **Skills**：收藏爱用或计划学习的 AI Skill，记录简介、使用心得、标签与参考链接。
- **技术术语**：每个术语支持 **白话讲解 + Markdown 进阶笔记 + 沙箱隔离的交互式动画演示（HTML/CSS/JS）**。
- **Agent 友好**：提供简洁清晰的 REST API（含 `/docs`），方便 Agent 在日常对话中随时增、改、删知识条目。

## 技术栈

- **后端**：Python 3.11 + FastAPI + SQLite（WAL 模式，单文件持久化，零额外数据库容器开销）
- **前端**：基于 [**Fumadocs UI**](https://github.com/fuma-nama/fumadocs)（`ocean.css` + `preset.css`）+ Tailwind CSS v4 + React 19 + Vite 二改，源码在 `web/`，预构建静态产物在 `frontend/`（侧边栏文档树、`⌘K` 搜索面板、右侧本页目录 TOC、亮/暗主题、沙箱 `iframe` 交互动画预览、源码/实时预览双标签编辑器）
- **部署**：Docker Compose（默认仅监听 `127.0.0.1:8090`，配合反向代理如 Caddy/Nginx 即可公网访问）

## 快速启动

### 方式一：Docker Compose（推荐）

```bash
cp .env.example .env
# 编辑 .env，设置一个强随机 ADMIN_TOKEN

docker compose up -d --build
```

启动后访问 `http://127.0.0.1:8090/`（或在反向代理中通过子路径如 `/ai/` 转发到 `127.0.0.1:8090`）。

### 方式二：本地开发

```bash
pip install -r backend/requirements.txt
export ADMIN_TOKEN="your-dev-token"   # Windows PowerShell: $env:ADMIN_TOKEN="your-dev-token"
uvicorn backend.app.main:app --reload --port 8090
```

### 方式三：二次开发前端（Fumadocs UI）

```bash
cd web
npm install --legacy-peer-deps
npm run dev      # 本地热更新（自动代理 /api 到 127.0.0.1:8090）
npm run build    # 构建静态产物输出到 ../frontend/
```

## API 概览

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 公开 | 健康检查 |
| `GET` | `/api/stats` | 公开 | 知识库统计 |
| `GET` | `/api/auth/verify` | Bearer | 验证 `ADMIN_TOKEN` |
| `GET` | `/api/skills` | 公开 | 检索 Skills（支持 `q` / `status` / `category` / `tag`） |
| `GET` | `/api/skills/{slug_or_id}` | 公开 | 查看单个 Skill |
| `POST` | `/api/skills` | Bearer | 新增 Skill |
| `PUT` | `/api/skills/{slug_or_id}` | Bearer | 更新 Skill |
| `DELETE` | `/api/skills/{slug_or_id}` | Bearer | 删除 Skill |
| `GET` | `/api/terms` | 公开 | 检索技术术语（支持 `q` / `category` / `tag`） |
| `GET` | `/api/terms/{slug_or_id}` | 公开 | 查看单个术语 |
| `POST` | `/api/terms` | Bearer | 新增术语（含可选 `demo_html` 动画） |
| `PUT` | `/api/terms/{slug_or_id}` | Bearer | 更新术语 |
| `DELETE` | `/api/terms/{slug_or_id}` | Bearer | 删除术语 |

> 若服务端未配置 `ADMIN_TOKEN`，所有写接口会默认安全拒绝并返回 `503 Service Unavailable`。

## 测试

```bash
pip install pytest httpx
pytest -v
```

## Agent 维护规范

详见 [AGENTS.md](AGENTS.md)。

## 安全说明

- `.env`、`data/*.db` 已被 `.gitignore` 忽略，请勿将任何服务器地址、密码或真实 Token 提交到仓库。
- 术语动画 `demo_html` 运行在 `<iframe sandbox="allow-scripts">` 沙箱中，无法访问主站 `localStorage` 与管理员 Token。
