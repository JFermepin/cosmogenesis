import type { AudioPlayer, HapticsPlayer } from '@/audio/audio-player';
import {
  DEFAULT_SOUND_SETTINGS,
  frequentSounds,
  hapticFor,
  musicFor,
  soundFor,
  tapAllowed,
  type MusicId,
  type SoundEvent,
  type SoundSettings,
  type Threshold,
} from '@/audio/sound-policy';
import type { EraId, MilestoneId } from '@/engine/content/ids';

export interface FeedbackDeps {
  player: AudioPlayer;
  haptics: HapticsPlayer;
  now?: () => number;
  /** Se llama una sola vez, con el primer fallo: el sonido nunca rompe el juego. */
  onError?: (error: unknown) => void;
}

export interface Feedback {
  setSettings(settings: SoundSettings): void;
  /** La era más nueva desbloqueada: define el timbre de los efectos y el loop de música. */
  setEra(era: EraId): void;

  tap(heat: number): void;
  buy(): void;
  /** Impacto del proyectil de una compra. */
  land(): void;
  buyFailed(): void;
  redHot(): void;
  /** Cambia a la era nueva y toca su fanfarria. */
  newEra(era: EraId): void;
  milestone(id: MilestoneId): void;
  /** Una mecánica de era (fusionar, liberar la presión): suena como un hito. */
  mechanic(): void;
  threshold(threshold: Threshold): void;
  bigCrunch(): void;
  /** Corta el barrido del crunch al saltearlo, sin tocar otros efectos. */
  stopCrunch(): void;
  /** Un toque del prólogo (suave). */
  prologueTap(): void;
  /** El golpe del Big Bang: grave, un barrido que sube y una chispa (fuerte). */
  bigBang(): void;
  /** Un latido de vibración de la tensión de la detonación, sin sonido: 1 suave, 3 fuerte. */
  rumble(level: 1 | 2 | 3): void;
  /** Un choque de la fusión (transición `cooling`): 1 = primero (media), 2 = segundo (fuerte). */
  fusionHit(level: 1 | 2): void;
  /** Una estrella se enciende (transición `darkAges`). */
  ignite(): void;

  /** La música suena solo entre `startMusic` y `stopMusic`, y con el ajuste encendido. */
  startMusic(): void;
  stopMusic(): void;
  /** App en segundo plano: pausa la música y descarta efectos y vibración. */
  pause(): void;
  resume(): void;
}

export function createFeedback({
  player,
  haptics,
  now = Date.now,
  onError,
}: FeedbackDeps): Feedback {
  let settings: SoundSettings = DEFAULT_SOUND_SETTINGS;
  let era: EraId = 'quantum';
  let lastTapAt: number | null = null;
  let musicStarted = false;
  let paused = false;
  /** El loop cargado en el reproductor, sonando o en pausa. */
  let loaded: MusicId | null = null;
  let failed = false;

  function safely(action: () => void): void {
    try {
      action();
    } catch (error) {
      if (!failed) onError?.(error);
      failed = true;
    }
  }

  function emit(event: SoundEvent): void {
    if (paused) return;
    const sound = soundFor(event, era, settings);
    if (sound) safely(() => player.playEffect(sound));
    const haptic = hapticFor(event, settings);
    if (haptic) safely(() => haptics.play(haptic));
  }

  function preload(): void {
    if (settings.sfx) safely(() => player.preload(frequentSounds(era)));
  }

  /** Lleva el reproductor al loop que corresponde ahora. En pausa solo puede detenerlo. */
  function syncMusic(): void {
    const wanted = musicStarted ? musicFor(era, settings) : null;
    if (wanted === null) {
      if (loaded !== null) safely(() => player.stopMusic());
      loaded = null;
    } else if (!paused && wanted !== loaded) {
      loaded = wanted;
      safely(() => player.playMusic(wanted));
    }
  }

  function setEra(next: EraId): void {
    era = next;
    preload();
    syncMusic();
  }

  return {
    setSettings(next) {
      settings = { ...next };
      preload();
      syncMusic();
    },
    setEra,

    tap(heat) {
      const time = now();
      if (paused || !tapAllowed(lastTapAt, time)) return;
      lastTapAt = time;
      emit({ type: 'tap', heat });
    },
    buy: () => emit({ type: 'buy' }),
    land: () => emit({ type: 'land' }),
    buyFailed: () => emit({ type: 'nope' }),
    redHot: () => emit({ type: 'hot' }),
    newEra(next) {
      setEra(next);
      emit({ type: 'newEra' });
    },
    // `stardust` es el hito de la supernova.
    milestone: (id) => emit({ type: 'milestone', supernova: id === 'stardust' }),
    mechanic: () => emit({ type: 'milestone', supernova: false }),
    threshold: (threshold) => emit({ type: 'threshold', threshold }),
    bigCrunch: () => emit({ type: 'crunch' }),
    stopCrunch: () => safely(() => player.stopEffect('crunch')),
    prologueTap: () => emit({ type: 'prologueTap' }),
    bigBang: () => emit({ type: 'bigBang' }),
    rumble: (level) => emit({ type: 'rumble', level }),
    fusionHit: (level) => emit({ type: 'fusionHit', level }),
    ignite: () => emit({ type: 'ignite' }),

    startMusic() {
      musicStarted = true;
      syncMusic();
    },
    stopMusic() {
      musicStarted = false;
      syncMusic();
    },
    pause() {
      if (paused) return;
      paused = true;
      safely(() => player.stopEffects());
      if (loaded !== null) safely(() => player.pauseMusic());
    },
    resume() {
      if (!paused) return;
      paused = false;
      const before = loaded;
      syncMusic();
      if (before !== null && loaded === before) safely(() => player.resumeMusic());
    },
  };
}
