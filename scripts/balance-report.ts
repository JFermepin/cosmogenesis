import { ERA_IDS, type EraId } from '../src/engine/content';
import { PULSE_MAX_PURCHASES, PULSE_TOLERANCE, type PulseMetric } from '../src/engine/sim/pulse';
import type { SimReport } from '../src/engine/sim/simulate';
import {
  BALANCE_TARGETS,
  ERA_MINUTES_TARGET,
  ERA_TOLERANCE,
  eraMinutes,
  eraWindows,
  firstVisitTapSamples,
  erasFirstReachedAt,
  longestNoveltyGaps,
  summarize,
  tapShareProfile,
  type BalanceResult,
} from '../src/engine/sim/targets';

const WIDTH = 720;
const ERA_NAMES: Record<EraId, string> = {
  quantum: 'Cuántica',
  nucleosynthesis: 'Nucleosíntesis',
  stellar: 'Estelar',
  galactic: 'Galáctica',
  solar: 'Solar',
  planet: 'Planetaria',
  livingEarth: 'Tierra viva',
};

function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const fixed = (value: number | null, digits = 1) => (value === null ? '—' : value.toFixed(digits));

/**
 * Universos jugados: si la simulación se cortó justo después de un crunch (por estancamiento),
 * el último universo está vacío y no se muestra.
 */
function playedUniverses(report: SimReport) {
  return report.universes.filter((u) => u.endedAt !== null || u.startedAt < report.totalSeconds);
}

/** Estado corto de un perfil: final, estancamiento o tope de tiempo. */
function profileStatus(report: SimReport): string {
  const s = summarize(report);
  if (s.finalHours !== null) return `Primera célula a las ${fixed(s.finalHours, 2)} h`;
  if (s.stalledHours !== null) {
    return `Se estanca a las ${fixed(s.stalledHours, 2)} h tras ${s.crunches} crunches`;
  }
  return `No llegó en ${fixed(report.totalSeconds / 3600, 1)} h`;
}
const compact = (v: number) =>
  v >= 1e6
    ? `${+(v / 1e6).toFixed(1)}M`
    : v >= 1e4
      ? `${+(v / 1e3).toFixed(1)}K`
      : `${+v.toFixed(2)}`;

/** Marcas "lindas" de 0 a un máximo que lo cubre. */
function ticks(max: number): number[] {
  const safe = max > 0 ? max : 1;
  const raw = safe / 5;
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  const out: number[] = [];
  for (let v = 0; v < safe + step; v += step) {
    out.push(+v.toFixed(10));
    if (v >= safe) break;
  }
  return out;
}

/** Barra horizontal: extremo de datos redondeado (4 px), cuadrada en la línea base. */
function barPath(x0: number, y0: number, w: number, h: number, r = 4): string {
  const rr = Math.min(r, w / 2, h / 2);
  return (
    `M${x0},${y0}H${x0 + w - rr}Q${x0 + w},${y0} ${x0 + w},${y0 + rr}` +
    `V${y0 + h - rr}Q${x0 + w},${y0 + h} ${x0 + w - rr},${y0 + h}H${x0}Z`
  );
}

function singularitiesChart(base: SimReport): string {
  const L = 56,
    R = 24,
    T = 32,
    B = 40,
    H = 296;
  const iw = WIDTH - L - R;
  const ih = H - T - B;
  const hEnd = base.totalSeconds / 3600;
  // Las Singularidades solo cambian en un crunch: la escalera exacta sale de los universos y no
  // depende de cada cuánto se muestreó la serie. Cada escalón es [hora de inicio, total].
  const steps: [number, number][] = [[0, 0]];
  for (const u of base.universes) {
    if (u.endedAt === null || u.gain === null) continue;
    steps.push([u.endedAt / 3600, steps[steps.length - 1][1] + u.gain]);
  }
  const xs = ticks(hEnd);
  const ys = ticks(Math.max(1, steps[steps.length - 1][1]));
  const xMax = xs[xs.length - 1];
  const yMax = ys[ys.length - 1];
  const x = (h: number) => L + (h / xMax) * iw;
  const y = (v: number) => T + ih - (v / yMax) * ih;
  const d =
    steps.map(([h, v], i) => (i === 0 ? `M${x(h)},${y(v)}` : `H${x(h)}V${y(v)}`)).join('') +
    `H${x(hEnd)}`;
  let cumulative = 0;
  const dots = base.universes
    .filter((u) => u.endedAt !== null)
    .map((u, i) => {
      cumulative += u.gain ?? 0;
      const cx = x(u.endedAt! / 3600);
      const cy = y(cumulative);
      const label = `Crunch ${i + 1} · ${fixed(u.endedAt! / 3600, 2)} h`;
      // El punto visible es chico; el círculo transparente de r=10 recibe el hover y el foco.
      return `<g class="crunch"><circle class="dot" cx="${cx}" cy="${cy}" r="4"/><circle class="dot-hit" cx="${cx}" cy="${cy}" r="10" tabindex="0" data-value="+${u.gain} ✦" data-label="${esc(label)}"/></g>`;
    })
    .join('');
  const series = JSON.stringify(steps.map(([h, v]) => [+h.toFixed(4), v]));
  const frame = JSON.stringify([L, iw, xMax, T, ih, yMax, +hEnd.toFixed(4)]);
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Singularidades acumuladas del perfil base" data-series="${esc(series)}" data-frame="${esc(frame)}">
    ${ys.map((v) => `<line class="grid" x1="${L}" x2="${L + iw}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`).join('')}
    ${xs.map((h) => `<text class="tick" x="${x(h)}" y="${T + ih + 18}" text-anchor="middle">${h}</text>`).join('')}
    <line class="axis" x1="${L}" x2="${L + iw}" y1="${T + ih}" y2="${T + ih}"/>
    <text class="axis-title" x="${L}" y="${T - 6}">Singularidades acumuladas (✦)</text>
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas de juego</text>
    <path class="line" d="${d}"/>
    <line class="crosshair" x1="0" x2="0" y1="${T}" y2="${T + ih}"/>
    <circle class="hover-dot" r="4" cx="0" cy="0"/>
    ${dots}
  </svg>`;
}

/** Nulos al final; el resto, de menor a mayor. */
function byHours(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function finalChart(results: readonly BalanceResult[]): string {
  const rows = results
    .map((r) => ({ name: r.name, hours: summarize(r.report).finalHours, report: r.report }))
    .sort((a, b) => byHours(a.hours, b.hours));
  const L = 128,
    R = 64,
    T = 24,
    B = 36,
    ROW = 32,
    BAR = 20;
  const iw = WIDTH - L - R;
  const H = T + rows.length * ROW + B;
  const [lo, hi] = BALANCE_TARGETS.finalHours;
  const xs = ticks(Math.max(hi, ...rows.map((r) => r.hours ?? 0)));
  const xMax = xs[xs.length - 1];
  const x = (h: number) => L + (h / xMax) * iw;
  // Las líneas del objetivo cruzan solo las filas con barra (van primero): el estado de las
  // filas sin final nunca queda debajo de una línea, sea cual sea la escala. Si ningún perfil
  // llega al final no se dibujan: queda solo el texto del objetivo.
  const withBar = rows.filter((r) => r.hours !== null).length;
  const refBottom = T + withBar * ROW;
  const bars = rows
    .map((r, i) => {
      const yRow = T + i * ROW + (ROW - BAR) / 2;
      const textY = yRow + BAR / 2 + 4;
      const label = `<text class="row-label" x="${L - 8}" y="${textY}" text-anchor="end">${esc(r.name)}</text>`;
      const hit = (value: string, detail: string) =>
        `<rect class="hit" x="${L}" y="${T + i * ROW}" width="${iw}" height="${ROW}" tabindex="0" data-value="${esc(value)}" data-label="${esc(detail)}"/>`;
      if (r.hours === null) {
        const status = profileStatus(r.report);
        return `<g class="row">${label}<text class="tick" x="${L + 4}" y="${textY}">${esc(status)}</text>${hit('sin final', `${r.name} · ${status}`)}</g>`;
      }
      const w = Math.max(1, x(r.hours) - L);
      return `<g class="row">${label}<path class="bar" d="${barPath(L, yRow, w, BAR)}"/><text class="value" x="${L + w + 6}" y="${textY}">${fixed(r.hours)} h</text>${hit(`${fixed(r.hours, 2)} h`, r.name)}</g>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Horas hasta la primera célula por perfil de constantes">
    ${withBar === 0 ? '' : [lo, hi].map((h) => `<line class="reference" x1="${x(h)}" x2="${x(h)}" y1="${T - 8}" y2="${refBottom}"/>`).join('')}
    <text class="tick" x="${(x(lo) + x(hi)) / 2}" y="${T - 12}" text-anchor="middle">objetivo ${lo}–${hi} h</text>
    ${bars}
    <line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/>
    ${xs.map((h) => `<text class="tick" x="${x(h)}" y="${H - B + 18}" text-anchor="middle">${h}</text>`).join('')}
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas hasta la primera célula</text>
  </svg>`;
}

/** Zona de hover de al menos `HIT_MIN` px de ancho, centrada en la marca si esta es más chica. */
const HIT_MIN = 12;

function erasChart(base: SimReport): string {
  const L = 48,
    R = 16,
    T = 8,
    ROW = 40,
    BAR = 28,
    B = 36;
  const iw = WIDTH - L - R;
  const spans = playedUniverses(base).map((u) => {
    const end = u.endedAt ?? base.totalSeconds;
    const reached = ERA_IDS.filter((era) => u.eraReachedAt[era] !== undefined);
    return {
      duration: end - u.startedAt,
      parts: reached.map((era, j) => {
        const next = reached[j + 1];
        const from = u.eraReachedAt[era]! - u.startedAt;
        const to = (next !== undefined ? u.eraReachedAt[next]! : end) - u.startedAt;
        return { era, from, to };
      }),
    };
  });
  const xs = ticks(Math.max(...spans.map((s) => s.duration)) / 3600);
  const xMax = xs[xs.length - 1];
  const x = (seconds: number) => L + (seconds / 3600 / xMax) * iw;
  const H = T + spans.length * ROW + B;
  const rows = spans
    .map((span, i) => {
      const yRow = T + i * ROW + (ROW - BAR) / 2;
      const segments = span.parts
        .map(({ era, from, to }) => {
          const slot = ERA_IDS.indexOf(era) + 1;
          const x0 = x(from);
          const w = Math.max(1, x(to) - x0 - 2);
          const minutes = (to - from) / 60;
          const inside =
            w >= 44
              ? `<text class="inside" style="fill: var(--on-series-${slot})" x="${x0 + 6}" y="${yRow + BAR / 2 + 4}">${fixed(minutes, 0)} min</text>`
              : '';
          const hitW = Math.max(HIT_MIN, w);
          const hitX = w >= HIT_MIN ? x0 : x0 + w / 2 - HIT_MIN / 2;
          const label = `U${i + 1} · era ${ERA_NAMES[era]}`;
          return `<g class="seg-g"><rect class="seg" x="${x0}" y="${yRow}" width="${w}" height="${BAR}" rx="4" style="fill: var(--series-${slot})"/>${inside}<rect class="hit" x="${hitX}" y="${T + i * ROW}" width="${hitW}" height="${ROW}" tabindex="0" data-value="${fixed(minutes, 0)} min" data-label="${esc(label)}"/></g>`;
        })
        .join('');
      return `<text class="row-label" x="${L - 8}" y="${yRow + BAR / 2 + 4}" text-anchor="end">U${i + 1}</text>${segments}`;
    })
    .join('');
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Tiempo en cada era por universo, perfil base">
    ${rows}
    ${xs.map((h) => `<text class="tick" x="${x(h * 3600)}" y="${H - B + 18}" text-anchor="middle">${h}</text>`).join('')}
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas dentro del universo</text>
  </svg>`;
}

function eraLegend(): string {
  return `<div class="legend">${ERA_IDS.map(
    (era, i) =>
      `<span><svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="2" style="fill: var(--series-${i + 1})"/></svg>Era ${ERA_NAMES[era]}</span>`,
  ).join('')}</div>`;
}

/** Cuándo se cruncheó de verdad por primera vez (horas); null si nunca. */
function firstCrunchEnd(report: SimReport): number | null {
  const at = report.universes[0]?.endedAt;
  return at === undefined || at === null ? null : at / 3600;
}

function pulseChart(metrics: readonly PulseMetric[]): string {
  if (metrics.length === 0)
    return '<p class="sub">Sin umbrales cruzados en el primer universo.</p>';
  const L = 150,
    R = 40,
    T = 12,
    B = 36,
    ROW = 22,
    BAR = 12;
  const H = T + metrics.length * ROW + B;
  const iw = WIDTH - L - R;
  const xMax = Math.max(PULSE_MAX_PURCHASES * 2, ...metrics.map((m) => m.recoveryPurchases ?? 0));
  const x = (v: number) => L + (v / xMax) * iw;
  const rows = metrics
    .map((m, i) => {
      const y = T + i * ROW;
      const label = `${m.generator} ×${m.threshold}`;
      const v = m.recoveryPurchases;
      const detail = `${fixed(m.perMinuteBefore, 1)} → ${fixed(m.perMinuteAfter, 1)} compras/min`;
      const mark =
        v === null
          ? `<text class="tick" x="${L + 6}" y="${y + BAR / 2 + 4}">no vuelve (${m.purchasesAfter} compras después)</text>`
          : `<path class="bar" d="${barPath(L, y + 3, Math.max(x(v) - L, 2), BAR)}"/><text class="value" x="${x(v) + 6}" y="${y + BAR / 2 + 7}">${v}</text>`;
      return `<g class="row"><text class="row-label" x="${L - 8}" y="${y + BAR / 2 + 7}" text-anchor="end">${esc(label)}</text>${mark}<rect class="hit" x="0" y="${y}" width="${WIDTH}" height="${ROW}" tabindex="0" data-value="${v === null ? 'no vuelve' : `${v} compras`}" data-label="${esc(`${label} · ${detail}`)}"/></g>`;
    })
    .join('');
  const ticksX = ticks(xMax).filter((v) => v <= xMax);
  const limit = x(PULSE_MAX_PURCHASES);
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Compras necesarias para recuperar el ritmo tras cada umbral, perfil base">
    ${ticksX.map((v) => `<line class="grid" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}"/><text class="tick" x="${x(v)}" y="${H - B + 16}" text-anchor="middle">${v}</text>`).join('')}
    <line class="reference" x1="${limit}" x2="${limit}" y1="${T}" y2="${H - B}" stroke-dasharray="4 3"/>
    ${rows}
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">compras hasta que termina la ráfaga (intervalo ≥ ${Math.round(100 - PULSE_TOLERANCE * 100)} % del previo) (límite ${PULSE_MAX_PURCHASES})</text>
  </svg>`;
}

function pulseTable(metrics: readonly PulseMetric[]): string {
  const rows = metrics
    .map(
      (m) =>
        `<tr><th scope="row">${esc(m.generator)} ×${m.threshold}</th><td>${fixed(m.crossedAt / 60, 1)}</td><td>${fixed(m.perMinuteBefore, 1)}</td><td>${fixed(m.perMinuteAfter, 1)}</td><td>${fixed(m.baselineInterval, 1)}</td><td>${m.recoveryPurchases ?? '—'}</td></tr>`,
    )
    .join('');
  return `<table><thead><tr><th scope="col">Umbral</th><th scope="col">Cruce (min)</th><th scope="col">Compras/min antes</th><th scope="col">Compras/min después</th><th scope="col">Intervalo base (s)</th><th scope="col">Compras hasta recuperar</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function profilesTable(results: readonly BalanceResult[]): string {
  const rows = results
    .map((r) => {
      const s = summarize(r.report);
      return `<tr><th scope="row">${esc(r.name)}</th><td>${fixed(s.era2Minutes)}</td><td>${fixed(s.firstCrunchHours, 2)}</td><td>${fixed(firstCrunchEnd(r.report), 2)}</td><td>${s.crunches}</td><td>${fixed(s.earthHours, 2)}</td><td>${fixed(s.finalHours, 2)}</td><td>${fixed(s.noveltyGapMinutes, 0)}</td><td>${esc(profileStatus(r.report))}</td></tr>`;
    })
    .join('');
  return `<table><thead><tr><th scope="col">Perfil</th><th scope="col">Era 2 (min)</th><th scope="col">1er crunch disponible (h)</th><th scope="col">1er crunch real (h)</th><th scope="col">Crunches</th><th scope="col">La Tierra (h)</th><th scope="col">Primera célula (h)</th><th scope="col">Mayor tramo sin novedad (min)</th><th scope="col">Estado</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/** Cuándo se abre cada era por primera vez y el mayor tramo sin nada nuevo. */
function pacingTable(base: SimReport): string {
  const reached = erasFirstReachedAt(base);
  const rows = ERA_IDS.map((era) => {
    const at = reached[era];
    return `<tr><th scope="row">Era ${ERA_NAMES[era]}</th><td>${at === undefined ? '—' : fixed(at / 3600, 2)}</td></tr>`;
  }).join('');
  return `<table><thead><tr><th scope="col">Era</th><th scope="col">Se abre (h)</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/** Cuántos de los mayores huecos sin novedad se muestran. */
const NOVELTY_GAPS_SHOWN = 3;

/** Formato de consola: minutos y hora de inicio de cada hueco ("36 @4.32h · 24 @3.21h"). */
export function formatNoveltyGaps(gaps: readonly { from: number; seconds: number }[]): string {
  return gaps.map((g) => `${fixed(g.seconds / 60, 0)} @${fixed(g.from / 3600, 2)}h`).join(' · ');
}

function noveltyText(base: SimReport): string {
  const gaps = longestNoveltyGaps(base, NOVELTY_GAPS_SHOWN)
    .map((g) => `${fixed(g.seconds / 60, 0)} min, desde las ${fixed(g.from / 3600, 2)} h`)
    .join('; ');
  return `Mayores tramos sin nada nuevo: ${gaps} (objetivo: hasta ${BALANCE_TARGETS.noveltyGapMinutes[1]} min).`;
}

function universesTable(base: SimReport): string {
  const rows = playedUniverses(base)
    .map((u, i) => {
      const end = u.endedAt ?? base.totalSeconds;
      const eras = ERA_IDS.map((era) => {
        const at = u.eraReachedAt[era];
        return `<td>${at === undefined ? '—' : fixed((at - u.startedAt) / 60, 0)}</td>`;
      }).join('');
      return `<tr><th scope="row">U${i + 1}</th><td>${fixed(u.startedAt / 3600, 2)}</td><td>${fixed((end - u.startedAt) / 60, 0)}</td>${eras}<td>${u.gain ?? '—'}</td><td>${u.gainAtAvailable ?? '—'}</td></tr>`;
    })
    .join('');
  const eraHeads = ERA_IDS.map((era) => `<th scope="col">Era ${ERA_NAMES[era]} (min)</th>`).join(
    '',
  );
  return `<table><thead><tr><th scope="col">Universo</th><th scope="col">Inicio (h)</th><th scope="col">Duración (min)</th>${eraHeads}<th scope="col">✦ ganadas (al pico)</th><th scope="col">✦ si se crunchea al estar disponible</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/** Una era contra su objetivo: la escala del gráfico es minutos / objetivo, así la banda es igual en todas. */
export interface EraRow {
  era: EraId;
  minutes: number | null;
  target: number;
  /** minutos / objetivo; null si la era no se abrió o no terminó. */
  ratio: number | null;
  /** Dentro de la banda objetivo ± tolerancia. */
  within: boolean;
}

export function eraRows(
  minutes: Partial<Record<EraId, number>>,
  targets: Readonly<Record<EraId, number>> = ERA_MINUTES_TARGET,
  tolerance = ERA_TOLERANCE,
): EraRow[] {
  return ERA_IDS.map((era) => {
    const m = minutes[era] ?? null;
    const ratio = m === null ? null : m / targets[era];
    return {
      era,
      minutes: m,
      target: targets[era],
      ratio,
      within: ratio !== null && Math.abs(ratio - 1) <= tolerance + 1e-9,
    };
  });
}

/** Máximo de la escala en razón al objetivo: múltiplo de 0,5, al menos 1,5, que cubre la banda y las barras. */
export function ratioAxisMax(
  ratios: readonly (number | null)[],
  tolerance = ERA_TOLERANCE,
): number {
  const top = Math.max(1 + tolerance, ...ratios.map((r) => r ?? 0));
  return Math.max(1.5, Math.ceil(top * 2) / 2);
}

/**
 * Curva del peso del toque en la primera visita a cada era: promedio por tramo de la visita
 * (`bins` tramos iguales de fracción 0–1); null en los tramos sin muestras. Solo eras con ventana.
 */
export function tapShareCurves(
  report: SimReport,
  bins = 40,
): Partial<Record<EraId, (number | null)[]>> {
  const curves: Partial<Record<EraId, (number | null)[]>> = {};
  const windows = eraWindows(report);
  for (const era of ERA_IDS) {
    if (windows[era] === undefined) continue;
    const sum = new Array<number>(bins).fill(0);
    const count = new Array<number>(bins).fill(0);
    for (const { progress, share } of firstVisitTapSamples(report, era)) {
      const i = Math.min(bins - 1, Math.floor(progress * bins));
      sum[i] += share;
      count[i] += 1;
    }
    curves[era] = sum.map((v, i) => (count[i] === 0 ? null : v / count[i]));
  }
  return curves;
}

const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(0)} %`);

/** 1. Duración de cada era contra su objetivo. */
function eraDurationChart(base: SimReport): string {
  const rows = eraRows(eraMinutes(base));
  const L = 100,
    R = 180,
    T = 28,
    B = 44,
    ROW = 32,
    BAR = 14;
  const iw = WIDTH - L - R;
  const H = T + rows.length * ROW + B;
  const xMax = ratioAxisMax(rows.map((r) => r.ratio));
  const x = (ratio: number) => L + (ratio / xMax) * iw;
  const xt: number[] = [];
  const tickStep = xMax <= 3 ? 0.5 : xMax <= 8 ? 1 : 2;
  for (let v = 0; v <= xMax + 1e-9; v += tickStep) xt.push(v);
  const bandLo = 1 - ERA_TOLERANCE;
  const bandHi = 1 + ERA_TOLERANCE;
  const body = rows
    .map((r, i) => {
      const y0 = T + i * ROW;
      const yBar = y0 + (ROW - BAR) / 2;
      const textY = yBar + BAR / 2 + 4;
      const name = `<text class="row-label" x="${L - 8}" y="${textY}" text-anchor="end">${esc(ERA_NAMES[r.era])}</text>`;
      const band = `<rect class="band" x="${x(bandLo)}" y="${y0 + 2}" width="${x(bandHi) - x(bandLo)}" height="${ROW - 4}"/>`;
      if (r.ratio === null || r.minutes === null) {
        return `<g class="row">${band}${name}<text class="tick" x="${L + iw + 10}" y="${textY}">sin dato (objetivo ${r.target} min)</text></g>`;
      }
      const dev = (r.ratio - 1) * 100;
      const text = `${fixed(r.minutes, 1)} min · ${dev >= 0 ? '+' : '−'}${Math.abs(dev).toFixed(0)} %`;
      const detail = `${ERA_NAMES[r.era]} · objetivo ${r.target} min (${fixed(r.target * bandLo, 1)}–${fixed(r.target * bandHi, 1)})${r.within ? '' : ' · fuera de la banda'}`;
      return `<g class="row">${band}${name}<path class="bar" d="${barPath(L, yBar, Math.max(1, x(r.ratio) - L), BAR)}"/><text class="value" x="${L + iw + 10}" y="${textY}">${text}</text><rect class="hit" x="0" y="${y0}" width="${WIDTH}" height="${ROW}" tabindex="0" data-value="${esc(text)}" data-label="${esc(detail)}"/></g>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Duración de cada era contra su objetivo, perfil base">
    ${xt.map((v) => `<line class="grid" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${T + rows.length * ROW}"/><text class="tick" x="${x(v)}" y="${T + rows.length * ROW + 16}" text-anchor="middle">${Math.round(v * 100)} %</text>`).join('')}
    ${body}
    <line class="reference" x1="${x(1)}" x2="${x(1)}" y1="${T - 6}" y2="${T + rows.length * ROW}"/>
    <text class="tick" x="${x(1)}" y="${T - 10}" text-anchor="middle">objetivo (banda ±${Math.round(ERA_TOLERANCE * 100)} %)</text>
    <line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${T + rows.length * ROW}"/>
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">duración de la era / objetivo</text>
  </svg>`;
}

/** 2. Peso del toque dentro de cada era, primera visita. */
function tapShareChart(base: SimReport): string {
  const curves = tapShareCurves(base);
  if (!Object.values(curves).some((curve) => curve?.some((v) => v !== null))) {
    return '<p class="sub">Sin muestras del peso del toque.</p>';
  }
  const profile = tapShareProfile(base);
  const L = 48,
    R = 110,
    T = 32,
    B = 44,
    H = 320;
  const iw = WIDTH - L - R;
  const ih = H - T - B;
  const x = (f: number) => L + f * iw;
  const y = (p: number) => T + ih - (p / 100) * ih;
  const lines = ERA_IDS.map((era, k) => {
    const curve = curves[era];
    if (curve === undefined) return '';
    let d = '';
    let pen = false;
    curve.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${x((i + 0.5) / curve.length).toFixed(1)},${y(Math.min(100, v * 100)).toFixed(1)}`;
      pen = true;
    });
    if (d === '') return '';
    const value = `a mitad ${pct(profile[era]?.mid ?? null)} · al salir ${pct(profile[era]?.end ?? null)}`;
    return `<g class="row"><path class="curve" d="${d}" style="stroke: var(--series-${k + 1})"/><path class="line-hit" d="${d}" tabindex="0" data-value="${esc(value)}" data-label="${esc(`Era ${ERA_NAMES[era]}`)}"/></g>`;
  }).join('');
  const refs = [
    { v: 25, label: '25 %: tope a mitad' },
    { v: 10, label: '10 %: tope al salir' },
  ];
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Peso del toque dentro de cada era en su primera visita, perfil base">
    ${[0, 25, 50, 75, 100].map((v) => `<line class="grid" x1="${L}" x2="${L + iw}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v} %</text>`).join('')}
    ${[0, 0.25, 0.5, 0.75, 1].map((f) => `<text class="tick" x="${x(f)}" y="${T + ih + 18}" text-anchor="middle">${Math.round(f * 100)} %</text>`).join('')}
    ${refs.map((r) => `<line class="reference dashed" x1="${L}" x2="${L + iw}" y1="${y(r.v)}" y2="${y(r.v)}"/><text class="tick" x="${L + iw + 6}" y="${y(r.v) + 4}">${r.label}</text>`).join('')}
    <line class="axis" x1="${L}" x2="${L + iw}" y1="${T + ih}" y2="${T + ih}"/>
    <text class="axis-title" x="${L}" y="${T - 14}">Peso del toque (% del ingreso de la era)</text>
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">fracción de la primera visita a la era</text>
    ${lines}
  </svg>`;
}

/** Era más lejana abierta por un universo (la que lo colorea en el gráfico 3). */
function endingEra(u: SimReport['universes'][number]): EraId {
  return [...ERA_IDS].reverse().find((era) => u.eraReachedAt[era] !== undefined) ?? ERA_IDS[0];
}

/** 3. Duración de cada universo, coloreado por la era donde terminó. */
function universeDurationChart(base: SimReport): string {
  const us = playedUniverses(base).map((u) => ({
    seconds: (u.endedAt ?? base.totalSeconds) - u.startedAt,
    era: endingEra(u),
  }));
  const L = 48,
    R = 72,
    T = 8,
    B = 40,
    ROW = 30,
    BAR = 18;
  const iw = WIDTH - L - R;
  const H = T + us.length * ROW + B;
  const xs = ticks(Math.max(...us.map((u) => u.seconds), 1) / 3600);
  const xMax = xs[xs.length - 1];
  const x = (s: number) => L + (s / 3600 / xMax) * iw;
  const rows = us
    .map((u, i) => {
      const yBar = T + i * ROW + (ROW - BAR) / 2;
      const textY = yBar + BAR / 2 + 4;
      const slot = ERA_IDS.indexOf(u.era) + 1;
      const w = Math.max(1, x(u.seconds) - L);
      const label = `Universo ${i + 1} · terminó en la era ${ERA_NAMES[u.era]}`;
      return `<g class="row"><text class="row-label" x="${L - 8}" y="${textY}" text-anchor="end">U${i + 1}</text><path class="bar" d="${barPath(L, yBar, w, BAR)}" style="fill: var(--series-${slot})"/><text class="value" x="${L + w + 6}" y="${textY}">${fixed(u.seconds / 60, 0)} min</text><rect class="hit" x="${L}" y="${T + i * ROW}" width="${iw + R}" height="${ROW}" tabindex="0" data-value="${fixed(u.seconds / 60, 0)} min" data-label="${esc(label)}"/></g>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Duración de cada universo coloreada por la era donde terminó, perfil base">
    ${xs.map((h) => `<line class="grid" x1="${x(h * 3600)}" x2="${x(h * 3600)}" y1="${T}" y2="${H - B}"/><text class="tick" x="${x(h * 3600)}" y="${H - B + 18}" text-anchor="middle">${h}</text>`).join('')}
    ${rows}
    <line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/>
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas de duración del universo</text>
  </svg>`;
}

/** 4. Línea de tiempo de novedades con los tres mayores huecos marcados. */
function noveltyTimeline(base: SimReport): string {
  const end = base.finalAt ?? base.totalSeconds;
  const L = 24,
    R = 24,
    T = 92,
    STRIP = 44,
    H = 186;
  const iw = WIDTH - L - R;
  const xs = ticks(end / 3600);
  const xMax = xs[xs.length - 1];
  const x = (s: number) => L + (s / 3600 / xMax) * iw;
  const gaps = longestNoveltyGaps(base, NOVELTY_GAPS_SHOWN);
  const marks = base.noveltyAt
    .filter((t) => t <= end)
    .map((t) => `<line class="novelty" x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${T + STRIP}"/>`)
    .join('');
  const bands = gaps
    .map((gap) => {
      const gx0 = x(gap.from);
      const gx1 = x(gap.from + gap.seconds);
      return `<rect class="gap" x="${gx0}" y="${T}" width="${Math.max(1, gx1 - gx0)}" height="${STRIP}"/>`;
    })
    .join('\n    ');
  // Cada hueco lleva su corchete a una altura distinta para que las etiquetas no se pisen.
  const placed = gaps.map((gap, i) => {
    const gx0 = x(gap.from);
    const gx1 = x(gap.from + gap.seconds);
    const mid = (gx0 + gx1) / 2;
    const anchor = mid < L + 110 ? 'start' : mid > L + iw - 110 ? 'end' : 'middle';
    const labelX = anchor === 'start' ? gx0 : anchor === 'end' ? gx1 : mid;
    const by = T - 14 - 22 * i;
    const detail = `desde las ${fixed(gap.from / 3600, 2)} h hasta las ${fixed((gap.from + gap.seconds) / 3600, 2)} h`;
    const lines = `<rect class="hit" x="${gx0}" y="${T - 4}" width="${Math.max(HIT_MIN, gx1 - gx0)}" height="${STRIP + 8}" tabindex="0" data-value="${fixed(gap.seconds / 60, 0)} min sin novedad" data-label="${esc(detail)}"/>
    <line class="axis" x1="${gx0}" x2="${gx0}" y1="${by}" y2="${T}"/><line class="axis" x1="${gx1}" x2="${gx1}" y1="${by}" y2="${T}"/>
    <line class="axis" x1="${gx0}" x2="${gx1}" y1="${by}" y2="${by}"/>`;
    // El texto va con un halo del color de la tarjeta y después de todas las líneas: la pata de
    // un corchete más alto atraviesa la etiqueta de uno más bajo y, sin halo, la tacha.
    const label = `<text class="value halo" x="${labelX}" y="${by - 6}" text-anchor="${anchor}">${i + 1}.º hueco: ${fixed(gap.seconds / 60, 0)} min${i === 0 ? ` (objetivo ≤ ${BALANCE_TARGETS.noveltyGapMinutes[1]})` : ''}</text>`;
    return { lines, label };
  });
  const brackets = [...placed.map((p) => p.lines), ...placed.map((p) => p.label)].join('\n    ');
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Línea de tiempo de novedades del perfil base con los tres mayores huecos marcados">
    <rect class="strip" x="${L}" y="${T}" width="${x(end) - L}" height="${STRIP}"/>
    ${bands}
    ${marks}
    ${brackets}
    ${xs.map((h) => `<text class="tick" x="${x(h * 3600)}" y="${T + STRIP + 18}" text-anchor="middle">${h}</text>`).join('')}
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas de juego (cada raya es una novedad: mejora, era, proyecto o crunch)</text>
  </svg>`;
}

export interface CatchVariant {
  policy: string;
  finalHours: number | null;
}

const CATCH_NAMES: Record<string, string> = {
  'catch 1 of 2 (guard)': 'Caza 1 de cada 2 (la guarda)',
  'catch all': 'Caza todos',
  'catch all + max frequency': 'Caza todos + frecuencia máxima',
};

/** Barras horizontales simples: una por fila, con banda de objetivo opcional. */
function simpleBars(
  rows: { name: string; value: number | null; text: string; detail: string }[],
  opts: { L: number; unit: string; aria: string; band?: readonly [number, number]; axis: string },
): string {
  const { L } = opts;
  const R = 64,
    T = 28,
    B = 40,
    ROW = rows.length > 8 ? 22 : 32,
    BAR = rows.length > 8 ? 12 : 18;
  const iw = WIDTH - L - R;
  const H = T + rows.length * ROW + B;
  const xs = ticks(Math.max(opts.band?.[1] ?? 0, ...rows.map((r) => r.value ?? 0)));
  const xMax = xs[xs.length - 1];
  const x = (v: number) => L + (v / xMax) * iw;
  const body = rows
    .map((r, i) => {
      const yBar = T + i * ROW + (ROW - BAR) / 2;
      const textY = yBar + BAR / 2 + 4;
      const name = `<text class="row-label" x="${L - 8}" y="${textY}" text-anchor="end">${esc(r.name)}</text>`;
      const hit = `<rect class="hit" x="0" y="${T + i * ROW}" width="${WIDTH}" height="${ROW}" tabindex="0" data-value="${esc(r.text)}" data-label="${esc(r.detail)}"/>`;
      if (r.value === null) {
        return `<g class="row">${name}<text class="tick" x="${L + 4}" y="${textY}">${esc(r.text)}</text>${hit}</g>`;
      }
      const w = Math.max(1, x(r.value) - L);
      return `<g class="row">${name}<path class="bar" d="${barPath(L, yBar, w, BAR)}"/><text class="value" x="${L + w + 6}" y="${textY}">${esc(r.text)}</text>${hit}</g>`;
    })
    .join('');
  const band = opts.band;
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="${esc(opts.aria)}">
    ${xs.map((v) => `<line class="grid" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${T + rows.length * ROW}"/><text class="tick" x="${x(v)}" y="${T + rows.length * ROW + 16}" text-anchor="middle">${v}</text>`).join('')}
    ${band ? `<rect class="band" x="${x(band[0])}" y="${T}" width="${x(band[1]) - x(band[0])}" height="${rows.length * ROW}"/><text class="tick" x="${(x(band[0]) + x(band[1])) / 2}" y="${T - 8}" text-anchor="middle">objetivo ${band[0]}–${band[1]} ${opts.unit}</text>` : ''}
    ${body}
    <line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${T + rows.length * ROW}"/>
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">${esc(opts.axis)}</text>
  </svg>`;
}

/** 5a. Final según cuántos fenómenos caza el jugador. */
function huntChart(variants: readonly CatchVariant[]): string {
  return simpleBars(
    variants.map((v) => ({
      name: CATCH_NAMES[v.policy] ?? v.policy,
      value: v.finalHours,
      text: v.finalHours === null ? 'no llega al final' : `${fixed(v.finalHours, 2)} h`,
      detail: CATCH_NAMES[v.policy] ?? v.policy,
    })),
    {
      L: 190,
      unit: 'h',
      aria: 'Horas hasta la primera célula según cuántos fenómenos caza el jugador, perfil base',
      band: BALANCE_TARGETS.finalHours,
      axis: 'horas hasta la primera célula',
    },
  );
}

/** 5b. Días reales hasta el final con sesiones de 1 h activa + 8 h cerrada. */
function sessionsChart(sessionResults: readonly BalanceResult[]): string {
  const rows = sessionResults
    .map((r) => ({
      name: r.name,
      days: r.report.finalAt === null ? null : r.report.finalAt / 86400,
    }))
    .sort((a, b) => byHours(a.days, b.days));
  return simpleBars(
    rows.map((r) => ({
      name: r.name,
      value: r.days,
      text: r.days === null ? 'no llega al final' : `${fixed(r.days, 1)} días`,
      detail: `${r.name} · 1 h activa + 8 h con la app cerrada`,
    })),
    {
      L: 190,
      unit: 'días',
      aria: 'Días reales hasta la primera célula con sesiones de 1 h activa y 8 h cerrada, por perfil',
      axis: 'días reales hasta la primera célula',
    },
  );
}

const STYLE = `
.viz-root { color-scheme: light; --surface-1: #ffffff; --page: #f9f9f9; --text-primary: #191919;
  --text-secondary: #666666; --grid: #e7e7e7; --axis: #c2c2c2;
  --series-1: #257de0; --series-2: #f47230; --series-3: #00b894; --series-4: #f2a600;
  --series-5: #ee7fac; --series-6: #008a17; --series-7: #6a4ce2;
  --on-series-5: #0b0b0b; --on-series-6: #ffffff; --on-series-7: #ffffff;
  --on-series-1: #ffffff; --on-series-2: #ffffff; --on-series-3: #ffffff; --on-series-4: #0b0b0b; }
@media (prefers-color-scheme: dark) { :root:where(:not([data-theme="light"])) .viz-root { color-scheme: dark;
  --surface-1: #191919; --page: #0b0b0b; --text-primary: #efefef; --text-secondary: #9c9c9c;
  --grid: #303030; --axis: #474747; --series-1: #338ced; --series-2: #e76624; --series-3: #00a888;
  --series-4: #d28e05; --on-series-4: #ffffff; --series-5: #e24d8b; --series-6: #0aac23; --series-7: #9887ef;
  --on-series-5: #ffffff; --on-series-7: #0b0b0b; } }
:root[data-theme="dark"] .viz-root { color-scheme: dark; --surface-1: #191919; --page: #0b0b0b;
  --text-primary: #efefef; --text-secondary: #9c9c9c; --grid: #303030; --axis: #474747;
  --series-1: #338ced; --series-2: #e76624; --series-3: #00a888; --series-4: #d28e05; --on-series-4: #ffffff;
  --series-5: #e24d8b; --series-6: #0aac23; --series-7: #9887ef;
  --on-series-5: #ffffff; --on-series-7: #0b0b0b; }
body { margin: 0; }
.viz-root { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--text-primary);
  background: var(--page); padding: 24px; min-height: 100vh; box-sizing: border-box; display: block; }
.viz-root > * { max-width: 720px; margin-inline: auto; }
section { background: var(--surface-1); border-radius: 12px; padding: 16px 20px; margin-bottom: 20px;
  overflow-x: auto; }
h1 { font-size: 22px; } h2 { font-size: 16px; margin: 0 0 4px; }
p.sub { color: var(--text-secondary); margin: 0 0 12px; font-size: 13px; }
section > svg { width: 100%; height: auto; display: block; overflow: visible; }
.legend svg { width: 12px; height: 12px; flex: none; }
.grid { stroke: var(--grid); stroke-width: 1; } .axis, .reference { stroke: var(--axis); stroke-width: 1; }
.tick, .axis-title, .row-label { fill: var(--text-secondary); font-size: 12px; font-variant-numeric: tabular-nums; }
.value { fill: var(--text-primary); font-size: 12px; } .halo { paint-order: stroke; stroke: var(--surface-1); stroke-width: 4px; stroke-linejoin: round; } .inside { font-size: 12px; font-weight: 600; pointer-events: none; }
.line { fill: none; stroke: var(--series-1); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.dot, .hover-dot { fill: var(--series-1); stroke: var(--surface-1); stroke-width: 2; }
.dot, .seg, .bar, .line { pointer-events: none; }
.hover-dot, .crosshair { visibility: hidden; pointer-events: none; } .crosshair { stroke: var(--axis); stroke-width: 1; }
.hit, .dot-hit { fill: transparent; outline: none; } .bar { fill: var(--series-1); }
.row:has(.hit:hover, .hit:focus) .bar, .seg-g:has(.hit:hover, .hit:focus) .seg { opacity: 0.8; }
.crunch:has(.dot-hit:hover, .dot-hit:focus) .dot { r: 6; }
.hit:focus-visible, .dot-hit:focus-visible { stroke: var(--text-primary); stroke-width: 1.5; }
.row:has(.hit:hover, .hit:focus) .row-label { fill: var(--text-primary); }
.legend { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; }
.legend span { display: inline-flex; gap: 6px; align-items: center; }
table { border-collapse: collapse; width: 100%; font-size: 13px; font-variant-numeric: tabular-nums; }
th, td { text-align: right; padding: 4px 8px; border-bottom: 1px solid var(--grid); }
th:first-child { text-align: left; } thead th { color: var(--text-secondary); font-weight: 600; }
#tip { position: absolute; background: var(--surface-1); color: var(--text-primary); border: 1px solid var(--grid);
  border-radius: 8px; padding: 6px 10px; font-size: 12px; pointer-events: none; display: flex; flex-direction: column; }
#tip[hidden] { display: none; }
#tip strong { font-size: 14px; } #tip span { color: var(--text-secondary); }
.band { fill: var(--axis); opacity: 0.5; } .reference.dashed { stroke-dasharray: 4 3; }
.curve { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; pointer-events: none; }
.line-hit { fill: none; stroke: transparent; stroke-width: 14; pointer-events: stroke; outline: none; }
.row:has(.line-hit:hover, .line-hit:focus) .curve { stroke-width: 3.5; }
.strip { fill: var(--grid); opacity: 0.5; } .gap { fill: var(--series-2); opacity: 0.35; }
.novelty { stroke: var(--text-secondary); stroke-width: 1; }
.failures { color: var(--text-primary); } .failures li { margin: 2px 0; }`;

/**
 * Redondea a 1 decimal los números de los atributos geométricos del SVG: diffs más chicos y
 * estables entre corridas. No toca `data-series` (necesita más precisión para el crosshair).
 */
function roundCoordinates(html: string): string {
  return html.replace(
    /\b(x|y|x1|x2|y1|y2|cx|cy|width|height|d)="([^"]*)"/g,
    (_, attr: string, value: string) =>
      `${attr}="${value.replace(/-?\d+\.\d+/g, (n) => String(+Number(n).toFixed(1)))}"`,
  );
}

const SCRIPT = `
const tip = document.getElementById('tip');
function showAt(x, y, value, label) {
  const v = document.createElement('strong'); v.textContent = value;
  const l = document.createElement('span'); l.textContent = label;
  tip.replaceChildren(v, l); tip.hidden = false;
  tip.style.left = (x + 12 + window.scrollX) + 'px'; tip.style.top = (y + 12 + window.scrollY) + 'px';
}
function hide() { tip.hidden = true; }
document.querySelectorAll('[data-value]').forEach((el) => {
  el.addEventListener('pointermove', (e) => showAt(e.clientX, e.clientY, el.dataset.value, el.dataset.label));
  el.addEventListener('pointerleave', hide);
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); showAt(r.right, r.top, el.dataset.value, el.dataset.label); });
  el.addEventListener('blur', hide);
});
document.querySelectorAll('svg[data-series]').forEach((svg) => {
  const pts = JSON.parse(svg.dataset.series);
  // pts: escalones [hora de inicio, ✦ acumuladas]; el valor en una hora es el del último que empezó.
  const [L, iw, xMax, T, ih, yMax, hEnd] = JSON.parse(svg.dataset.frame);
  const hair = svg.querySelector('.crosshair'); const dot = svg.querySelector('.hover-dot');
  const off = () => { hair.style.visibility = 'hidden'; dot.style.visibility = 'hidden'; };
  // Un solo manejador en el svg: pasar sobre un punto de crunch no apaga el crosshair.
  svg.addEventListener('pointermove', (e) => {
    const box = svg.getBoundingClientRect();
    const scale = svg.viewBox.baseVal.width / box.width;
    const sx = (e.clientX - box.left) * scale; const sy = (e.clientY - box.top) * scale;
    const onMark = e.target.closest('[data-value]');
    if (!onMark && (sx < L || sx > L + iw || sy < T || sy > T + ih)) { off(); hide(); return; }
    const h = Math.min(hEnd, Math.max(0, ((sx - L) / iw) * xMax));
    let value = pts[0][1];
    for (const p of pts) if (p[0] <= h) value = p[1];
    const px = L + (h / xMax) * iw; const py = T + ih - (value / yMax) * ih;
    hair.setAttribute('x1', px); hair.setAttribute('x2', px); hair.style.visibility = 'visible';
    dot.setAttribute('cx', px); dot.setAttribute('cy', py); dot.style.visibility = 'visible';
    // Sobre un punto de crunch, el tooltip es el del punto (lo pone su propio manejador).
    if (!onMark) showAt(e.clientX, e.clientY, value.toLocaleString('es') + ' ✦', h.toFixed(2) + ' h');
  });
  svg.addEventListener('pointerleave', () => { off(); hide(); });
});`;

export function renderReportHtml(
  results: readonly BalanceResult[],
  failures: readonly string[],
  /** Fecha a mostrar; se omite por defecto para que regenerar sin cambios no deje diff. */
  generatedAt?: string,
  /** Métrica de pulso del primer universo del perfil base (ver `pulse.ts`). */
  pulse: readonly PulseMetric[] = [],
  /** Final con cada política de caza y resultados con sesiones (gráficos 5a y 5b). */
  pacing: { catches: readonly CatchVariant[]; sessions: readonly BalanceResult[] } = {
    catches: [],
    sessions: [],
  },
): string {
  const noBaseline = pulse.filter((m) => m.baselineInterval === null).length;
  const base = results.find((r) => r.name === 'base');
  if (!base) throw new Error('missing base profile');
  const status =
    failures.length === 0
      ? '<p>Todos los objetivos se cumplen.</p>'
      : `<ul class="failures">${failures.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`;
  return roundCoordinates(`<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cosmogenesis — reporte de balance</title><style>${STYLE}</style></head>
<body><main class="viz-root">
<h1>Reporte de balance</h1>
<p class="sub">Jugador simulado (estrategia codiciosa, crunch al pico de Singularidades por hora).${generatedAt ? ` Generado ${esc(generatedAt)}.` : ''}</p>
<section><h2>Objetivos</h2>${status}</section>
<section><h2>Singularidades acumuladas · perfil base</h2><p class="sub">Cada punto es un Big Crunch. ${esc(profileStatus(base.report))}.</p>${singularitiesChart(base.report)}</section>
<section><h2>Horas hasta la primera célula por perfil de constantes</h2><p class="sub">Cada perfil lleva una constante a −3 o +3; el resto queda en 0.</p>${finalChart(results)}</section>
<section><h2>Tiempo en cada era por universo · perfil base</h2><p class="sub">Abrir Tierra viva no es terminar: el final del recorrido es la Primera célula.</p>${eraLegend()}${erasChart(base.report)}</section>
<section><h2>Apertura de las eras · perfil base</h2><p class="sub">${esc(noveltyText(base.report))} Cuenta como nuevo la primera vez de una mejora, una era o un proyecto, y cada Big Crunch.</p>${pacingTable(base.report)}</section>
<section><h2>Duración de cada era contra el objetivo · perfil base</h2><p class="sub">Escala relativa al objetivo de cada era; la banda gris es ±${Math.round(ERA_TOLERANCE * 100)} %. Cuenta desde que se abre la era por primera vez hasta que se abre la siguiente.</p>${eraDurationChart(base.report)}</section>
<section><h2>Peso del toque en la primera visita a cada era · perfil base</h2><p class="sub">Qué parte del ingreso viene del toque a lo largo de la primera visita a cada era (la primera vez que el jugador la juega, sin contar los universos siguientes). Tope: 25 % a la mitad y 10 % al salir.</p>${eraLegend()}${tapShareChart(base.report)}</section>
<section><h2>Duración de cada universo · perfil base</h2><p class="sub">El color es la era más lejana que abrió el universo antes de terminar.</p>${eraLegend()}${universeDurationChart(base.report)}</section>
<section><h2>Línea de tiempo de novedades · perfil base</h2><p class="sub">${esc(noveltyText(base.report))}</p>${noveltyTimeline(base.report)}</section>
<section><h2>Caza de fenómenos · perfil base</h2><p class="sub">Informativo: la guarda usa la política de uno de cada dos.</p>${pacing.catches.length === 0 ? '<p class="sub">Sin datos.</p>' : huntChart(pacing.catches)}</section>
<section><h2>Días reales con sesiones · todos los perfiles</h2><p class="sub">1 h activa + 8 h con la app cerrada, repetido. Informativo.</p>${pacing.sessions.length === 0 ? '<p class="sub">Sin datos.</p>' : sessionsChart(pacing.sessions)}</section>
<section><h2>Tabla por perfil</h2>${profilesTable(results)}</section>
<section><h2>Pulso de compras por umbral · perfil base, primer universo</h2><p class="sub">Cuántas compras del generador hacen falta, tras cruzar cada umbral, para que el intervalo entre compras deje de ser más de ${Math.round(PULSE_TOLERANCE * 100)} % más corto que el previo (fin de la ráfaga). Corrida aparte con dt = 1 s. ${noBaseline} umbrales sin línea base (no se juzgan).</p>${pulseChart(pulse)}${pulseTable(pulse)}</section>
<section><h2>Tabla por universo · perfil base</h2><p class="sub">El crunch real del simulador es el óptimo de su regla del pico (no el de un jugador): el objetivo de 1–2 h mide cuándo el crunch está disponible. La última columna es solo informativa.</p>${universesTable(base.report)}</section>
<div id="tip" hidden></div>
</main><script>${SCRIPT}</script></body></html>
`);
}
