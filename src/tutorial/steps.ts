import { GENERATORS, UPGRADES, canBuyUpgrade, type DecimalSource, type GameState } from '@/engine';
import type { SheetState } from '@/components/sheet/sheet-model';

export type TutorialAnchor =
  | 'cosmos'
  | 'section:generate'
  | 'section:upgrades'
  | 'buy:fluctuation'
  | 'hud:rate'
  | 'buy:vacuumResonance';

/** Lo que mira `isComplete`. Todo es dato ya existente: nada del tutorial entra al engine. */
export interface TutorialContext {
  game: GameState;
  sheet: SheetState;
  /** ms desde que empezó el paso actual. */
  elapsedMs: number;
  /** El jugador tocó algo desde que empezó el paso. */
  interacted: boolean;
}

/** Claves i18n de los textos de los pasos. */
export type TutorialTextKey =
  | 'tutorial.tap'
  | 'tutorial.openGenerate'
  | 'tutorial.buyFluctuation'
  | 'tutorial.producing'
  | 'tutorial.openUpgrades'
  | 'tutorial.buyUpgrade';

/**
 * La primera mejora que enseña el tutorial: el paso 1 de la escalera cuántica (potencia el toque).
 * El número del texto ({{cost}}) sale del contenido del juego, no se repite a mano.
 */
const FIRST_UPGRADE = UPGRADES.vacuumResonance;
const FIRST_UPGRADE_PARAMS: Readonly<Record<string, DecimalSource>> = {
  cost: FIRST_UPGRADE.cost.amount,
};

export interface TutorialStepDef {
  id: string;
  /** Números que se formatean y entran en el texto. */
  textParams?: Readonly<Record<string, DecimalSource>>;
  /** Clave i18n: `tutorial.<id>`. */
  textKey: TutorialTextKey;
  anchor: TutorialAnchor;
  /** La flecha se muestra solo si devuelve true (paso 5: cuando alcanza para la mejora). */
  showArrow?: (ctx: TutorialContext) => boolean;
  isComplete: (ctx: TutorialContext) => boolean;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: 'tap',
    textKey: 'tutorial.tap',
    anchor: 'cosmos',
    isComplete: ({ game }) => game.resources.energy.gte(GENERATORS.fluctuation.cost.base),
  },
  {
    id: 'openGenerate',
    textKey: 'tutorial.openGenerate',
    anchor: 'section:generate',
    isComplete: ({ sheet }) => sheet.section === 'generate' && sheet.height !== 'low',
  },
  {
    id: 'buyFluctuation',
    textKey: 'tutorial.buyFluctuation',
    anchor: 'buy:fluctuation',
    isComplete: ({ game }) => game.generators.fluctuation.gte(1),
  },
  {
    id: 'producing',
    textKey: 'tutorial.producing',
    anchor: 'hud:rate',
    isComplete: ({ elapsedMs, interacted }) => elapsedMs >= 4000 || interacted,
  },
  {
    id: 'openUpgrades',
    textKey: 'tutorial.openUpgrades',
    textParams: FIRST_UPGRADE_PARAMS,
    anchor: 'section:upgrades',
    showArrow: ({ game }) => canBuyUpgrade(game, 'vacuumResonance'),
    isComplete: ({ sheet }) => sheet.section === 'upgrades' && sheet.height !== 'low',
  },
  {
    id: 'buyUpgrade',
    textKey: 'tutorial.buyUpgrade',
    anchor: 'buy:vacuumResonance',
    isComplete: ({ game }) => game.upgrades.includes('vacuumResonance'),
  },
];
