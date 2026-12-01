#!/usr/bin/env node
// Appends a structured entry to docs/evidence/build-log.md and a row to docs/evidence/model-routing.md.
// Usage: node scripts/evidence-log.mjs --task "..." --model "..." --effort high --skill booking-concurrency \
//          --why "..." --result "..." [--agent scheduler] [--tests "42 passed"] [--phase 1.6]
// Commit hash and timestamp are captured automatically (hash = HEAD at log time; log after committing for accuracy).
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(root, 'docs/evidence');
const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
}
const required = ['task', 'model', 'effort', 'result'];
const missing = required.filter((k) => !args[k]);
if (missing.length) {
  console.error(`Missing: ${missing.map((m) => '--' + m).join(', ')}`);
  process.exit(1);
}
const efforts = ['low', 'medium', 'high', 'xhigh'];
if (!efforts.includes(args.effort)) {
  console.error(`--effort must be one of ${efforts.join(', ')}`);
  process.exit(1);
}

let commit = 'uncommitted';
try { commit = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
const now = new Date().toISOString();
const clean = (s = '') => String(s).replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();

mkdirSync(dir, { recursive: true });

const logFile = resolve(dir, 'build-log.md');
if (!existsSync(logFile)) writeFileSync(logFile, '# Build log (append-only)\n\n');
appendFileSync(
  logFile,
  [
    `## ${now} — ${clean(args.task)}`,
    `- Phase: ${clean(args.phase) || '-'}  | Agent: ${clean(args.agent) || 'lead'}  | Skill: ${clean(args.skill) || '-'}`,
    `- Model: ${clean(args.model)}  | Effort: ${args.effort}`,
    `- Why this model/effort: ${clean(args.why) || '-'}`,
    `- Tests: ${clean(args.tests) || '-'}  | Commit: ${commit}`,
    `- Outcome: ${clean(args.result)}`,
    '',
  ].join('\n'),
);

const routeFile = resolve(dir, 'model-routing.md');
if (!existsSync(routeFile)) {
  writeFileSync(
    routeFile,
    '# Model & reasoning-effort routing\n\n| Date | Task | Model | Effort | Why | Skill/Agent | Commit | Tests | Outcome |\n|---|---|---|---|---|---|---|---|---|\n',
  );
}
appendFileSync(
  routeFile,
  `| ${now.slice(0, 16)}Z | ${clean(args.task)} | ${clean(args.model)} | ${args.effort} | ${clean(args.why) || '-'} | ${clean(args.skill) || '-'}${args.agent ? ' / ' + clean(args.agent) : ''} | ${commit} | ${clean(args.tests) || '-'} | ${clean(args.result)} |\n`,
);

console.log(`Logged: ${clean(args.task)} (${args.model}, ${args.effort}, ${commit})`);
