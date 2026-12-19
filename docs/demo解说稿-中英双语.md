# Demo 解说稿（中英双语，≤3 分钟）

录制要求：展示 Tirion 构建过程、Agent 运行、断点续跑测试。
字幕建议英文为主、中文为辅（评委看英文，用户看中文）。

## 0:00–0:25 开场 / Hook

- 画面：凌晨的终端，告警日志滚动；标题 Ops Night Crew。
- EN: "Every night, small ops chores pile up — failing tests, outdated
  dependencies, security hotspots. Ops Night Crew is a team of agents that
  handles them while you sleep."
- 中文：「每天夜里，小运维活都在堆积——失败的测试、过时的依赖、安全热点。
  Ops Night Crew 是一支在你睡觉时干活的 Agent 值班队。」

## 0:25–1:00 用 Tirion 构建 / Built with Tirion

- 画面：Tirion 里打开项目，输入构建提示，代码生成；SonarQube 检查通过。
- EN: "We built the crew with Tirion, Sonar's coding agent. It wrote the
  Watcher, Fixer and Verifier, with SonarQube checks in the loop."
- 中文：「我们用 Sonar 的编码 Agent Tirion 构建这支值班队，
  Watcher、Fixer、Verifier 都由它写，SonarQube 检查全程在环。」

## 1:00–1:50 在 Omega 上值班 / Running on Omega

- 画面：Omega 运行三 Agent；Watcher 把告警入队，Fixer 调 Tirion 修一个
  `eval()` 热点，Verifier 跑测试并查质量门，日志带时间戳滚动。
- EN: "On Omega, the Watcher queues safe fixes from the alert stream, the
  Fixer delegates each edit to Tirion, and the Verifier only accepts a fix
  when tests pass and the SonarQube quality gate is green."
- 中文：「在 Omega 上，Watcher 把告警里能安全修的入队，Fixer 把每次改动
  交给 Tirion，Verifier 只在测试通过且 SonarQube 质量门变绿时才验收。」

## 1:50–2:30 断点续跑 / Pull-the-plug test

- 画面：中途杀掉进程，重启 resume，从检查点继续，已修的不重做。
- EN: "Pull the plug mid-shift — state is checkpointed after every step,
  so on restart the crew resumes exactly where it stopped. No fix is
  applied twice."
- 中文：「值班中途拔电——状态每一步都落盘，重启后从检查点精确续跑，
  修好的绝不重做。」

## 2:30–3:00 晨间报告 / Morning report

- 画面：6 小时日志与晨间报告：修了什么、门过没过、什么需要人看。
- EN: "Six hours later you wake up to a timestamped log and a morning
  report: what was fixed, what passed the gate, and what still needs a
  human. That's a night shift you can trust."
- 中文：「六小时后你醒来，看到带时间戳的日志和晨间报告：修了什么、
  质量门过没过、什么还需要人看。这才是能放心的夜班。」
