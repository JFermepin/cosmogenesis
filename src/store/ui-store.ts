import { create } from 'zustand';
import type { EraId, UpgradeId } from '@/engine';
import type { PhenomenonPreviewRequest } from '@/visuals/phenomenon-preview';
import type { SequenceKind } from '@/visuals/visual-events';
import { INITIAL_SHEET, type SheetState } from '@/components/sheet/sheet-model';
import type { IntroProfile } from '@/screens/logo/intro-model';

/** Cuántas unidades compra cada botón de generador. */
export type BuyAmount = 1 | 10 | 'max';
/** Lo que Ajustes puede pedir como vista previa de la escena: una mejora con identidad o la lente. */
export type IdentityPreviewRequest = UpgradeId | 'lens';
export const BUY_AMOUNTS: readonly BuyAmount[] = [1, 10, 'max'];

/** Multiplicadores de tiempo del modo desarrollo (solo se ofrecen con __DEV__). */
export const DEV_SPEEDS = [1, 10, 100] as const;
export type DevSpeed = (typeof DEV_SPEEDS)[number];

let lastInteractionAt = Date.now();

/**
 * Anota que el jugador interactuó (toques, acciones de accesibilidad, volver de Ajustes). Es una
 * variable de módulo y no estado de Zustand: cambia en cada toque y nadie se suscribe a ella.
 */
export function markInteraction(): void {
  lastInteractionAt = Date.now();
}

/** Cuándo (ms, Date.now) fue la última interacción; el modo contemplar la consulta cada segundo. */
export function getLastInteractionAt(): number {
  return lastInteractionAt;
}

/** Estado de interfaz que no es parte de la partida (no se guarda en la Fase 4). */
interface UiStore {
  /** Era que muestran Universo y Mejoras; null = la más nueva desbloqueada. */
  selectedEra: EraId | null;
  devSpeed: DevSpeed;
  /** Cuántas unidades compra cada botón de generador. */
  buyAmount: BuyAmount;
  /** Alto medido del HUD (con la barra de estado); null hasta medirlo. */
  headerHeight: number | null;
  /** Altura y sección de la hoja inferior. */
  sheet: SheetState;
  /** Se está arrastrando la hoja con el dedo (la altura de reposo cambia recién al soltar). */
  sheetDragging: boolean;
  /** Tutorial, prólogo y transiciones lo encienden: el modo contemplar no baja la hoja. */
  contemplateBlocked: boolean;
  /** Secuencia a pantalla completa en curso (HUD, hoja y contemplar la respetan); la maneja el director. */
  sequence: SequenceKind | null;
  /**
   * Vista previa de una transición pedida desde Ajustes; la pantalla principal la consume. Solo desarrollo,
   * salvo `finale` ("Ver el final"), que el jugador también puede pedir.
   */
  devPreview: SequenceKind | null;
  /** Vista previa de un fenómeno pedida desde Ajustes (solo desarrollo); la pantalla principal la consume. */
  phenomenonPreview: PhenomenonPreviewRequest | null;
  /** Vista previa de una mejora con identidad (o de la lente gravitatoria) pedida desde Ajustes (solo desarrollo). */
  identityPreview: IdentityPreviewRequest | null;
  /** Vista previa del logo del estudio pedida desde Ajustes (solo desarrollo); no toca la puerta del arranque. */
  logoPreview: IntroProfile | null;
  /** La capa de la línea de tiempo está abierta (se abre tocando el título de la era). */
  timelineOpen: boolean;
  selectEra: (era: EraId) => void;
  followNewestEra: () => void;
  setDevSpeed: (speed: DevSpeed) => void;
  setBuyAmount: (amount: BuyAmount) => void;
  setHeaderHeight: (height: number) => void;
  setSheet: (sheet: SheetState) => void;
  setSheetDragging: (dragging: boolean) => void;
  setContemplateBlocked: (blocked: boolean) => void;
  setSequence: (sequence: SequenceKind | null) => void;
  requestDevPreview: (kind: SequenceKind) => void;
  /** Devuelve la vista previa pedida y la borra: se consume una sola vez. */
  takeDevPreview: () => SequenceKind | null;
  requestPhenomenonPreview: (request: PhenomenonPreviewRequest) => void;
  /** Devuelve el fenómeno pedido y lo borra: se consume una sola vez. */
  takePhenomenonPreview: () => PhenomenonPreviewRequest | null;
  requestIdentityPreview: (request: IdentityPreviewRequest) => void;
  /** Devuelve la mejora pedida y la borra: se consume una sola vez. */
  takeIdentityPreview: () => IdentityPreviewRequest | null;
  setLogoPreview: (profile: IntroProfile | null) => void;
  setTimelineOpen: (open: boolean) => void;
}

/** El modo contemplar no baja la hoja si algo lo bloquea, corre una secuencia o está la línea de tiempo. */
export function contemplationBlocked(
  state: Pick<UiStore, 'contemplateBlocked' | 'sequence' | 'timelineOpen'>,
): boolean {
  return state.contemplateBlocked || state.sequence !== null || state.timelineOpen;
}

export const useUiStore = create<UiStore>()((set, get) => ({
  selectedEra: null,
  devSpeed: 1,
  buyAmount: 1,
  headerHeight: null,
  sheet: INITIAL_SHEET,
  sheetDragging: false,
  contemplateBlocked: false,
  sequence: null,
  devPreview: null,
  phenomenonPreview: null,
  identityPreview: null,
  logoPreview: null,
  timelineOpen: false,
  // Si el valor no cambia, no se llama a set: así no se notifica a nadie.
  selectEra: (era) => {
    if (get().selectedEra !== era) set({ selectedEra: era });
  },
  followNewestEra: () => {
    if (get().selectedEra !== null) set({ selectedEra: null });
  },
  setDevSpeed: (devSpeed) => {
    if (get().devSpeed !== devSpeed) set({ devSpeed });
  },
  setBuyAmount: (buyAmount) => {
    if (get().buyAmount !== buyAmount) set({ buyAmount });
  },
  setHeaderHeight: (headerHeight) => {
    if (get().headerHeight !== headerHeight) set({ headerHeight });
  },
  setSheet: (sheet) => {
    const current = get().sheet;
    if (current.height !== sheet.height || current.section !== sheet.section) set({ sheet });
  },
  setSheetDragging: (sheetDragging) => {
    if (get().sheetDragging !== sheetDragging) set({ sheetDragging });
  },
  setContemplateBlocked: (contemplateBlocked) => {
    if (get().contemplateBlocked !== contemplateBlocked) set({ contemplateBlocked });
  },
  setSequence: (sequence) => {
    if (get().sequence !== sequence) set({ sequence });
  },
  requestDevPreview: (devPreview) => set({ devPreview }),
  takeDevPreview: () => {
    const { devPreview } = get();
    if (devPreview !== null) set({ devPreview: null });
    return devPreview;
  },
  requestPhenomenonPreview: (phenomenonPreview) => set({ phenomenonPreview }),
  takePhenomenonPreview: () => {
    const { phenomenonPreview } = get();
    if (phenomenonPreview !== null) set({ phenomenonPreview: null });
    return phenomenonPreview;
  },
  requestIdentityPreview: (identityPreview) => set({ identityPreview }),
  takeIdentityPreview: () => {
    const { identityPreview } = get();
    if (identityPreview !== null) set({ identityPreview: null });
    return identityPreview;
  },
  setLogoPreview: (logoPreview) => {
    if (get().logoPreview !== logoPreview) set({ logoPreview });
  },
  setTimelineOpen: (timelineOpen) => {
    if (get().timelineOpen !== timelineOpen) set({ timelineOpen });
  },
}));

/** Vuelve al estado inicial (tests). */
export function resetUiStore(): void {
  lastInteractionAt = Date.now();
  useUiStore.setState({
    selectedEra: null,
    devSpeed: 1,
    buyAmount: 1,
    headerHeight: null,
    sheet: INITIAL_SHEET,
    sheetDragging: false,
    contemplateBlocked: false,
    sequence: null,
    devPreview: null,
    phenomenonPreview: null,
    identityPreview: null,
    logoPreview: null,
    timelineOpen: false,
  });
}
