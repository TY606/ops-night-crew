import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { runDir } from './state.mjs';

/** 晨间报告：修了什么、质量门结果、卡住什么、需要人看什么。 */
export async function writeMorningReport(root, state) {
  const lines = [
    `# 晨间报告 — Ops Night Crew 夜间运维值班队（${state.runId}）`,
    '',
    `- 运行模式：${state.mode}${state.mode === 'short-validation' ? '（短时验证，不是正式的 6 小时无人值守运行日志）' : '（正式无人值守运行）'}`,
    `- 状态：${state.status}`,
    `- 巡检轮次：${state.cycle}，已落盘检查点步数：${state.step}`,
    `- 开始时间：${state.createdAt}`,
    `- 结束时间：${state.finishedAt || '未结束'}`,
    '',
    '## 已修复',
    ...(state.fixed.length ? state.fixed.map((f) => `- ${f.id}（修复方式：${f.via}）`) : ['- 无']),
    '',
    '## 质量门',
    ...(state.gateResults.length
      ? state.gateResults.map((g) => `- 第 ${g.cycle} 轮：${g.pass ? '通过' : '未通过'} — ${g.checks.map((c) => `${c.name}=${c.pass ? '正常' : '失败'}${c.placeholder ? '（本地占位，非 SonarQube 真实结果）' : ''}`).join('，')}`)
      : ['- 未运行']),
    '',
    '## 卡住 / 需要人处理',
    ...(state.blocked.length || state.needsHuman.length
      ? [...state.blocked, ...state.needsHuman].map((b) => `- ${typeof b === 'string' ? b : JSON.stringify(b)}`)
      : ['- 无']),
    '',
  ];
  const file = path.join(runDir(root, state.runId), 'morning-report.md');
  await writeFile(file, lines.join('\n'), 'utf8');
  return file;
}
