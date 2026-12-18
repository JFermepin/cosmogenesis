import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

/**
 * Las capas y las secuencias corren en el hilo de UI, dentro del renderer: si una función exportada
 * no es worklet, en el teléfono la llamada falla y el cosmos deja de dibujarse. Jest no lo nota.
 */
const DIRS = ['layers', 'sequences'].map((d) => join(__dirname, d));

const sources = DIRS.flatMap((dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => ({ file: f, text: readFileSync(join(dir, f), 'utf8') })),
);

describe('the functions the renderer calls on the UI thread', () => {
  it('finds the layer and sequence files', () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  it('marks every exported function of the layers and the sequences as a worklet', () => {
    const missing: string[] = [];
    for (const { file, text } of sources) {
      const exported = /^export function (\w+)[^{]*?\)(?:\s*:[^{]+)?\s*\{\s*\n\s*([^\n]*)/gm;
      for (const m of text.matchAll(exported)) {
        if (!m[2].startsWith("'worklet'")) missing.push(`${file}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
