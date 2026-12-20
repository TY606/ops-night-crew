import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runCrew, OFFICIAL_CYCLES, OFFICIAL_INTERVAL_MS } from '../src/crew.mjs';
import { seedWorkspace } from '../src/seed.mjs';
import { loadState } from '../src/state.mjs';
import { verify } from '../src/verifier.mjs';
import { watch } from '../src/watcher.mjs';

async function tempRoot() {
  return mkdtemp(path.join(os.tmpdir(), 'ops-night-crew-'));
}

test('watcher finds seeded defects', async () => {
  const root = await tempRoot();
  const ws = await seedWorkspace(root, 't1');
  const items = await watch(ws);
  const ids = items.map((i) => i.id);
  assert.ok(ids.includes('no-eval'));
  assert.ok(ids.includes('discount-math'));
  assert.ok(ids.includes('outdated-dependency'));
});

test('verifier blocks the unfixed workspace', async () => {
  const root = await tempRoot();
  const ws = await seedWorkspace(root, 't2');
  const gate = await verify(ws);
  assert.equal(gate.pass, false);
});

test('short run fixes everything and writes Chinese morning report', async () => {
  const root = await tempRoot();
  const state = await runCrew(root, { runId: 'short1', mode: 'short-validation', cycles: 2 });
  assert.equal(state.status, 'finished');
  assert.ok(state.fixed.length >= 5);
  assert.equal(state.gateResults.at(-1).pass, true);
  const report = await readFile(path.join(root, 'runs', 'short1', 'morning-report.md'), 'utf8');
  assert.match(report, /晨间报告/);
  assert.match(report, /不是正式的 6 小时无人值守运行日志/);
  const log = await readFile(path.join(root, 'runs', 'short1', 'run.log'), 'utf8');
  assert.match(log, /short-validation-notice/);
});

test('pull-the-plug: interrupted run resumes without redoing fixes', async () => {
  const root = await tempRoot();
  const first = await runCrew(root, { runId: 'plug1', mode: 'short-validation', cycles: 2, maxSteps: 2 });
  assert.equal(first.status, 'interrupted');
  const fixedBefore = first.fixed.map((f) => f.id);
  assert.ok(fixedBefore.length >= 1);

  const resumed = await runCrew(root, { runId: 'plug1', mode: 'short-validation', cycles: 2, resume: true });
  assert.equal(resumed.status, 'finished');
  const ids = resumed.fixed.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length, 'no fix applied twice');
  const saved = await loadState(root, 'plug1');
  assert.equal(saved.status, 'finished');
});

test('official defaults span at least 6 hours (sleep is between cycles only)', () => {
  const waitingMs = (OFFICIAL_CYCLES - 1) * OFFICIAL_INTERVAL_MS;
  assert.ok(waitingMs >= 6 * 60 * 60 * 1000, `waiting ${waitingMs}ms must be >= 6h before work time`);
  assert.equal(OFFICIAL_CYCLES, 13);
  assert.equal(OFFICIAL_INTERVAL_MS, 30 * 60 * 1000);
});
