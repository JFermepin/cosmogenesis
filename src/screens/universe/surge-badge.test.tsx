import { AccessibilityInfo } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import type { GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { SurgeBadge } from './surge-badge';

let mockPathname = '/';
jest.mock('expo-router', () => ({ usePathname: () => mockPathname }));

beforeAll(() => setLanguage('es'));

/** Tiempo de juego `time` con un brote que termina en `endsAt`. */
function at(time: number, endsAt: number): GameState {
  const base = makeState({ era: 'stellar', upgrades: ['starburst'] });
  const surgeEndsAt = { ...base.stats.surgeEndsAt, stellar: endsAt };
  return { ...base, stats: { ...base.stats, playTimeSeconds: time, surgeEndsAt } };
}
const badge = () => screen.queryByText(new RegExp(`^${es.upgrade.starburst.name}`));

describe('SurgeBadge', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    mockPathname = '/';
    announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
  });
  afterEach(() => announce.mockRestore());

  it('is there only while the surge runs and counts down', async () => {
    resetGameStore(at(100, 0));
    await render(<SurgeBadge top={0} left={0} width={300} />);
    expect(badge()).toBeNull();
    await act(async () => resetGameStore(at(100, 120)));
    expect(badge()).toHaveTextContent(/ 20 s$/);
    await act(async () => resetGameStore(at(106.5, 120)));
    expect(badge()).toHaveTextContent(/ 14 s$/);
    await act(async () => resetGameStore(at(120, 120)));
    expect(badge()).toBeNull();
  });

  it('is announced once when it starts: not every second nor when it is extended', async () => {
    resetGameStore(at(100, 0));
    await render(<SurgeBadge top={0} left={0} width={300} />);
    for (const [time, endsAt] of [
      [100, 120],
      [101, 120],
      [105, 125],
      [106, 125],
    ]) {
      await act(async () => resetGameStore(at(time, endsAt)));
    }
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce.mock.calls[0][0]).toContain(es.upgrade.starburst.name);
    // Termina y empieza otro: se anuncia de nuevo.
    await act(async () => resetGameStore(at(130, 125)));
    await act(async () => resetGameStore(at(131, 151)));
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('says nothing from another screen nor for one that was already running', async () => {
    resetGameStore(at(100, 120));
    const first = await render(<SurgeBadge top={0} left={0} width={300} />);
    await act(async () => resetGameStore(at(101, 120)));
    await first.unmount();
    mockPathname = '/settings';
    resetGameStore(at(100, 0));
    await render(<SurgeBadge top={0} left={0} width={300} />);
    await act(async () => resetGameStore(at(100, 120)));
    expect(announce).not.toHaveBeenCalled();
  });
});
