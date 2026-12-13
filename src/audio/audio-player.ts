import type { HapticKind, MusicId, SfxId } from '@/audio/sound-policy';

/** Lo que la facade necesita del audio. Los volúmenes y el ciclo de los recursos son suyos. */
export interface AudioPlayer {
  playEffect(id: SfxId): void;
  /** Carga de antemano efectos que se van a usar seguido. */
  preload(ids: readonly SfxId[]): void;
  /** Reproduce en loop, reemplazando el que estuviera sonando. */
  playMusic(id: MusicId): void;
  pauseMusic(): void;
  resumeMusic(): void;
  stopMusic(): void;
  /** Corta los efectos que estén sonando, para que el sistema no los retome después. */
  stopEffects(): void;
  /** Corta solo un efecto (p. ej. el barrido del crunch al saltearlo), sin tocar los demás. */
  stopEffect(id: SfxId): void;
}

export interface HapticsPlayer {
  play(kind: HapticKind): void;
}
