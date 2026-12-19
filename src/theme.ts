import type { TextStyle } from 'react-native';

/** Colores fijos de la interfaz (la paleta por era vive en el canvas, `src/visuals/palettes.ts`). */
export const colors = {
  /** Detrás de todo, mientras el canvas no dibuja. Igual al splash. */
  background: '#0a0824',
  /** Tarjetas: un poco transparentes, dejan ver el cosmos. */
  surface: '#1c0b33e6',
  /** Diálogos, toasts. */
  surfaceSolid: '#1c0b33',
  /** Hoja inferior: la superficie con alfa 0,88, deja ver el cosmos muy leve (sin blur). */
  sheet: '#1c0b33e0',
  /** Chips sin elegir. */
  surfaceAlt: '#2a1248',
  border: '#7a3ea0',
  /** Capa oscura detrás de texto largo sobre el cosmos (Diario). */
  scrim: 'rgba(7, 2, 15, 0.55)',
  /** Sombra dura de tarjetas y textos. */
  shadow: '#07020f',
  text: '#ffffff',
  textMuted: '#b79ad6',
  tabInactive: '#9a7cc0',
  /** Botón disponible. */
  accent: '#ff4f9a',
  accentShadow: '#9c1f5a',
  /** Botón sin saldo. */
  accentDisabled: '#4f2a6e',
  accentDisabledShadow: '#2a0d45',
  /** Números (saldos, costos). */
  number: '#ffd23f',
  /** Cantidades ("x19"). */
  amount: '#3fe0d0',
  /** Efecto a favor / en contra de una constante (siempre junto a una flecha ↑/↓). */
  good: '#53c556',
  bad: '#eb6263',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 6, md: 7, lg: 12 } as const;

/** Nombre registrado con useFonts en src/app/_layout.tsx. Jersey 10 no tiene negrita: nunca fontWeight. */
export const fonts = { pixel: 'Jersey10_400Regular' } as const;

/** Sombra dura de 2 dp. Radio 0,1 y no 0: con 0 Android no dibuja la sombra. */
export const hardShadow: TextStyle = {
  textShadowColor: colors.shadow,
  textShadowOffset: { width: 2, height: 2 },
  textShadowRadius: 0.1,
};

/**
 * Contorno oscuro de 1 dp para texto sobre fondos claros (la Cuántica). Técnica: Android solo admite
 * una sombra por Text, y `hardShadow` ya usa la suya (2 dp, abajo a la derecha). Entonces el texto se
 * dibuja en DOS capas con el mismo estilo y layout, apiladas (ver `OutlinedText` en `era-title.tsx`):
 * la de atrás lleva `hardShadow` y la de adelante lleva `outline`, una sombra sin desplazamiento y de
 * radio 1 que rodea cada glifo con un halo oscuro de 1 dp. Nunca se combinan en un mismo Text: el
 * segundo `textShadow*` pisaría al primero.
 */
export const outline: TextStyle = {
  textShadowColor: colors.shadow,
  textShadowOffset: { width: 0, height: 0 },
  textShadowRadius: 1,
};

/** Estilos de texto. Jersey 10 es angosta: los tamaños son mayores que con Roboto. */
export const type = {
  title: { fontFamily: fonts.pixel, fontSize: 28, color: colors.text, ...hardShadow },
  heading: { fontFamily: fonts.pixel, fontSize: 22, color: colors.text, ...hardShadow },
  /** Título de la era en el HUD: heading + 4 dp (el techo del spec). */
  eraTitle: { fontFamily: fonts.pixel, fontSize: 26, color: colors.text, ...hardShadow },
  body: { fontFamily: fonts.pixel, fontSize: 19, color: colors.text },
  muted: { fontFamily: fonts.pixel, fontSize: 16, color: colors.textMuted },
  number: { fontFamily: fonts.pixel, fontSize: 24, color: colors.number, ...hardShadow },
  amount: { fontFamily: fonts.pixel, fontSize: 19, color: colors.amount, ...hardShadow },
  button: { fontFamily: fonts.pixel, fontSize: 21, color: colors.text },
} as const satisfies Record<string, TextStyle>;
