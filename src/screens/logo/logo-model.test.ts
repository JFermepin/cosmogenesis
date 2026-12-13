import {
  LOGO_MS,
  LOGO_OUT_AT,
  LOGO_REDUCED_MS,
  logoAnimU,
  logoFade,
  logoLook,
  resumeVeil,
  RESUME_VEIL,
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

describe('logoFade y logoAnimU', () => {
  it('logoFade: pleno hasta outAt y 0 al final', () => {
    expect(logoFade(0.5, 0.65)).toBe(1);
    expect(logoFade(0.65, 0.65)).toBe(1);
    expect(logoFade(1, 0.65)).toBeCloseTo(0, 10);
    expect(logoFade(0.825, 0.65)).toBeCloseTo(0.5, 10);
  });

  it('logoAnimU: con el apagado normal no cambia nada; con uno largo conserva el ritmo del encendido', () => {
    expect(logoAnimU(0.4, LOGO_OUT_AT)).toBeCloseTo(0.4, 10);
    expect(logoAnimU(0.65, 0.65)).toBeCloseTo(LOGO_OUT_AT, 10);
    expect(logoAnimU(1, 0.65)).toBe(1);
  });
});

describe('líquido, burbujas y velo', () => {
  it('el líquido sube después de abrirse el texto y llega al tope', () => {
    expect(logoLook(0.45).liquid).toBe(0);
    expect(logoLook(0.7).liquid).toBe(1);
    expect(logoLook(0.9).liquid).toBe(1);
    expect(logoLook(0.5).bubbles).toBe(0);
    expect(logoLook(0.8).bubbles).toBeGreaterThan(0);
  });

  it('el velo arranca negro y deja asomar la escena de la era', () => {
    expect(resumeVeil(0)).toBe(1);
    expect(resumeVeil(0.2)).toBeCloseTo(RESUME_VEIL, 10);
    expect(resumeVeil(1)).toBeCloseTo(RESUME_VEIL, 10);
  });
});
