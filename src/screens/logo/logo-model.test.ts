import {
  LOGO_MS,
  LOGO_REDUCED_MS,
  logoLook,
  markLogoShown,
  resetLogoGate,
  shouldShowLogo,
} from './logo-model';

describe('puerta del logo', () => {
  beforeEach(() => resetLogoGate());

  it('se muestra una vez por proceso', () => {
    expect(shouldShowLogo()).toBe(true);
    markLogoShown();
    expect(shouldShowLogo()).toBe(false);
  });

  it('resetLogoGate la reabre', () => {
    markLogoShown();
    resetLogoGate();
    expect(shouldShowLogo()).toBe(true);
  });
});

describe('duraciones', () => {
  it('el movimiento reducido dura menos', () => {
    expect(LOGO_REDUCED_MS).toBeLessThan(LOGO_MS);
  });
});

describe('logoLook', () => {
  it('en u=0 todo está apagado y el conjunto visible', () => {
    const look = logoLook(0);
    expect(look.lineWidth).toBe(0);
    expect(look.text).toBe(0);
    expect(look.out).toBe(1);
  });

  it('en u=0.2 la línea llegó a todo el ancho', () => {
    expect(logoLook(0.2).lineWidth).toBe(1);
  });

  it('en u=0.6 el texto está abierto y casi fijo', () => {
    const look = logoLook(0.6);
    expect(look.lineHeight).toBe(1);
    expect(look.text).toBeGreaterThanOrEqual(0.75);
    expect(look.text).toBeLessThanOrEqual(1);
  });

  it('en u=1 el conjunto se apagó', () => {
    expect(logoLook(1).out).toBeCloseTo(0, 10);
  });

  it('acota u fuera de rango', () => {
    expect(logoLook(-1)).toEqual(logoLook(0));
    expect(logoLook(2)).toEqual(logoLook(1));
  });

  it('lineWidth no decrece y out no crece en el barrido', () => {
    for (let i = 1; i <= 20; i++) {
      const prev = logoLook((i - 1) / 20);
      const next = logoLook(i / 20);
      expect(next.lineWidth).toBeGreaterThanOrEqual(prev.lineWidth);
      expect(next.out).toBeLessThanOrEqual(prev.out);
    }
  });
});
