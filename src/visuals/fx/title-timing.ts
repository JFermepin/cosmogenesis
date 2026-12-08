import type { TitleTone } from './fx-store';

/** Cuánto dura cada título en pantalla. También lo usa `liveEffects` para escalonarlos. */
export const TITLE_MS: Readonly<Record<TitleTone, number>> = {
  hot: 1600,
  era: 2800,
  milestone: 3000,
  bigBang: 3000,
  threshold: 2000,
};
