import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);

/**
 * Verifier: the quality gate. A fix is only accepted when tests pass and the
 * static checks are clean. When SonarQube Cloud credentials are configured
 * (SONAR_TOKEN + SONAR_PROJECT_KEY) the real quality-gate status is queried;
 * otherwise a clearly-labelled local placeholder gate runs instead.
 */
export async function verify(workspace) {
  const checks = [];

  let testsPass = false;
  let testOutput = '';
  try {
    const { stdout, stderr } = await exec('node', ['--test', '--test-force-exit', 'test/*.test.mjs'], { cwd: workspace, timeout: 60000, killSignal: 'SIGKILL' });
    testsPass = true;
    testOutput = (stdout + stderr).slice(-2000);
  } catch (err) {
    testOutput = `${err.stdout || ''}${err.stderr || ''}`.slice(-2000);
  }
  checks.push({ name: 'unit-tests', pass: testsPass });

  const code = await readFile(path.join(workspace, 'src', 'pricing.mjs'), 'utf8').catch(() => '');
  checks.push({ name: 'no-eval', pass: !/\beval\s*\(/.test(code) });
  checks.push({ name: 'strict-equality', pass: !/[^=!<>]==[^=]/.test(code) });
  checks.push({ name: 'no-unused-fixture-var', pass: !/unusedRate/.test(code) });
  checks.push({
    name: 'no-hardcoded-secret-pattern',
    pass: !/(api[_-]?key|password|secret)\s*[:=]\s*['"][^'"]+['"]/i.test(code),
  });

  const manifest = JSON.parse(await readFile(path.join(workspace, 'package.json'), 'utf8').catch(() => '{}'));
  checks.push({ name: 'dependency-current', pass: manifest.dependencies?.lodash === '4.17.21' });

  const sonar = await sonarGate();
  checks.push(sonar);

  return { pass: checks.every((c) => c.pass), checks, testOutput };
}

async function sonarGate() {
  const token = process.env.SONAR_TOKEN;
  const projectKey = process.env.SONAR_PROJECT_KEY;
  if (!token || !projectKey) {
    return {
      name: 'sonarqube-cloud-quality-gate',
      pass: true,
      placeholder: true,
      detail: 'LOCAL PLACEHOLDER — SonarQube Cloud project authorized, but SONAR_TOKEN / SONAR_PROJECT_KEY not configured on this host yet; not a real Sonar result',
    };
  }
  const url = `https://sonarcloud.io/api/qualitygates/project_status?projectKey=${encodeURIComponent(projectKey)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) return { name: 'sonarqube-cloud-quality-gate', pass: false, detail: `Sonar API HTTP ${res.status}` };
  const body = await res.json();
  const status = body?.projectStatus?.status;
  return { name: 'sonarqube-cloud-quality-gate', pass: status === 'OK', detail: `status=${status}` };
}
