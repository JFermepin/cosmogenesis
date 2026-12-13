import { createAudioPlayer, setAudioModeAsync, type AudioPlayer as NativePlayer } from 'expo-audio';
import { Platform } from 'react-native';

import type { AudioPlayer } from '@/audio/audio-player';
import { SOUND_ASSETS } from '@/audio/sound-assets';
import { EFFECT_VOLUME, MUSIC_VOLUME, type SfxId, type SoundId } from '@/audio/sound-policy';

/**
 * Único archivo que importa expo-audio.
 *
 * Cada reproductor es un ExoPlayer en Android: crearlo es caro y no se libera solo cuando
 * se hace con `createAudioPlayer`. Por eso hay uno por efecto, reutilizado y con tope.
 */
export const MAX_EFFECT_PLAYERS = 16;

/** Los estados de reproducción no se escuchan: que no crucen el puente a cada rato. */
const PLAYER_OPTIONS = { updateInterval: 60_000 };

export interface ExpoAudioPlayer extends AudioPlayer {
  /** Libera todos los reproductores nativos; la instancia queda inservible. */
  release(): void;
}

export function createExpoAudioPlayer(onError: (error: unknown) => void): ExpoAudioPlayer {
  /** En orden de uso: el primero es el candidato a liberar. */
  const effects = new Map<SfxId, NativePlayer>();
  let music: NativePlayer | null = null;
  let musicPaused = false;
  let ready = false;
  let released = false;
  let failed = false;

  function fail(error: unknown): void {
    if (!failed) onError(error);
    failed = true;
  }

  function safely(action: () => void): void {
    try {
      action();
    } catch (error) {
      fail(error);
    }
  }

  function load(id: SoundId, volume: number): NativePlayer {
    const native = createAudioPlayer(SOUND_ASSETS[id], PLAYER_OPTIONS);
    native.volume = volume;
    return native;
  }

  /**
   * Libera los menos usados que no estén sonando. Si suenan todos se pasa del tope por un
   * rato: es preferible a cortar un sonido a la mitad.
   */
  function trim(keep: SfxId): void {
    for (const [id, native] of effects) {
      if (effects.size <= MAX_EFFECT_PLAYERS) return;
      if (id === keep) continue;
      safely(() => {
        if (native.playing) return;
        effects.delete(id);
        native.release();
      });
    }
  }

  function effect(id: SfxId): NativePlayer {
    const cached = effects.get(id);
    const native = cached ?? load(id, EFFECT_VOLUME);
    effects.delete(id);
    effects.set(id, native);
    if (!cached) trim(id);
    return native;
  }

  function releaseMusic(): void {
    const previous = music;
    music = null;
    if (previous) safely(() => previous.release());
  }

  function startMusic(): void {
    if (ready && !musicPaused) safely(() => music?.play());
  }

  // Sin este modo, Android pide el foco de audio y corta la música o el podcast del jugador:
  // hasta que quede aplicado (o si falla) no se reproduce nada.
  safely(() => {
    setAudioModeAsync({
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
      // Costumbre de cada plataforma: en Android manda el volumen multimedia; en iOS,
      // el interruptor de silencio calla a los juegos.
      playsInSilentMode: Platform.OS === 'android',
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    }).then(() => {
      ready = true;
      startMusic();
    }, fail);
  });

  return {
    playEffect(id) {
      if (released) return;
      safely(() => {
        const native = effect(id);
        if (!ready) return;
        // Un reproductor que terminó queda al final: hay que rebobinarlo.
        native.seekTo(0).catch(fail);
        native.play();
      });
    },
    preload(ids) {
      if (released) return;
      safely(() => ids.forEach(effect));
    },
    playMusic(id) {
      if (released) return;
      releaseMusic();
      musicPaused = false;
      safely(() => {
        music = load(id, MUSIC_VOLUME);
        music.loop = true;
      });
      startMusic();
    },
    pauseMusic() {
      musicPaused = true;
      safely(() => music?.pause());
    },
    resumeMusic() {
      musicPaused = false;
      startMusic();
    },
    stopMusic: releaseMusic,
    stopEffects() {
      // También los que ya no figuran como `playing`: al pasar a segundo plano Android los
      // marca para retomarlos, y `pause()` es lo que borra esa marca.
      for (const native of effects.values()) safely(() => native.pause());
    },
    stopEffect(id) {
      // Solo ese efecto, y aunque el sistema ya lo haya pausado (misma razón que en stopEffects).
      const native = effects.get(id);
      if (native) safely(() => native.pause());
    },
    release() {
      released = true;
      releaseMusic();
      for (const native of effects.values()) safely(() => native.release());
      effects.clear();
    },
  };
}
