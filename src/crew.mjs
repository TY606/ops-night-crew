import path from 'node:path';
import { fixItem } from './fixer.mjs';
import { RunLog } from './log.mjs';
import { writeMorningReport } from './reporter.mjs';
import { seedWorkspace } from './seed.mjs';
import { initialState, loadState, saveState } from './state.mjs';
import { verify } from './verifier.mjs';
import { watch } from './watcher.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Official run must span >= 6 hours. Sleep happens only BETWEEN cycles,
// so 13 cycles x 30 min = 12 intervals = 6.0 h of waiting plus per-cycle
// work time. (12 cycles would be only 11 intervals = 5.5 h + work.)
export const OFFICIAL_CYCLES = 13;
export const OFFICIAL_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Ops Night Crew state machine.
 * Watcher -> Fixer (one item) -> Verifier (quality gate) -> Reporter.
 * State is checkpointed to disk after every step; killing the process and
 * running `resume` continues from the last checkpoint without redoing
 * completed fixes (pull-the-plug test).
 */
export async function runCrew(root, options = {}) {
  const {
    runId = `run-${new Date().toISOString().replace(/[:.]/g, '-')}`,
    mode = 'short-validation',
    cycles = mode === 'official' ? OFFICIAL_CYCLES : 3,
    intervalMs = mode === 'official' ? OFFICIAL_INTERVAL_MS : 0,
    maxSteps = Infinity,
    requireTirion = false,
    resume = false,
  } = options;

  let state;
  if (resume) {
    state = await loadState(root, runId);
    if (state.status === 'finished') return state;
  } else {
    state = initialState(runId, mode);
  }
  const log = new RunLog(root, runId);
  const workspace = path.join(root, 'runs', runId, 'workspace');

  if (!resume) {
    await seedWorkspace(root, runId);
    state.status = 'running';
    await saveState(root, state);
    await log.write('crew', 'run-started', { mode, cycles, intervalMs, requireTirion });
    if (mode === 'short-validation') {
      await log.write('crew', 'short-validation-notice', {
        note: 'Short validation only — this is NOT the official 6-hour unattended run log.',
      });
    }
  } else {
    state.status = 'running';
    await saveState(root, state);
    await log.write('crew', 'run-resumed', { fromStep: state.step, cycle: state.cycle, fixed: state.fixed.map((f) => f.id) });
  }

  let stepsThisProcess = 0;
  while (state.cycle < cycles) {
    if (stepsThisProcess >= maxSteps) {
      state.status = 'interrupted';
      await saveState(root, state);
      await log.write('crew', 'interrupted-checkpoint', { step: state.step, cycle: state.cycle });
      return state;
    }

    state.cycle += 1;
    const found = await watch(workspace);
    const alreadyFixed = new Set(state.fixed.map((f) => f.id));
    state.queue = found.filter((i) => !alreadyFixed.has(i.id));
    state.step += 1;
    stepsThisProcess += 1;
    await saveState(root, state);
    await log.write('watcher', 'scan-complete', { cycle: state.cycle, queued: state.queue.map((i) => i.id) });

    for (const item of state.queue) {
      if (stepsThisProcess >= maxSteps) {
        state.status = 'interrupted';
        await saveState(root, state);
        await log.write('crew', 'interrupted-checkpoint', { step: state.step, cycle: state.cycle });
        return state;
      }
      try {
        const result = await fixItem(workspace, item, { requireTirion });
        state.fixed.push(result);
        state.step += 1;
        stepsThisProcess += 1;
        await saveState(root, state);
        await log.write('fixer', 'item-fixed', result);
      } catch (err) {
        state.blocked.push({ id: item.id, error: String(err.message || err) });
        state.step += 1;
        stepsThisProcess += 1;
        await saveState(root, state);
        await log.write('fixer', 'item-blocked', { id: item.id, error: String(err.message || err) });
      }
    }

    const gate = await verify(workspace);
    state.gateResults.push({ cycle: state.cycle, pass: gate.pass, checks: gate.checks });
    state.step += 1;
    stepsThisProcess += 1;
    await saveState(root, state);
    await log.write('verifier', 'quality-gate', { cycle: state.cycle, pass: gate.pass, checks: gate.checks });
    if (!gate.pass && state.cycle === cycles) {
      state.needsHuman.push('quality gate still failing at end of run; see events.jsonl');
    }

    if (intervalMs > 0 && state.cycle < cycles) {
      await log.write('crew', 'waiting-next-cycle', { intervalMs });
      await sleep(intervalMs);
    }
  }

  state.status = 'finished';
  state.finishedAt = new Date().toISOString();
  await saveState(root, state);
  const report = await writeMorningReport(root, state);
  await log.write('reporter', 'morning-report-written', { report });
  await log.write('crew', 'run-finished', { fixed: state.fixed.map((f) => f.id), steps: state.step });
  return state;
}
