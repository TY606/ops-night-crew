import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Seeds a deliberately flawed sample service into runs/<runId>/workspace.
 * It is generated at runtime (and git-ignored) so the submission repo itself
 * stays clean enough to pass the SonarQube quality gate, while the crew still
 * has real defects to find and fix. No real secrets, no employer data.
 */
export async function seedWorkspace(root, runId) {
  const ws = path.join(root, 'runs', runId, 'workspace');
  await mkdir(path.join(ws, 'src'), { recursive: true });
  await mkdir(path.join(ws, 'test'), { recursive: true });

  await writeFile(
    path.join(ws, 'package.json'),
    JSON.stringify(
      {
        name: 'sample-service',
        version: '0.1.0',
        private: true,
        type: 'module',
        // Simulated outdated dependency (never installed; version string only).
        dependencies: { lodash: '4.17.20' },
      },
      null,
      2,
    ) + '\n',
    'utf8',
  );

  // Intentional defects for the crew:
  //  1. discount() subtracts the wrong amount (failing test)
  //  2. evaluateRule() uses eval() (security hotspot Sonar would flag)
  //  3. unused variable + loose equality (code smells)
  await writeFile(
    path.join(ws, 'src', 'pricing.mjs'),
    [
      'export function discount(price, percent) {',
      '  const unusedRate = 0.01;',
      '  return price - percent;',
      '}',
      '',
      'export function evaluateRule(expression) {',
      '  return eval(expression);',
      '}',
      '',
      'export function isFree(price) {',
      '  return price == 0;',
      '}',
      '',
    ].join('\n'),
    'utf8',
  );

  await writeFile(
    path.join(ws, 'test', 'pricing.test.mjs'),
    [
      "import { test } from 'node:test';",
      "import assert from 'node:assert/strict';",
      "import { discount, evaluateRule, isFree } from '../src/pricing.mjs';",
      '',
      "test('discount applies percent', () => {",
      '  assert.equal(discount(200, 25), 150);',
      '});',
      '',
      "test('evaluateRule adds numbers without eval', () => {",
      "  assert.equal(evaluateRule('2 + 3'), 5);",
      '});',
      '',
      "test('isFree only for zero', () => {",
      '  assert.equal(isFree(0), true);',
      "  assert.equal(isFree('0'), false);",
      '});',
      '',
    ].join('\n'),
    'utf8',
  );

  await writeFile(
    path.join(ws, 'alerts.log'),
    [
      '2026-12-19T22:01:00Z WARN pricing latency p95=1800ms',
      '2026-12-19T22:04:00Z ERROR discount test failing in CI',
      '2026-12-19T22:07:00Z WARN dependency lodash 4.17.20 is outdated',
      '2026-12-19T22:09:00Z INFO deploy window opens 03:00',
      '',
    ].join('\n'),
    'utf8',
  );

  return ws;
}
