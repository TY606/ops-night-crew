import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);

/**
 * Fixer: one queue item at a time.
 * Official path: delegate the edit to Tirion headless (`tirion --prompt ...`),
 * which is what the hackathon requires for the build/fix loop.
 * Local fallback: deterministic patches for the seeded fixture, used only for
 * offline preparation/validation and always labelled as NOT Tirion in logs.
 */
export async function fixItem(workspace, item, { tirionBin = process.env.TIRION_BIN || 'tirion', requireTirion = false } = {}) {
  const tirionAvailable = requireTirion && (await isExecutable(tirionBin));
  if (tirionAvailable) {
    const prompt = `Fix this issue in the current workspace, keep tests green, do not add secrets: ${item.id} — ${item.detail}`;
    await exec(tirionBin, ['--prompt', prompt], { cwd: workspace, timeout: 10 * 60 * 1000 });
    return { id: item.id, via: 'tirion' };
  }
  if (requireTirion) {
    throw new Error('Tirion CLI not available; official run requires Tirion (install it first, see docs/EXECUTION-PLAN.md)');
  }
  await localPatch(workspace, item.id);
  return { id: item.id, via: 'local-fallback-not-tirion' };
}

async function isExecutable(bin) {
  try {
    await exec('sh', ['-c', `command -v ${JSON.stringify(bin)}`]);
    return true;
  } catch {
    return false;
  }
}

async function localPatch(workspace, id) {
  const pricing = path.join(workspace, 'src', 'pricing.mjs');
  let code = await readFile(pricing, 'utf8');
  switch (id) {
    case 'discount-math':
    case 'alert-error':
      code = code.replace('return price - percent;', 'return price * (1 - percent / 100);');
      break;
    case 'no-eval':
      code = code.replace(
        'export function evaluateRule(expression) {\n  return eval(expression);\n}',
        [
          'export function evaluateRule(expression) {',
          '  const match = /^(\\d+(?:\\.\\d+)?)\\s*([+\\-*/])\\s*(\\d+(?:\\.\\d+)?)$/.exec(expression.trim());',
          "  if (!match) throw new Error('unsupported expression');",
          '  const a = Number(match[1]);',
          '  const b = Number(match[3]);',
          "  if (match[2] === '+') return a + b;",
          "  if (match[2] === '-') return a - b;",
          "  if (match[2] === '*') return a * b;",
          '  return a / b;',
          '}',
        ].join('\n'),
      );
      break;
    case 'strict-equality':
      code = code.replace('return price == 0;', 'return price === 0;');
      break;
    case 'unused-variable':
      code = code.replace('  const unusedRate = 0.01;\n', '');
      break;
    case 'outdated-dependency': {
      const manifestPath = path.join(workspace, 'package.json');
      const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
      manifest.dependencies.lodash = '4.17.21';
      await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
      return;
    }
    default:
      throw new Error(`no local patch for ${id}`);
  }
  await writeFile(pricing, code, 'utf8');
}
