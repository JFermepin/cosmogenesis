import { PALETTES } from '@/visuals/palettes';
import { LOGO_MS, LOGO_OUT_AT, LOGO_REDUCED_MS } from './logo-model';
import {
  INTRO_HINT_AT,
  INTRO_REVEAL_S,
  hintAt,
  hintDelayMs,
  introProfile,
  introRunning,
  logoDurationMs,
  logoOutAt,
  logoTint,
  revealHoldMs,
  revealSeconds,
  type IntroRun,
} from './intro-model';

const run: IntroRun = { startedAt: 1000, holdMs: 1760, seconds: 5 };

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

  it('el revelado dura 5 s (corto con movimiento reducido) y espera a que el logo se apague', () => {
    expect(revealSeconds(false)).toBe(INTRO_REVEAL_S);
    expect(revealSeconds(true)).toBeLessThan(1);
    expect(revealHoldMs(false)).toBeCloseTo(LOGO_MS * LOGO_OUT_AT, 10);
  });
});

describe('logoTint', () => {
  it('es el segundo nivel de la paleta de la era, no negro plano', () => {
    expect(logoTint('nucleosynthesis')).toBe(PALETTES.nucleosynthesis[1]);
    expect(logoTint('quantum')).not.toBe(PALETTES.quantum[0]);
  });
});

describe('el "Tocá"', () => {
  it('aparece al 90 % del revelado, después de la espera', () => {
    expect(hintAt(run)).toBeCloseTo(1000 + 1760 + 5000 * INTRO_HINT_AT, 6);
    expect(hintDelayMs(run, 1000)).toBeCloseTo(hintAt(run) - 1000, 6);
    expect(hintDelayMs(run, hintAt(run) + 50)).toBe(0);
    expect(hintDelayMs(null, 1000)).toBe(0);
  });

  it('la intro corre hasta el final del revelado', () => {
    expect(introRunning(null, 0)).toBe(false);
    expect(introRunning(run, 1000)).toBe(true);
    expect(introRunning(run, 1000 + 1760 + 4999)).toBe(true);
    expect(introRunning(run, 1000 + 1760 + 5000)).toBe(false);
  });
});
