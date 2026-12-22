import type { TFunction } from 'i18next';
import type { Feedback } from '@/audio/feedback';
import { useGameStore } from '@/store/game-store';
import { enqueueNotices, modalShowing } from '@/store/notices';
import { celebrateThreshold } from './fx/celebrate-threshold';
import { useFxStore, type TitleTone } from './fx/fx-store';
import type { LiveDeps } from './live-dispatch';
import type { TitleCue } from './live-effects';
import { getDirector } from './sequence/instance';
import type { VisualEvent } from './visual-events';

/** El texto y el tono de cada título. */
function titleText(t: TFunction, cue: TitleCue): { text: string; tone: TitleTone } {
  switch (cue.key) {
    case 'fx.newEra':
      return { text: t('fx.newEra', { value: t(`era.${cue.era}.name`) }), tone: 'era' };
    case 'fx.milestone':
      return {
        text: t('fx.milestone', { value: t(`journal.${cue.id}.title`) }),
        tone: 'milestone',
      };
    case 'fx.bigBang':
      return { text: t('fx.bigBang'), tone: 'bigBang' };
    case 'fx.today':
    case 'fx.youAreHere':
      return { text: t(cue.key), tone: 'era' };
  }
}

export interface AppLiveEnv {
  getPathname: () => string;
  getT: () => TFunction;
  reduceMotion: () => boolean;
  /** Si la app está en primer plano. */
  isAppActive: () => boolean;
  emitVisual: (event: VisualEvent) => void;
  feedback: Pick<
    Feedback,
    | 'newEra'
    | 'milestone'
    | 'bigCrunch'
    | 'fusionHit'
    | 'ignite'
    | 'rumble'
    | 'stopCrunch'
    | 'threshold'
  >;
  schedule: (run: () => void, ms: number) => void;
  skipSequence?: () => void;
}

/** Las dependencias reales del live handler: la app, el store de la partida y los efectos. */
export function createAppLiveDeps(env: AppLiveEnv): LiveDeps {
  return {
    // Con un modal a la vista (offline, guardado, hito) no se anima: los avisos salen como siempre.
    isLive: () =>
      env.getPathname() === '/' &&
      env.isAppActive() &&
      !modalShowing(useGameStore.getState().notices),
    isActive: env.isAppActive,
    reduceMotion: env.reduceMotion,
    emit: (event) => {
      // El universo nuevo no hereda los títulos que esperaban turno.
      if (event.type === 'crunch') useFxStore.getState().clearWaitingTitles();
      env.emitVisual(event);
    },
    title: (cue) => {
      const t = env.getT();
      const { text, tone } = titleText(t, cue);
      const subtitle = cue.subtitleEra ? t(`era.${cue.subtitleEra}.time`) : undefined;
      const finale = cue.key === 'fx.today' || cue.key === 'fx.youAreHere';
      useFxStore.getState().add({ kind: 'title', text, subtitle, tone, size: 38, finale });
    },
    flash: (kind) => useFxStore.getState().flashScreen(kind),
    dropFinaleTitles: () => useFxStore.getState().dropFinaleTitles(),
    sound: (cue) => {
      if (cue.kind === 'newEra') env.feedback.newEra(cue.era);
      else if (cue.kind === 'milestone') env.feedback.milestone(cue.id);
      else if (cue.kind === 'fusionHit') env.feedback.fusionHit(cue.level);
      else if (cue.kind === 'ignite') env.feedback.ignite();
      else if (cue.kind === 'rumble') env.feedback.rumble(cue.level);
      else if (cue.kind === 'stopCrunch') env.feedback.stopCrunch();
      else env.feedback.bigCrunch();
    },
    celebrate: (generator, threshold) => {
      env.feedback.threshold(threshold);
      celebrateThreshold(generator, threshold);
    },
    schedule: env.schedule,
    skipSequence: env.skipSequence,
    director: getDirector,
    timeLabels: {
      show: (labels) => {
        const t = env.getT();
        useFxStore
          .getState()
          .showTimeLabels(
            labels.map((label) =>
              label === 'recombination'
                ? t('transition.recombinationTime')
                : t(`era.${label}.time`),
            ),
          );
      },
      roll: () => useFxStore.getState().rollTimeLabel(),
      clock: (on) => useFxStore.getState().setCosmicClock(on),
    },
    fallback: (notice) =>
      useGameStore.setState((s) => ({ notices: enqueueNotices(s.notices, [notice]) })),
  };
}
