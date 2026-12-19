import { readFile } from 'node:fs/promises';
import path from 'node:path';

/** Watcher: scans the alert stream and the target code, queues safe-to-fix items. */
export async function watch(workspace) {
  const items = [];
  const alerts = await readFile(path.join(workspace, 'alerts.log'), 'utf8').catch(() => '');
  for (const line of alerts.split('\n')) {
    if (line.includes('ERROR')) items.push({ id: 'alert-error', kind: 'alert', severity: 'high', detail: line.trim() });
    if (line.includes('outdated')) items.push({ id: 'outdated-dependency', kind: 'dependency', severity: 'medium', detail: line.trim() });
  }

  const code = await readFile(path.join(workspace, 'src', 'pricing.mjs'), 'utf8').catch(() => '');
  if (/\beval\s*\(/.test(code)) {
    items.push({ id: 'no-eval', kind: 'security', severity: 'high', detail: 'eval() in src/pricing.mjs' });
  }
  if (/[^=!<>]==[^=]/.test(code)) {
    items.push({ id: 'strict-equality', kind: 'smell', severity: 'low', detail: 'loose equality == in src/pricing.mjs' });
  }
  if (/const unusedRate/.test(code)) {
    items.push({ id: 'unused-variable', kind: 'smell', severity: 'low', detail: 'unused variable unusedRate' });
  }
  if (/return price - percent;/.test(code)) {
    items.push({ id: 'discount-math', kind: 'bug', severity: 'high', detail: 'discount() subtracts percent instead of applying it' });
  }

  // De-duplicate by id, keep highest severity first.
  const byId = new Map(items.map((i) => [i.id, i]));
  const rank = { high: 0, medium: 1, low: 2 };
  return [...byId.values()].sort((a, b) => rank[a.severity] - rank[b.severity]);
}
