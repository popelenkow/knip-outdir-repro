#!/usr/bin/env node
import { execFileSync, execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

const cases = [
  {
    dir: 'case-0-tsc-outdir',
    title: 'TypeScript package built by tsc — the control',
    config: 'tsconfig.json with outDir',
    expectFalsePositive: false,
  },
  {
    dir: 'case-1-bundler-noemit',
    title: 'TypeScript package built by tsup/vite/rollup',
    config: 'tsconfig.json with noEmit, no outDir',
    expectFalsePositive: true,
  },
  {
    dir: 'case-2-jsconfig',
    title: 'Plain-JS package configured the standard JS way',
    config: 'jsconfig.json with outDir (knip reads only tsconfig.json)',
    expectFalsePositive: true,
  },
  {
    dir: 'case-3-no-config',
    title: 'Plain-JS package with no compiler config',
    config: 'no tsconfig.json and no jsconfig.json',
    expectFalsePositive: true,
  },
];

// The fixture is identical in every case: shared exports `usedByApp` (imported by app)
// and `trulyUnused` (imported by nobody), and dist/ is present on disk.
const CORRECT = ['trulyUnused'];
const FALSE_POSITIVE = 'usedByApp';

// Call knip's entry point through node: the npx/npm shims are .cmd files on Windows,
// which node refuses to spawn without a shell.
const run = (cwd) => {
  const bin = join(cwd, 'node_modules', 'knip', 'bin', 'knip.js');
  const stdout = execFileSync(process.execPath, [bin, '--reporter', 'json'], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  return JSON.parse(stdout);
};

let failures = 0;

for (const { dir, title, config, expectFalsePositive } of cases) {
  const cwd = join(root, dir);
  console.log(`\n${'='.repeat(72)}\n${dir}\n  ${title}\n  ${config}\n${'='.repeat(72)}`);

  if (!existsSync(join(cwd, 'node_modules'))) {
    console.log('  installing…');
    execSync('npm install --silent --no-audit --no-fund', { cwd, stdio: 'ignore' });
  }

  execSync('node build.mjs', { cwd, stdio: 'ignore' });

  // knip exits non-zero when it reports issues, which is the expected path here.
  let report;
  try {
    report = run(cwd);
  } catch (error) {
    report = JSON.parse(error.stdout);
  }

  const found = [];
  for (const issue of report.issues ?? []) {
    for (const item of issue.exports ?? []) found.push({ file: issue.file, name: item.name });
  }

  const falsePositive = found.some((f) => f.name === FALSE_POSITIVE);

  console.log(`\n  expected: ${CORRECT.join(', ')}`);
  console.log(`  reported: ${found.map((f) => f.name).join(', ') || '(none)'}`);

  if (falsePositive) {
    console.log(
      `\n  FALSE POSITIVE: \`${FALSE_POSITIVE}\` is reported unused, but packages/app imports it.` +
        `\n  The import bound to dist/index.js instead of the source file,` +
        `\n  leaving the source export unreferenced.`
    );
  } else {
    console.log('\n  correct — knip resolved the import to source.');
  }

  if (falsePositive !== expectFalsePositive) {
    failures++;
    console.log(`\n  UNEXPECTED: this case was supposed to ${expectFalsePositive ? 'fail' : 'pass'}.`);
  }
}

const broken = cases.filter((c) => c.expectFalsePositive).length;
console.log(`\n${'='.repeat(72)}`);
console.log(`${broken} of ${cases.length} cases report \`${FALSE_POSITIVE}\` as unused (false positive).`);
console.log(
  `The control (${cases[0].dir}) differs only by declaring outDir, which is what\n` +
    'makes the dist -> src source mapping derivable.'
);
if (failures > 0) console.log(`\n${failures} case(s) did not behave as documented.`);
console.log('='.repeat(72));
process.exit(failures > 0 ? 1 : 0);
