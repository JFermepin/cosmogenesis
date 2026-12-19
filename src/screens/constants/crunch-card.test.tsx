import { render, screen } from '@testing-library/react-native';
import { D } from '@/engine';
import { eraResources, makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { CrunchCard } from './crunch-card';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('CrunchCard', () => {
  const base = {
    era: 'stellar',
    resources: eraResources('stellar'),
    starsProduced: D(1e6),
  } as const;

  it('shows the locked text with stars but no dwarf galaxy yet', async () => {
    resetGameStore(makeState(base));
    await render(<CrunchCard />);
    expect(screen.getByText(es.crunch.locked)).toBeTruthy();
  });

  it('hides the locked text once there is a dwarf galaxy', async () => {
    resetGameStore(makeState({ ...base, generators: { dwarfGalaxy: 1 } }));
    await render(<CrunchCard />);
    expect(screen.queryByText(es.crunch.locked)).toBeNull();
  });
});
