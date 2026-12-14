import { PALETTES } from '@/visuals/palettes';
import { LOGO_MS, LOGO_OUT_AT, LOGO_REDUCED_MS } from './logo-model';
import {
  INTRO_REVEAL_S,
  introProfile,
  logoDurationMs,
  logoOutAt,
  logoTint,
  revealHoldMs,
  revealSeconds,
} from './intro-model';

describe('introProfile', () => {
  it('sin Big Bang es prólogo; con partida en curso, retoma', () => {
    expect(introProfile(false)).toBe('prologue');
    expect(introProfile(true)).toBe('resume');
  });
});

describe('duraciones', () => {
  it('prólogo: solo el logo; retomar: suma el fundido largo', () => {
    expect(logoDurationMs('prologue', false)).toBe(LOGO_MS);
    expect(logoDurationMs('resume', false)).toBeGreaterThan(LOGO_MS);
    expect(logoDurationMs('resume', true)).toBeGreaterThan(LOGO_REDUCED_MS);
    expect(logoDurationMs('resume', true)).toBeLessThan(logoDurationMs('resume', false));
  });

  it('el apagado del prólogo es el de siempre y el de retomar arranca cuando termina el logo', () => {
    expect(logoOutAt('prologue', false)).toBe(LOGO_OUT_AT);
    expect(logoOutAt('resume', false)).toBeCloseTo(LOGO_MS / logoDurationMs('resume', false), 10);
  });

  it('el revelado dura 12 s (corto con movimiento reducido) y espera a que el logo se apague', () => {
    expect(revealSeconds(false)).toBe(INTRO_REVEAL_S);
    expect(revealSeconds(true)).toBeLessThan(1);
    expect(revealHoldMs(false)).toBeCloseTo(LOGO_MS * LOGO_OUT_AT, 10);
  });
});

describe('logoTint', () => {
  it('es el nivel más oscuro de la paleta de la era', () => {
    expect(logoTint('nucleosynthesis')).toBe(PALETTES.nucleosynthesis[0]);
    expect(logoTint('planet')).toBe(PALETTES.planet[0]);
  });
});
