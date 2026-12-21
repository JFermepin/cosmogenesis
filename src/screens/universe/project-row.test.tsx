import { render, screen } from '@testing-library/react-native';
import { FINAL_PROJECT, PROJECTS } from '@/engine';
import { eraResources, gateUpgrades, makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { ProjectRow } from './project-row';

jest.mock('@/visuals/fx/purchase-fx', () => ({ purchaseFx: { buyProject: jest.fn() } }));
jest.mock('@/visuals/fx/buy-origin', () => ({ measureBuyOrigin: jest.fn() }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

// El ícono se oculta a lectores de pantalla (el texto ya lo dice).
const HIDDEN = { includeHiddenElements: true };

const era = PROJECTS[FINAL_PROJECT].era;
const cost = PROJECTS[FINAL_PROJECT].cost;

describe('ProjectRow (first cell)', () => {
  it('shows a padlock and what is missing, without a button, while a mandatory upgrade is not owned', async () => {
    const upgrades = gateUpgrades(era).filter((id) => id !== 'primordialSoup');
    resetGameStore(
      makeState({
        era,
        resources: { ...eraResources(era), [cost.resource]: cost.amount },
        upgrades,
      }),
    );
    await render(<ProjectRow id={FINAL_PROJECT} index={0} />);
    const list = es.upgrade.primordialSoup.name;
    expect(screen.getByText(es.projects.missing.replace('{{list}}', list))).toBeTruthy();
    expect(screen.getByTestId('project-lock-icon', HIDDEN)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the buy button, and no padlock, once every mandatory upgrade is owned', async () => {
    resetGameStore(
      makeState({
        era,
        resources: { [cost.resource]: cost.amount },
        upgrades: gateUpgrades(era),
      }),
    );
    await render(<ProjectRow id={FINAL_PROJECT} index={0} />);
    expect(screen.getByRole('button')).toBeTruthy();
    expect(screen.queryByTestId('project-lock-icon', HIDDEN)).toBeNull();
    expect(screen.queryByText(/^Te faltan/)).toBeNull();
  });
});
