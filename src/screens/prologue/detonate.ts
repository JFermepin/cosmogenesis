import { feedback } from '@/audio';
import { lower } from '@/components/sheet/sheet-model';
import i18n from '@/i18n';
import { useGameStore } from '@/store/game-store';
import { markInteraction, useUiStore } from '@/store/ui-store';
import { useFxStore } from '@/visuals/fx/fx-store';
import { getDirector } from '@/visuals/sequence/instance';
import { detonationCues } from './prologue-model';

/**
 * La detonación: la secuencia del director con sus hitos de JS (vibración, golpe, encendido, título).
 * Con `preview` (solo desarrollo, Ajustes > Ver animaciones) el universo ya existe: se reproduce todo
 * igual pero sin encender el Big Bang en el estado.
 */
export function detonate(reduceMotion: boolean, preview = false): void {
  const actions = {
    flash: () => useFxStore.getState().flashScreen('bigBang'),
    bang: () => feedback.bigBang(),
    ignite: () => {
      if (!preview) useGameStore.getState().igniteBigBang();
    },
    rumble: (level: 1 | 2 | 3) => feedback.rumble(level),
    title: () =>
      useFxStore.getState().add({
        kind: 'title',
        text: i18n.t('fx.bigBang'),
        subtitle: i18n.t('era.quantum.time'),
        tone: 'bigBang',
        size: 38,
      }),
  };
  const director = getDirector();
  if (director === null) {
    // Sin director no hay animación, pero el universo tiene que empezar igual.
    actions.ignite();
    return;
  }
  director.start('detonation', detonationCues(actions, reduceMotion), () => {
    const { sheet, setSheet } = useUiStore.getState();
    setSheet(lower(sheet));
    markInteraction();
  });
}
