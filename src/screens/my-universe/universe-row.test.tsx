import { render, screen } from '@testing-library/react-native';
import { D, type UniverseRecord } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { UniverseRow } from './universe-row';

beforeAll(() => setLanguage('es'));

const closed: UniverseRecord = {
  number: 3,
  archetype: 'fiery',
  era: 'solar',
  seconds: 3120,
  singularities: D(21),
};
const reached = (era: keyof typeof es.era) =>
  es.myUniverse.reached.replace('{{era}}', es.era[era].name);

describe('UniverseRow', () => {
  it('shows number, archetype, duration, era and Singularities of a closed universe', async () => {
    await render(<UniverseRow item={closed} />);
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText(es.archetype.fiery.name)).toBeTruthy();
    expect(screen.getByText('52 min')).toBeTruthy();
    expect(screen.getByText(reached('solar'))).toBeTruthy();
    expect(screen.getByText('21 ✦')).toBeTruthy();
  });

  it('is one accessible element that says it all, without the symbol', async () => {
    await render(<UniverseRow item={{ ...closed, archetype: null }} />);
    const label = [
      es.myUniverse.universeNumber.replace('{{number}}', '3'),
      es.myUniverse.noArchetype,
      '52 min',
      reached('solar'),
      es.myUniverse.singularitiesA11y.replace('{{amount}}', '21'),
    ].join(', ');
    expect(screen.getByLabelText(label).props.accessible).toBe(true);
  });

  it('marks the ongoing universe and gives it no Singularities', async () => {
    await render(
      <UniverseRow current={{ number: 4, archetype: null, era: 'quantum', seconds: 60 }} />,
    );
    expect(screen.getByText(es.myUniverse.ongoing)).toBeTruthy();
    expect(screen.getByText(es.myUniverse.noArchetype)).toBeTruthy();
    expect(screen.queryByText(/✦/)).toBeNull();
  });
});
