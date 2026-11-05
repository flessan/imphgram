import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe('UI cleanup guardrails', () => {
  it('keeps the completed Cloudinary migration out of Settings', () => {
    const settings = readFileSync('web/src/pages/Settings.jsx', 'utf8');
    expect(settings).not.toMatch(/Mulai migrasi|migration-panel|migration-plan|\/media\/migrate/);
  });

  it('never collapses flex/grid gaps below the 2px minimum', () => {
    const css = ['web/src/design-system.css', 'web/src/styles.css'].map((file) => readFileSync(file, 'utf8')).join('\n');
    expect(css).not.toMatch(/gap:\s*(0|1px|0px|1)\s*[;}]/);
    const offenders = walk('web/src')
      .filter((path) => /\.(jsx?|tsx?)$/.test(path))
      .filter((path) => /\bgap:\s*(0|1)\s*[,}]|\bgap:\s*['"](0|1)(px)?['"]/.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
