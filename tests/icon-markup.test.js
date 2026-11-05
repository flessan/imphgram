import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe('icon markup regression', () => {
  it('never stores JSX icon markup inside string literals', () => {
    const offenders = walk('web/src')
      .filter((path) => /\.(jsx?|tsx?)$/.test(path))
      .filter((path) => /['"]<Icon[A-Za-z]+/.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('renders the About feature icons as real components', () => {
    const about = readFileSync('web/src/pages/About.jsx', 'utf8');
    expect(about).toContain('<IconFileText');
    expect(about).not.toContain("'<IconFileText");
    expect(about).not.toContain('"<IconFileText');
  });
});
