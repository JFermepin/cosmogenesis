import { setLanguage, type Language } from '@/i18n';
import {
  loadSettings,
  saveGame,
  saveSettings,
  type SeenAnimation,
  type Settings,
  type ToggleKey,
} from '@/persistence';
import { appStorage } from './app-storage';
import { bootstrap } from './bootstrap';
import { resetGameStore, useGameStore } from './game-store';
import { pendingEventsOf } from './notices';
import { reportError } from './report';
import { TUTORIAL_DONE, isLegacyProgress, shouldAutoComplete } from '@/tutorial/progress';
import { useTutorialStore } from '@/tutorial/tutorial-store';
import { useSeenStore } from './seen-store';
import { DEFAULT_SETTINGS_STATE, useSettingsStore } from './settings-store';
import { autoVerdict, DEFAULT_AUTO_LEVEL, type QualityLevel, type QualitySetting } from '@/visuals/quality';

const reported = new Set<string>();
/** Un solo reporte por sesión y causa: el autoguardado no debe inundar Sentry. */
function reportOnce(key: string, message: string, context?: Record<string, unknown>): void {
  if (reported.has(key)) return;
  reported.add(key);
  reportError(message, context);
}

/**
 * Solo se guarda después de que startGame cargó la partida: si el arranque falló, el store
 * tiene una partida vacía y guardarla pisaría la real.
 */
let canSave = false;

/** Guarda la partida ya. Nunca tira: un fallo se reporta (una vez por causa y sesión). */
export function saveNow(now = Date.now()): void {
  if (!canSave) return;
  const { game, notices } = useGameStore.getState();
  try {
    const result = saveGame(
      appStorage(),
      { state: game, pendingEvents: pendingEventsOf(notices) },
      now,
    );
    // 'future' (ambos slots de una versión más nueva) es esperado: no se reporta.
    if (result === 'invalid') reportOnce('save-invalid', 'Save failed', { cause: 'invalid state' });
  } catch (error) {
    reportOnce('save-throw', 'Save failed', { error: String(error) });
  }
}

/**
 * Arranque síncrono, antes del primer render: ajustes guardados, partida, offline y avisos.
 * Guarda enseguida para que un cierre antes del primer autoguardado no acredite dos veces
 * la misma ausencia.
 */
export function startGame(now = Date.now()): void {
  try {
    const storage = appStorage();
    const { language, tutorialStep, seenAnimations, quality, autoQuality, ...toggles } =
      loadSettings(storage);
    useSettingsStore.setState({
      ...toggles,
      quality: quality ?? DEFAULT_SETTINGS_STATE.quality,
      autoQuality: autoQuality ?? DEFAULT_SETTINGS_STATE.autoQuality,
    });
    useTutorialStore.getState().setStep(tutorialStep ?? 0, now);
    useSeenStore.getState().load(seenAnimations ?? []);
    if (language) void setLanguage(language);
    const boot = bootstrap(storage, now);
    for (const slot of boot.corruptSlots) reportError('Corrupt save slot', { slot });
    for (const error of boot.errors) reportError('Save slot read error', { error: String(error) });
    if (boot.offlineDiscarded) reportError('Discarded offline progress', { phase: 'boot' });
    resetGameStore(boot.game, boot.notices);
    // Una sola vez al cargar: una partida que ya pasó por el tutorial (mejora comprada, Big Crunch o
    // generadores de antes del tutorial) no lo repite. Después manda solo el avance de los pasos.
    const savedStep = tutorialStep ?? 0;
    if (
      savedStep < TUTORIAL_DONE &&
      (shouldAutoComplete(boot.game) || isLegacyProgress(savedStep, boot.game))
    ) {
      useTutorialStore.getState().setStep(TUTORIAL_DONE, now);
      persistTutorialStep(TUTORIAL_DONE);
    }
    // El porqué del bloqueo está en bootstrap; el jugador lo ve en el aviso 'saveBlocked'.
    canSave = !boot.savingBlocked;
    if (boot.savingBlocked) {
      reportError('Saving disabled: save slots unreadable', { slots: boot.unreadableSlots });
    }
    saveNow(now);
  } catch (error) {
    // Nunca crashear al arrancar: se juega sin guardar hasta el próximo arranque y se reporta.
    reportError('Startup failed', { error: String(error) });
  }
}

/** Guarda solo los campos dados. Un fallo no es crítico: se reporta una vez. */
function storeSettings(patch: Partial<Settings>): void {
  try {
    const storage = appStorage();
    saveSettings(storage, { ...loadSettings(storage), ...patch });
  } catch (error) {
    reportOnce('settings-save', 'Saving settings failed', { error: String(error) });
  }
}

/** Cambia el idioma y lo guarda. */
export function persistLanguage(language: Language): void {
  void setLanguage(language);
  storeSettings({ language });
}

/** Cambia un ajuste y lo guarda. */
export function persistToggle(key: ToggleKey, value: boolean): void {
  useSettingsStore.setState({ [key]: value });
  storeSettings({ [key]: value });
}

/** Cambia la calidad gráfica elegida y la guarda (con los ajustes, no con la partida). */
export function persistQuality(quality: QualitySetting): void {
  const { quality: current, autoRestart } = useSettingsStore.getState();
  if (quality === current) return;
  // Al volver a la automática se olvida el nivel al que había bajado y se reinicia la medición del
  // canvas: vuelve a medir desde el más alto en esta misma sesión.
  if (quality === 'auto') {
    useSettingsStore.setState({ quality, autoQuality: DEFAULT_AUTO_LEVEL, autoRestart: autoRestart + 1 });
    storeSettings({ quality, autoQuality: DEFAULT_AUTO_LEVEL });
    return;
  }
  useSettingsStore.setState({ quality });
  storeSettings({ quality });
}

/** Guarda el último nivel bueno que midió el automático: la próxima sesión arranca ahí. */
export function persistAutoQuality(autoQuality: QualityLevel): void {
  if (useSettingsStore.getState().autoQuality === autoQuality) return;
  useSettingsStore.setState({ autoQuality });
  storeSettings({ autoQuality });
}

/**
 * Una medición del automático terminó con este p95: si el cuadro fue lento, baja un nivel y lo
 * recuerda. Con un nivel elegido a mano no hace nada.
 */
export function applyAutoMeasure(p95: number): void {
  const { quality, autoQuality } = useSettingsStore.getState();
  if (quality !== 'auto') return;
  persistAutoQuality(autoVerdict(autoQuality, p95));
}

/** Marca una animación como vista (desde entonces se puede saltear) y lo guarda. */
export function persistSeenAnimation(id: SeenAnimation): void {
  const { seen, mark } = useSeenStore.getState();
  if (seen.includes(id)) return;
  mark(id);
  storeSettings({ seenAnimations: useSeenStore.getState().seen as SeenAnimation[] });
}

/** Solo desarrollo: olvida lo visto. */
export function persistSeenReset(): void {
  storeSettings({ seenAnimations: [] });
}

/** Guarda el progreso del tutorial (ajuste del dispositivo, no de la partida). */
export function persistTutorialStep(step: number): void {
  storeSettings({ tutorialStep: step });
}
