#!/usr/bin/env node
// scripts/check-syntax.mjs
//
// Lightweight syntax gate used by `npm run verify` and CI. Runs `node --check`
// over every backend module and invokes esbuild (via vite, already installed in
// web/) for the JSX sources so a broken component fails fast without a full
// production build.

import { execFileSync } from 'node:child_process';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.wrangler', '.vite']);

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const failures = [];
let checked = 0;

// 1. Backend + tooling: plain ESM, so `node --check` is enough.
const backendFiles = walk(join(root, 'functions'))
  .concat(walk(join(root, 'tests')).filter((file) => !file.includes('helpers/fixtures')))
  .filter((file) => ['.js', '.mjs'].includes(extname(file)));

for (const file of backendFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    checked += 1;
  } catch (error) {
    failures.push({ file, message: String(error.stderr || error.message).trim() });
  }
}

// 2. Frontend: JSX needs a parser. Use esbuild when available.
const webSrc = join(root, 'web', 'src');
const esbuildPath = join(root, 'web', 'node_modules', 'esbuild', 'lib', 'main.js');

if (existsSync(webSrc) && existsSync(esbuildPath)) {
  const { build } = await import(esbuildPath);
  const webFiles = walk(webSrc).filter((file) => ['.js', '.jsx'].includes(extname(file)));

  for (const file of webFiles) {
    try {
      await build({
        entryPoints: [file],
        bundle: false,
        write: false,
        logLevel: 'silent',
        loader: { '.js': 'jsx', '.jsx': 'jsx' },
        jsx: 'automatic',
      });
      checked += 1;
    } catch (error) {
      failures.push({
        file,
        message: (error.errors || [{ text: error.message }]).map((item) => item.text).join('\n'),
      });
    }
  }
} else if (existsSync(webSrc)) {
  console.warn('[check-syntax] web/node_modules/esbuild not found — skipping JSX check. Run `npm install --prefix web`.');
}

if (failures.length) {
  console.error(`\n✖ Syntax check failed for ${failures.length} file(s):\n`);
  for (const failure of failures) {
    console.error(`  ${relative(root, failure.file)}`);
    console.error(`    ${failure.message.split('\n').join('\n    ')}\n`);
  }
  process.exit(1);
}

console.log(`✔ Syntax check passed (${checked} files)`);
