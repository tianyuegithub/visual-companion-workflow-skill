#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));
const skillSource = join(packageRoot, 'SKILL.md');
const skillDirName = 'visual-companion-workflow';

function usage() {
  return `Visual Companion Workflow Skill ${packageJson.version}

Usage:
  visual-companion-workflow-skill install [options]
  npx github:tianyuegithub/visual-companion-workflow-skill install [options]

Options:
  --target <name>      Install target: claude, codex, agents, all. Default: claude
  --skills-dir <path>  Custom skills root directory. Installs under <path>/${skillDirName}
  --force              Overwrite an existing SKILL.md
  --dry-run            Print what would happen without writing files
  --version            Print version
  -h, --help           Show help

Default target paths:
  claude  ~/.claude/skills/${skillDirName}/SKILL.md
  codex   ~/.codex/skills/${skillDirName}/SKILL.md
  agents  ~/.agents/skills/${skillDirName}/SKILL.md
`;
}

function expandHome(input) {
  if (input === '~') {
    return homedir();
  }
  if (input.startsWith('~/')) {
    return join(homedir(), input.slice(2));
  }
  return input;
}

function nextValue(args, index, flag) {
  const value = args[index + 1];
  if (!value || value.startsWith('-')) {
    throw new Error(`${flag} requires a value.`);
  }
  return value;
}

function parseArgs(argv) {
  const options = {
    command: 'install',
    target: 'claude',
    skillsDir: null,
    force: false,
    dryRun: false,
  };

  let commandSeen = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '-h' || arg === '--help') {
      options.command = 'help';
      continue;
    }
    if (arg === '--version') {
      options.command = 'version';
      continue;
    }
    if (arg === '--force') {
      options.force = true;
      continue;
    }
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (arg === '--target') {
      options.target = nextValue(argv, index, arg);
      index += 1;
      continue;
    }
    if (arg.startsWith('--target=')) {
      options.target = arg.slice('--target='.length);
      continue;
    }
    if (arg === '--skills-dir') {
      options.skillsDir = nextValue(argv, index, arg);
      index += 1;
      continue;
    }
    if (arg.startsWith('--skills-dir=')) {
      options.skillsDir = arg.slice('--skills-dir='.length);
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    }
    if (commandSeen) {
      throw new Error(`Unexpected argument: ${arg}`);
    }
    options.command = arg;
    commandSeen = true;
  }

  return options;
}

function targetRoots(target, customSkillsDir) {
  if (customSkillsDir) {
    return [resolve(expandHome(customSkillsDir))];
  }

  const home = homedir();
  const roots = {
    claude: [join(home, '.claude', 'skills')],
    codex: [join(home, '.codex', 'skills')],
    agents: [join(home, '.agents', 'skills')],
    all: [
      join(home, '.claude', 'skills'),
      join(home, '.codex', 'skills'),
      join(home, '.agents', 'skills'),
    ],
  };

  if (!Object.hasOwn(roots, target)) {
    throw new Error(`Unknown target "${target}". Use claude, codex, agents, or all.`);
  }
  return roots[target];
}

function install(options) {
  const roots = targetRoots(options.target, options.skillsDir);
  const installed = [];

  for (const root of roots) {
    const skillDir = join(root, skillDirName);
    const destination = join(skillDir, 'SKILL.md');

    if (options.dryRun) {
      installed.push(destination);
      continue;
    }

    if (existsSync(destination) && !options.force) {
      throw new Error(
        `Refusing to overwrite existing file: ${destination}\n` +
          'Re-run with --force if you intentionally want to replace it.',
      );
    }

    mkdirSync(skillDir, { recursive: true });
    copyFileSync(skillSource, destination);
    installed.push(destination);
  }

  const verb = options.dryRun ? 'Would install' : 'Installed';
  console.log(`${verb} ${skillDirName}:`);
  for (const destination of installed) {
    console.log(`- ${destination}`);
  }
  if (!options.dryRun) {
    console.log('\nRestart Claude Code / Codex if your agent does not detect new skills live.');
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.command === 'help') {
    console.log(usage());
    return;
  }
  if (options.command === 'version') {
    console.log(packageJson.version);
    return;
  }
  if (options.command !== 'install') {
    throw new Error(`Unknown command: ${options.command}`);
  }

  install(options);
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error.message}`);
  console.error('\nRun with --help for usage.');
  process.exit(1);
}
