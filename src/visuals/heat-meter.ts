import { heatAfter, heatOnTap, updateRedHot } from './heat';

export interface HeatMeter {
  /** `now` en ms de un reloj monótono. Devuelve el calor tras el toque y si llegó al rojo vivo. */
  tap(now: number): { heat: number; redHot: boolean };
}

/** Racha de calor del lado JS: calcula el enfriamiento recién al próximo toque. */
export function createHeatMeter(): HeatMeter {
  let heat = 0;
  let lastTapAt: number | null = null;
  let armed = true;
  return {
    tap(now) {
      const ms = lastTapAt === null ? Infinity : Math.max(0, now - lastTapAt);
      const cooled = heatAfter(heat, ms);
      armed = armed || cooled < 0.5;
      heat = heatOnTap(cooled, ms);
      const red = updateRedHot(armed, heat);
      armed = red.armed;
      lastTapAt = now;
      return { heat, redHot: red.fired };
    },
  };
}
