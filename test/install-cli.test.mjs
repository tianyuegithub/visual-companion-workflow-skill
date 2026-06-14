import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = join(repoRoot, 'bin', 'visual-companion-workflow-skill.mjs');

function run(args, options = {}) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

const help = run(['--help']);
assert.equal(help.status, 0);
assert.match(help.stdout, /npx github:tianyuegithub\/visual-companion-workflow-skill install/);

const tempRoot = mkdtempSync(join(tmpdir(), 'visual-companion-skill-test-'));
try {
  const dryRun = run(['install', '--skills-dir', tempRoot, '--dry-run']);
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /Would install visual-companion-workflow/);
  assert.equal(existsSync(join(tempRoot, 'visual-companion-workflow', 'SKILL.md')), false);

  const install = run(['install', '--skills-dir', tempRoot]);
  assert.equal(install.status, 0, install.stderr);

  const installedPath = join(tempRoot, 'visual-companion-workflow', 'SKILL.md');
  assert.equal(existsSync(installedPath), true);
  assert.match(readFileSync(installedPath, 'utf8'), /# Visual Companion Workflow/);

  const overwrite = run(['install', '--skills-dir', tempRoot]);
  assert.notEqual(overwrite.status, 0);
  assert.match(overwrite.stderr, /Refusing to overwrite existing file/);

  const force = run(['install', '--skills-dir', tempRoot, '--force']);
  assert.equal(force.status, 0, force.stderr);
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
