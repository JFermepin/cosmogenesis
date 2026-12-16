import { useFxStore } from '@/visuals/fx/fx-store';
import { stopIdentityPreview } from '@/visuals/identity-preview';
import { stopPhenomenonPreview } from '@/visuals/phenomenon-preview';
import { getDirector } from '@/visuals/sequence/instance';
import { resetGameStore } from './game-store';
import { persistSeenReset, persistTutorialStep, saveNow } from './persistence';
import { resetSeenStore } from './seen-store';
import { resetTutorialStore } from '@/tutorial/tutorial-store';
import { INITIAL_SHEET } from '@/components/sheet/sheet-model';
import { useUiStore } from './ui-store';

/**
 * Solo desarrollo: deja la partida como nueva (vuelve el prólogo), la guarda para que sobreviva al
 * reinicio de la app y limpia lo visual (secuencia en curso, títulos, hoja, era elegida).
 */
export function resetProgress(): void {
  getDirector()?.skip();
  stopPhenomenonPreview();
  stopIdentityPreview();
  const fx = useFxStore.getState();
  fx.clearWaitingTitles();
  fx.hideTimeLabels();
  resetGameStore();
  // Sin tocar la velocidad de desarrollo ni el alto medido del HUD.
  useUiStore.setState({
    selectedEra: null,
    sheet: INITIAL_SHEET,
    contemplateBlocked: false,
    sequence: null,
    devPreview: null,
    phenomenonPreview: null,
    identityPreview: null,
  });
  resetTutorialStore(0);
  persistTutorialStep(0);
  // Con la partida nueva, las animaciones largas vuelven a no poder saltearse (probar la primera vez).
  resetSeenStore();
  persistSeenReset();
  saveNow();
}
