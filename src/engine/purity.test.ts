/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

const ENGINE_DIR = __dirname;
const ALLOWED_PACKAGES = ['break_eternity.js'];

function listSourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    const isSource = /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name);
    return isSource ? [full] : [];
  });
}

describe('engine purity', () => {
  const files = listSourceFiles(ENGINE_DIR);

  it('finds engine source files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((f) => [path.relative(ENGINE_DIR, f), f]))(
    '%s only imports relative modules or allowed packages',
    (_name, file) => {
      const source = fs.readFileSync(file, 'utf8');
      const specifiers = [
        ...source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g),
        ...source.matchAll(/(?:import|require)\s*\(\s*['"]([^'"]+)['"]/g),
      ].map((m) => m[1]);
      for (const spec of specifiers) {
        const ok =
          ALLOWED_PACKAGES.includes(spec) ||
          (spec.startsWith('.') &&
            !path.relative(ENGINE_DIR, path.resolve(path.dirname(file), spec)).startsWith('..'));
        expect({ file: path.relative(ENGINE_DIR, file), spec, ok }).toEqual({
          file: path.relative(ENGINE_DIR, file),
          spec,
          ok: true,
        });
      }
    },
  );
});
