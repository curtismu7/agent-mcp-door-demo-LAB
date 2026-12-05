// Every carried checksum must cover its actual file, including the standalone and package CSS pins.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const src = path.join(process.cwd(), 'src');
const checks = [
  ['floating-dialog/floating-dialog.sha256'],
  ['help-dialog/help-dialog.sha256'],
  ['mode-modal/mode-modal.sha256'],
  ['privilege-check/privilege-check.css.sha256', 'privilege-check.css'],
  ['top-menu/top-menu.css.sha256', 'top-menu.css'],
  ['top-menu/top-menu.sha256'],
  ['components/JsonPane.css.sha256', 'JsonPane.css'],
  ['components/JsonPane.sha256', 'JsonPane.jsx'],
  ['components/VerifyMark.css.sha256', 'VerifyMark.css'],
  ['components/VerifyMark.sha256', 'VerifyMark.jsx'],
];

describe('carried byte pins', () => {
  it('validates every source checksum manifest and every entry against the file it names', () => {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(file) : [path.relative(src, file)];
    });
    expect(checks.map(([pin]) => pin).sort()).toEqual(walk(src).filter((file) => file.endsWith('.sha256')).sort());
    for (const [pin, singleFile] of checks) {
      const dir = path.dirname(path.join(src, pin));
      const entries = fs.readFileSync(path.join(src, pin), 'utf8').split('\n').filter((line) => line && !line.startsWith('#')).map((line) => line.trim().split(/\s+/));
      expect(entries.length, pin).toBeGreaterThan(0);
      for (const [expected, listed = singleFile] of entries) {
        expect(listed, pin).toBeTruthy();
        // JsonPane's one-file pin records its upstream `shared/json/JsonPane.jsx`;
        // resolve that documented origin to the carried sibling, never a file outside the package.
        const relative = singleFile && listed.endsWith(`/${singleFile}`) ? singleFile : listed;
        const file = path.resolve(dir, relative);
        expect(file.startsWith(`${dir}${path.sep}`), `${pin}: must not escape its package`).toBe(true);
        const actual = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        expect(actual, `${pin}: ${listed}`).toBe(expected);
      }
    }
  });

  it('validates the standalone stylesheet root pin', () => {
    const css = fs.readFileSync(path.join(src, 'standalone-ui.css'));
    const actual = createHash('sha256').update(css).digest('hex');
    expect(fs.readFileSync(path.join(process.cwd(), '..', 'scripts', 'standalone-ui.sha256'), 'utf8').trim()).toBe(actual);
  });
});
