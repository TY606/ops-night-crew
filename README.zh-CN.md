# Ops Night Crew — 夜间运维值班队

[English version](README.md)

这是 WeMakeDevs **Night Shift** 黑客松的参赛项目：用 **Tirion**（Sonar 的编码
Agent）构建、用 **Omega**（Future AGI 开源 Agent 框架）运行、由
**SonarQube Cloud** 做质量门卡口。

你睡觉时，值班队盯着服务的告警流和代码库，把能安全修的问题入队，逐个修复，
每修一个都过测试和质量门验收，最后留一份晨间报告。

## 三个 Agent

| Agent | 职责 |
| --- | --- |
| **Watcher 值班员** | 巡检告警日志与目标代码，分类并把安全可修项入队（失败测试、`eval()` 安全热点、过时依赖、代码异味）。 |
| **Fixer 维修工** | 一次取一个队列项，调用 Tirion 无头模式（`tirion --prompt ...`）改代码。本地确定性补丁只是离线准备用的兜底，日志里始终标注 `local-fallback-not-tirion`，不冒充 Tirion。 |
| **Verifier/Reporter 验收+交班** | 跑单元测试与静态检查，查询 SonarQube Cloud 质量门；门不过不算修好。写带时间戳的运行日志和晨间报告。 |

状态每一步都原子落盘，中途杀掉进程再 `resume` 会从上次检查点续跑，
已修好的不重做——这就是官方要求的断点续跑（pull-the-plug）测试。

## 运行

需要 Node.js >= 22.18。

```bash
npm install
npm test
npm run check-tools     # 检查 Node / npm / Ollama / Tirion / Omega 可用性
npm run run:short       # 短时验证（不是正式 6 小时日志）
node src/cli.mjs run --run-id demo --max-steps 2   # 故意中断
node src/cli.mjs resume --run-id demo              # 续跑，不重复修复
```

正式无人值守运行（需先装好 Tirion 并配好模型）：

```bash
npm run run:official    # 13 轮、间隔 30 分钟（12 次间隔 = 6.0 小时等待 + 工作时间，总时长 ≥6 小时），强制要求 Tirion
```

## 目录

- `src/crew.mjs` — 状态机编排（Watcher → Fixer → Verifier → Reporter）
- `src/watcher.mjs`、`src/fixer.mjs`、`src/verifier.mjs`、`src/reporter.mjs`
- `src/state.mjs` — 原子检查点存取；`src/log.mjs` — `runs/<id>/run.log` + `events.jsonl` 时间戳日志
- `src/seed.mjs` — 运行时在 `runs/<id>/workspace` 生成带毛病的示例服务（不入库，保证本仓库能过质量门；无真实密钥/雇主数据）
- `src/omega-adapter.mjs` — Omega 包集成点与可用性检查
- `runs/<id>/morning-report.md` — 晨间报告
- `docs/执行清单与排期.md` — 执行清单与排期
- `docs/demo解说稿-中英双语.md` — demo 解说稿（中英双语）

## 配置

复制 `.env.example` 为本地 `.env`（真实值不要提交）：
`SONAR_TOKEN`、`SONAR_PROJECT_KEY`、`TIRION_BIN`、`NIGHT_MODEL`
（例如 Ollama 本地免费模型）。

## 当前状态

本地准备版。Omega CLI 与包已装到项目目录并验证可导入；短时验证与断点续跑通过。
正式 6 小时无人值守日志、SonarQube Cloud 质量门、demo 视频按
`docs/执行清单与排期.md` 在赛期内完成。短时验证日志有明确标注，
不是正式运行日志。

## 许可证

MIT，见 [LICENSE](LICENSE)。
