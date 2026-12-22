import { render, screen } from '@testing-library/react-native';
import { ERA_IDS } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { FactsPanel } from './facts-panel';

beforeAll(() => setLanguage('es'));

describe('FactsPanel', () => {
  it('shows two facts and the trivia for the Big Bang', async () => {
    await render(<FactsPanel page="bigBang" />);
    const { a, b, trivia } = es.myUniverse.facts.bigBang;
    for (const text of [a.value, a.label, b.value, b.label, trivia, es.myUniverse.didYouKnow]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.queryByTestId('my-universe-fact-c')).toBeNull();
  });

  it.each(ERA_IDS)('shows the three facts and the trivia of %s', async (era) => {
    await render(<FactsPanel page={era} />);
    const { a, b, c, trivia } = es.myUniverse.facts[era];
    for (const text of [a.value, a.label, b.value, b.label, c.value, c.label, trivia]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.getByTestId('my-universe-fact-c')).toBeTruthy();
  });
});
