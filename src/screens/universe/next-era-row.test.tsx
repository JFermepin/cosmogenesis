import { fireEvent, render, screen } from '@testing-library/react-native';
import { D, ERAS } from '@/engine';
import { eraResources, gateUpgrades, makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { formatNumber } from '@/utils/format-number';
import { NextEraRow } from './next-era-row';

jest.mock('@/audio', () => ({
  feedback: { buy: jest.fn(), buyFailed: jest.fn() },
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetUiStore();
});

const nucleosynthesisCost = ERAS.nucleosynthesis.cost!;
const costText = formatNumber(D(nucleosynthesisCost.amount), ',', 'ceil');
const resourceName = es.resource[nucleosynthesisCost.resource];

describe('NextEraRow', () => {
  it('shows the next era with its time and real cost', async () => {
    resetGameStore(makeState({ era: 'quantum' }));
    await render(<NextEraRow index={0} />);
    expect(screen.getByText(es.era.nucleosynthesis.name)).toBeTruthy();
    expect(screen.getByText(es.era.nucleosynthesis.time)).toBeTruthy();
    expect(
      screen.getByText(
        es.nextEra.buy.replace('{{cost}}', costText).replace('{{resource}}', resourceName),
      ),
    ).toBeTruthy();
  });

  it('shows a padlock and what it needs, without a button, while the era is locked', async () => {
    resetGameStore(makeState({ era: 'galactic', resources: eraResources('solar') }));
    await render(<NextEraRow index={0} />);
    const locked = es.nextEra.locked.replace('{{upgrade}}', es.permanent.protoplanetaryDisk.name);
    const name = es.nextEra.lockedA11y.replace('{{name}}', es.era.solar.name);
    expect(screen.getByText(locked)).toBeTruthy();
    expect(screen.getByLabelText(new RegExp(`^${name} ${locked}`))).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows what is missing, and no button, when a mandatory upgrade was not bought', async () => {
    const upgrades = gateUpgrades('stellar').filter((id) => id !== 'starburst');
    resetGameStore(makeState({ era: 'stellar', resources: eraResources('galactic'), upgrades }));
    await render(<NextEraRow index={0} />);
    const list = es.upgrade.starburst.name;
    expect(screen.getByText(es.nextEra.missing.replace('{{list}}', list))).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the open button once every mandatory upgrade is owned', async () => {
    resetGameStore(
      makeState({
        era: 'stellar',
        resources: eraResources('galactic'),
        upgrades: gateUpgrades('stellar'),
      }),
    );
    await render(<NextEraRow index={0} />);
    expect(screen.queryByText(/^Te faltan/)).toBeNull();
    expect(screen.getByRole('button')).toBeTruthy();
  });

  it('locked next era row also shows its cost', async () => {
    resetGameStore(makeState({ era: 'galactic', resources: eraResources('solar') }));
    await render(<NextEraRow index={0} />);
    const solarCost = ERAS.solar.cost!;
    const cost = es.nextEra.buy
      .replace('{{cost}}', formatNumber(D(solarCost.amount), ',', 'ceil'))
      .replace('{{resource}}', es.resource[solarCost.resource]);
    const locked = es.nextEra.locked.replace('{{upgrade}}', es.permanent.protoplanetaryDisk.name);
    const name = es.nextEra.lockedA11y.replace('{{name}}', es.era.solar.name);
    expect(screen.getByText(cost)).toBeTruthy();
    expect(screen.getByLabelText(`${name} ${locked} ${cost}`)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens the solar era once the disk is owned', async () => {
    resetGameStore(
      makeState({
        era: 'galactic',
        resources: eraResources('solar'),
        upgrades: gateUpgrades('galactic'),
        prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
      }),
    );
    await render(<NextEraRow index={0} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.unlocked.eras).toContain('solar');
  });

  it('is hidden when there is no era left to open', async () => {
    resetGameStore(makeState({ era: 'livingEarth' }));
    await render(<NextEraRow index={0} />);
    expect(screen.queryByText(es.nextEra.kicker)).toBeNull();
  });

  it('is hidden while looking at an older era', async () => {
    resetGameStore(makeState({ era: 'nucleosynthesis' }));
    useUiStore.getState().selectEra('quantum');
    await render(<NextEraRow index={0} />);
    expect(screen.queryByText(es.nextEra.kicker)).toBeNull();
  });

  it('does not buy when it is unaffordable', async () => {
    resetGameStore(makeState({ era: 'quantum', upgrades: gateUpgrades('quantum') }));
    await render(<NextEraRow index={0} />);
    expect(screen.getByRole('button').props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.unlocked.eras).not.toContain('nucleosynthesis');
  });

  it('buys the era when affordable', async () => {
    resetGameStore(
      makeState({
        era: 'quantum',
        upgrades: gateUpgrades('quantum'),
        resources: { [nucleosynthesisCost.resource]: D(nucleosynthesisCost.amount) },
      }),
    );
    await render(<NextEraRow index={0} />);
    expect(screen.getByRole('button').props.accessibilityState).toEqual({ disabled: false });
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.unlocked.eras).toContain('nucleosynthesis');
  });
});
