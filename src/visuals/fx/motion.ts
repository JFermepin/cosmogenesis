/** Resortes con sobrepaso marcado ("más ímpetu"). Para withSpring de Reanimated. */
export const SPRINGS = {
  /** Contadores, tarjeta aplastada, cantidad que salta. */
  bouncy: { damping: 7, stiffness: 260, mass: 0.8 },
  /** Títulos. */
  pop: { damping: 5, stiffness: 300, mass: 0.8 },
} as const;
