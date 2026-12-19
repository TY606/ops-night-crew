import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function runDir(root, runId) {
  return path.join(root, 'runs', runId);
}

export function statePath(root, runId) {
  return path.join(runDir(root, runId), 'state.json');
}

export function initialState(runId, mode) {
  return {
    runId,
    mode, // 'short-validation' | 'official'
    status: 'created',
    step: 0,
    cycle: 0,
    queue: [],
    fixed: [],
    blocked: [],
    needsHuman: [],
    gateResults: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    finishedAt: null,
  };
}

/** Atomic save: write temp file then rename, so a crash mid-write cannot corrupt state. */
export async function saveState(root, state) {
  const dir = runDir(root, state.runId);
  await mkdir(dir, { recursive: true });
  state.updatedAt = new Date().toISOString();
  const tmp = path.join(dir, `.state.${process.pid}.tmp`);
  await writeFile(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8');
  await rename(tmp, statePath(root, state.runId));
  return state;
}

export async function loadState(root, runId) {
  const raw = await readFile(statePath(root, runId), 'utf8');
  return JSON.parse(raw);
}
