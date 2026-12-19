import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { runDir } from './state.mjs';

/** Timestamped run log: human-readable .log plus machine-readable .jsonl, both append-only. */
export class RunLog {
  constructor(root, runId) {
    this.dir = runDir(root, runId);
    this.logFile = path.join(this.dir, 'run.log');
    this.jsonlFile = path.join(this.dir, 'events.jsonl');
  }

  async write(agent, event, detail = {}) {
    await mkdir(this.dir, { recursive: true });
    const ts = new Date().toISOString();
    const line = `${ts} [${agent}] ${event} ${JSON.stringify(detail)}`;
    await appendFile(this.logFile, line + '\n', 'utf8');
    await appendFile(this.jsonlFile, JSON.stringify({ ts, agent, event, ...detail }) + '\n', 'utf8');
    return line;
  }
}
