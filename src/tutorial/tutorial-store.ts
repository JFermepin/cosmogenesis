import { create } from 'zustand';

interface TutorialStore {
  /** Paso en curso (0..TUTORIAL_DONE). Se guarda en los ajustes del dispositivo. */
  step: number;
  /** Date.now() del inicio del paso actual. */
  startedAt: number;
  /** Mostrando el "¡Listo!" final. */
  celebrating: boolean;
  setStep: (step: number, now: number) => void;
  setCelebrating: (celebrating: boolean) => void;
}

export const useTutorialStore = create<TutorialStore>()((set, get) => ({
  step: 0,
  startedAt: Date.now(),
  celebrating: false,
  setStep: (step, now) => set({ step, startedAt: now }),
  setCelebrating: (celebrating) => {
    if (get().celebrating !== celebrating) set({ celebrating });
  },
}));

/** Vuelve al estado inicial (tests y reinicio de desarrollo). */
export function resetTutorialStore(step = 0): void {
  useTutorialStore.setState({ step, startedAt: Date.now(), celebrating: false });
}
