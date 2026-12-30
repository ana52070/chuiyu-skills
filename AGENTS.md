# AGENTS.md — chuiyu-skills 仓库规范

本文件定义了 AI agent 与人类维护者在本仓库中协作的统一规矩。

## 1. 仓库定位

- **公开仓库**：`ana52070/chuiyu-skills`（听风吹雨的 Skills）面向公开访问。
- **Agent 无关**：skill 使用通用的 `SKILL.md` 目录结构，不绑定单一客户端（可用于 Claude Code、Codex、OpenClaw 等）。
- **单一事实源**：所有 skill 以 `skills/<name>/` 为唯一真实来源，各 agent 的本地 skills 目录通过 `tools/install.sh`（软链/复制）或 `tools/install.ps1`（Windows 复制）分发，不要在安装目录里直接改完就忘。

## 2. 目录结构

```text
chuiyu-skills/
├── README.md                  # 由 tools/gen_index.py 生成，不要手写索引部分
├── AGENTS.md                  # 仓库规矩（本文件）
├── .gitignore                 # 忽略缓存、锁文件与系统垃圾文件
├── .github/workflows/validate.yml
├── skills/                    # 所有正式 skill 所在目录（为空时保留 .gitkeep）
├── templates/skill/SKILL.md   # 新 skill 模板
└── tools/
    ├── _frontmatter.py        # 无依赖的 frontmatter 解析器
    ├── validate.py            # 校验所有 skill
    ├── gen_index.py           # 生成 README 索引，支持 --check
    ├── install.sh             # macOS/Linux/Git Bash 软链（或 --copy）安装脚本
    └── install.ps1            # Windows 复制模式安装脚本
```

## 3. Skill 标准格式

新增或修改 skill 时必须遵守以下规范（模板见 [templates/skill/SKILL.md](templates/skill/SKILL.md)）：

1. **目录与命名**
   - 每个 skill 位于 `skills/<kebab-case-name>/`。
   - 目录名必须为 `kebab-case`（小写字母、数字和连字符 `-`），且与 `SKILL.md` frontmatter 中的 `name` **完全一致**。
2. **Frontmatter 必填字段**
   - `name`：与目录名一致。
   - `description`：**它是触发器而不是简介**，必须写清“做什么 + 什么情况下用”，建议以 `"Use when ..."` 收尾，长度控制在 **40–1024 字符**。
3. **`metadata` 必填字段**
   - `title`：可读标题。
   - `category`：分类标签（自由文本，建议简洁稳定）。
   - `profile`：必须为 `core`、`work`、`infra`、`personal` 之一。
   - `status`：必须为 `draft`、`active`、`deprecated` 之一。
   - `version`：语义化版本号（semver，如 `0.1.0`、`1.2.3`）。
4. **正文与拆分**
   - `SKILL.md` 正文建议并要求 **≤ 500 行**（超过会触发警告）。
   - 较长的细节、参考手册拆到 `references/`。
   - 确定性操作、批处理逻辑写成脚本放到 `scripts/`。
5. **职责与生命周期**
   - **一个 skill 只解决一类问题**，避免把无关能力塞进同一个目录。
   - 废弃 skill 时标 `status: deprecated`，**不要删除目录**，并在正文中写明被哪个 skill 替代。
6. **公开仓库安全红线**
   - 私人基础设施细节（内网地址、私人域名、真实主机拓扑等）、个人隐私事实、密钥 / token / 密码 **一律不许进入仓库**。
   - 需要凭据时，只写从哪里获取（例如环境变量名或安全存储位置），严禁写入真实值。
   - `tools/validate.py` 会扫描常见密钥样字符串（`sk-` 长串、`AKIA`、私钥头、`password`/`token` 赋值），命中直接报错。

## 4. 开发与提交流程

1. **新建 skill**：从 `templates/skill/SKILL.md` 复制到 `skills/<kebab-case-name>/SKILL.md` 并填写。
2. **校验与生成索引**：每次改动后必须运行：
   ```bash
   python3 tools/validate.py
   python3 tools/gen_index.py
   ```
   - `README.md` 由 `tools/gen_index.py` 自动生成，**不要手动编辑索引部分**。
   - CI 会执行 `python3 tools/validate.py` 和 `python3 tools/gen_index.py --check`，任一失败都会阻塞合并。
3. **脚本改动必须实测**：修改 `tools/` 下或某个 skill 的 `scripts/` 中的脚本时，必须实际运行验证（例如 `--dry-run`、临时目录安装测试或最小样本验证）后再提交。
4. **提交信息格式**：
   - Skill 相关改动：`<skill>: <做了什么>`（例如 `my-skill: add retry handling for timeout errors`）。
   - 仓库骨架、工具或文档改动：使用常规前缀，如 `chore: ...`、`docs: ...`、`tools: ...`。

## 5. 安装与分发说明

### macOS / Linux / Git Bash（`tools/install.sh`）

- `--target claude|codex|openclaw|<路径>`：
  - `claude` → `~/.claude/skills`
  - `codex` → `~/.codex/skills`
  - `openclaw` → `${OPENCLAW_SKILLS:-~/.openclaw/workspace/skills}`
  - 其他值 → 作为自定义目标路径
- `--profile all|core|work|infra|personal`：按 profile 选装，默认 `all`。
- 默认使用 **软链（symlink）** 安装；传 `--copy` 改为复制模式。
- 传 `--dry-run` 仅打印将要执行的操作，不做实际写入。
- 若目标路径已存在且**不是软链**，脚本会跳过并提示，不会覆盖用户已有目录。

示例：

```bash
./tools/install.sh --target claude --dry-run
./tools/install.sh --target codex --profile core
./tools/install.sh --target openclaw --copy
./tools/install.sh --target /path/to/skills --profile work
```

### Windows PowerShell（`tools/install.ps1`）

Windows 环境默认采用 **复制模式**，避免无管理员/开发者模式权限时的软链问题：

```powershell
.\tools\install.ps1 -Target claude -DryRun
.\tools\install.ps1 -Target codex -Profile core
.\tools\install.ps1 -Target openclaw
.\tools\install.ps1 -Target C:\path\to\skills -Profile infra
```

若目标目录已存在，同样会跳过不覆盖。
