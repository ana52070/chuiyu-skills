---
name: example-skill-name
description: "Describe clearly what this skill does and the exact situations that should trigger it. Use when the user asks to perform this specific task or mentions its trigger conditions."
metadata:
  title: "Example Skill Title"
  category: "general"
  profile: "core"
  status: "draft"
  version: "0.1.0"
---

# Example Skill Title

一句话说明这个 skill 解决哪一类问题。

> 注意：本模板仅为新 skill 的格式范本，复制为 `skills/<kebab-case-name>/SKILL.md` 后请替换全部占位内容。

## 触发与边界

- **适用场景**：说明哪些任务应该启用本 skill。
- **不适用场景**：说明哪些相近需求不应使用本 skill，必要时指向替代 skill。

## 前置条件与凭据

- 所需工具或运行环境（如 `python3`、CLI 工具等）。
- 若需要凭据，**只写获取方式（环境变量名或安全存储位置）**，严禁写入任何密钥、token、密码或私人基础设施细节：
  - 例如：`MY_SERVICE_TOKEN`（从本地安全存储或环境变量读取）

## 执行步骤

1. 先做必要的只读检查，确认上下文与输入。
2. 按步骤执行核心操作；确定性、可复用的命令应沉淀到 `scripts/` 中并从这里引用。
3. 验证输出结果是否符合预期。

## 目录组织建议

- `SKILL.md`：正文保持 **≤ 500 行**，只保留触发逻辑、主流程与关键约束。
- `references/`：较长的背景资料、规范细节或示例拆分到此目录，并在正文使用相对路径引用。
- `scripts/`：确定性操作写成脚本放入此目录，便于复测与复用。

## 维护与废弃

- 变更后请同步更新 `metadata.version`（semver）。
- 如需废弃本 skill，**不要删除目录**；请将 `metadata.status` 改为 `deprecated`，并在本节写明被哪个 skill 替代及迁移方式。
