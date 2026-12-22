#!/usr/bin/env node
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { runCrew, OFFICIAL_CYCLES, OFFICIAL_INTERVAL_MS } from './crew.mjs';
import { omegaStatus } from './omega-adapter.mjs';
import { writeMorningReport } from './reporter.mjs';
import { loadState } from './state.mjs';

const exec = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(path.join(root, '.env')); } catch { /* .env optional; real env vars take precedence in deployment */ }
const args = process.argv.slice(2);
const cmd = args[0] || 'help';
const flag = (name) => args.includes(name);
const value = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

async function toolVersion(bin, versionArgs = ['--version']) {
  try {
    const { stdout, stderr } = await exec(bin, versionArgs, { timeout: 15000 });
    return { bin, available: true, version: (stdout + stderr).trim().split('\n')[0] };
  } catch {
    return { bin, available: false };
  }
}

if (cmd === 'check-tools') {
  const tools = [
    await toolVersion('node'),
    await toolVersion('npm'),
    await toolVersion('ollama'),
    await toolVersion(process.env.TIRION_BIN || 'tirion'),
    await toolVersion(path.join(root, 'node_modules', '.bin', 'omega')),
  ];
  const omega = await omegaStatus();
  console.log(JSON.stringify({ tools, omega }, null, 2));
} else if (cmd === 'run') {
  const official = flag('--official');
  const state = await runCrew(root, {
    runId: value('--run-id', undefined),
    mode: official ? 'official' : 'short-validation',
    cycles: Number(value('--cycles', official ? OFFICIAL_CYCLES : 3)),
    intervalMs: Number(value('--interval-ms', official ? OFFICIAL_INTERVAL_MS : 0)),
    maxSteps: Number(value('--max-steps', Infinity)),
    requireTirion: flag('--require-tirion'),
  });
  console.log(JSON.stringify({ runId: state.runId, status: state.status, fixed: state.fixed, step: state.step }, null, 2));
} else if (cmd === 'resume') {
  const runId = value('--run-id');
  if (!runId) throw new Error('resume requires --run-id <id>');
  const prev = await loadState(root, runId);
  const state = await runCrew(root, {
    runId,
    mode: prev.mode,
    cycles: Number(value('--cycles', prev.mode === 'official' ? OFFICIAL_CYCLES : 3)),
    intervalMs: Number(value('--interval-ms', prev.mode === 'official' ? OFFICIAL_INTERVAL_MS : 0)),
    maxSteps: Number(value('--max-steps', Infinity)),
    requireTirion: flag('--require-tirion'),
    resume: true,
  });
  console.log(JSON.stringify({ runId: state.runId, status: state.status, fixed: state.fixed, step: state.step }, null, 2));
} else if (cmd === 'report') {
  const runId = value('--run-id');
  if (!runId) throw new Error('report requires --run-id <id>');
  const state = await loadState(root, runId);
  console.log(await writeMorningReport(root, state));
} else {
  console.log('Usage: node src/cli.mjs <check-tools|run|resume|report> [--run-id ID] [--official] [--require-tirion] [--cycles N] [--interval-ms N] [--max-steps N]');
}
