import {
  COSMOS_SKSL,
  DISK_UNIFORM_AT,
  DISK_UNIFORM_FLOATS,
  FX_UNIFORM_AT,
  UNIFORM_COUNT,
  UNIFORM_ORDER,
} from './scene-shader';

const FLOATS: Record<string, number> = { float: 1, float2: 2, float3: 3, float4: 4 };

/** Los `uniform` del SkSL, en el orden en que se declaran, con su tamaño en floats. */
function declared(): { name: string; floats: number }[] {
  const list: { name: string; floats: number }[] = [];
  for (const m of COSMOS_SKSL.matchAll(/^uniform (float[234]?) (\w+)(?:\[(\d+)\])?;/gm)) {
    list.push({ name: m[2], floats: FLOATS[m[1]] * (m[3] ? Number(m[3]) : 1) });
  }
  return list;
}

describe('cosmos shader uniforms', () => {
  it('are declared in the order the renderer fills them', () => {
    expect(declared().map((u) => u.name)).toEqual([...UNIFORM_ORDER]);
  });

  it('add up to UNIFORM_COUNT and the transition blocks come last', () => {
    const list = declared();
    expect(list.reduce((n, u) => n + u.floats, 0)).toBe(UNIFORM_COUNT);
    const at = list.findIndex((u) => u.name === 'fxA');
    expect(list.slice(0, at).reduce((n, u) => n + u.floats, 0)).toBe(FX_UNIFORM_AT);
    // fxA, fxB, webEdges (12 x 4), webLit (9 x 3), webA, diskA.
    expect(list.slice(at).map((u) => u.floats)).toEqual([4, 4, 48, 27, 2, 4]);
    // diskA es lo último: los 4 floats del final del arreglo.
    const disk = list.findIndex((u) => u.name === 'diskA');
    expect(disk).toBe(list.length - 1);
    expect(list.slice(0, disk).reduce((n, u) => n + u.floats, 0)).toBe(DISK_UNIFORM_AT);
    expect(list[disk].floats).toBe(DISK_UNIFORM_FLOATS);
  });
});
