import { createFileStorage, type TextFile } from './file-storage';

function fakeDisk() {
  const disk = new Map<string, string>();
  const open = (name: string): TextFile => ({
    get exists() {
      return disk.has(name);
    },
    textSync: () => disk.get(name)!,
    writeSync: (content: string) => {
      disk.set(name, content);
    },
  });
  return { disk, open };
}

describe('file storage', () => {
  it('returns undefined for a key that was never written', () => {
    expect(createFileStorage(fakeDisk().open).getString('settings')).toBeUndefined();
  });

  it('reads back what was written, also from another instance', () => {
    const { open } = fakeDisk();
    createFileStorage(open).set('settings', '{"sfx":false}');
    createFileStorage(open).set('settings', '{"sfx":true}');
    expect(createFileStorage(open).getString('settings')).toBe('{"sfx":true}');
  });

  it('uses a different file for each key, with a safe file name', () => {
    const { disk, open } = fakeDisk();
    const storage = createFileStorage(open);
    storage.set('save/a', '1');
    storage.set('save:a', '2');
    expect(storage.getString('save/a')).toBe('1');
    expect(storage.getString('save:a')).toBe('2');
    for (const name of disk.keys()) expect(name).toMatch(/^[\w.%-]+$/);
  });
});
