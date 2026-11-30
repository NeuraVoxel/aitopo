# Architecture

[English](architecture.md) | 中文

`@neuravoxel/aitopo` 是画布拓扑引擎。Agent 工作流与文档门禁遵循 adlc-coding 规则集（`run-gates`、lefthook、Agent Notes、`adlc-*` 技能）。改动 `scripts/`、`docs/` 或 `.agents/` 流程面之前先读本文；引擎设计见 `docs/` 下带日期的文档与 [Agent Notes](../.agents/notes/README.md)。

## Composition

| Directory | Responsibility |
|---|---|
| `src/` | 引擎：协议、场景、视图、渲染、交互 |
| `demo/` | React 展示壳（不属于已发布引擎 API） |
| `tests/` | 协议与 UI 的行为规格 |
| `scripts/` | `run-gates.ts` 编排器与 verify 脚本；不导入引擎业务代码的流程基础设施 |
| `docs/` | 本架构图、[测试策略](testing.md)、[发版合同](release.md)，以及产品设计文档 |
| `.agents/` | 决策记录（`notes/`）、灵感 inbox 与学习复盘、调研归档，以及工作流技能（`adlc-*` 与 `topo-diagram` 等产品技能） |

## Language policy

面向人的合同以英文为主档，同一变更内更新 `.zh.md` 中文对照：`README.md`、`docs/*.md`、`.agents/notes/**/*.md`，以及 inbox 与 learning 的 README。`AGENTS.md` 与 `.agents/skills/*/SKILL.md` 保持纯英文——面向 agent，以约束模型上下文。inbox spark、`QUEUE.md`、学习笔记与 `ChangeLog.md` 有意保持单语，在配对门禁之外。`pnpm run doc-sync` 拒绝缺失、孤儿或结构漂移的对照文件。

## Typechecking scope

应用类型检查由本包负责：`pnpm run typecheck` 对 `tsconfig.json`（引擎）与 `demo/tsconfig.json`（展示）跑 `tsc`。`scripts/` 下的门禁脚本经 `tsx` 直接执行，不另做发布构建。

## Gate system

`pnpm run check:ci` 即 `scripts/run-gates.ts ci-primary`。运行器只调度聚合图（spawn 命令、`needs` 依赖、有界并行、按阶段 fail-fast），从不解析工具链——加泳道只需加 Gate 定义，不必改运行器本体。当前图：

- `ci-primary`：lint、typecheck、test —— 单一并行阶段。
- `doc-sync`：双语文档配对、Agent Note 分类、Agent Note 格式、归档冻结完整性、文档引用完整性 —— 单一并行阶段。
- `check-all`：以上两者；即 CI 所跑内容。

引用完整性覆盖配对语料中的仓库相对 Markdown 链接（`pairedDirs` 与 `pairedRootFiles`，自配对门禁导入）；外部 URL、协议相对目标、纯锚点，以及写在 code span 或围栏块内的路径不在范围内。

扩展点：

- **新 verify 门禁**：`scripts/verify-<invariant>.ts`，附带证明其拒绝一个无效用例的规格，再挂入 `gatesForMode`。
- **新泳道**（例如 `ci-web`）：扩展 `Mode` 联合与 `gatesForMode`；运行器本体不变。

Git hook 归属：pre-commit 只跑快速 staged 检查（lint --fix、尾随空白），pre-push 只跑 typecheck，穷举矩阵归 CI。快速本地检查点是钩子能留住的代价。

## Rule-set provenance

流程脚手架（门禁、笔记格式、`adlc-*` 技能、lefthook）从本地 **adlc-coding** kit checkout 经 `create -- adopt` 刷新，不再依赖已删除的 `ai-eng` / `@neuravoxel/ai-eng` 包。产品 Design reference 规则留在本仓 [AGENTS.md](../AGENTS.md)。
