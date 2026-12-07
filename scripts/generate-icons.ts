/// <reference types="node" />
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  BACKGROUND_HEX,
  type Image,
  type Rgba,
  createImage,
  drawMonochrome,
  drawMotif,
  encodePng,
  rgba,
  upscaleOnCanvas,
} from './icon-art';

/** Escribe el ícono y el splash en assets/images y la hoja de aprobación. Uso: npm run icons */
const OUT_DIR = fileURLToPath(new URL('../assets/images/', import.meta.url));
const PREVIEW_PATH = fileURLToPath(
  new URL('../docs/superpowers/specs/prototipos/2026-12-07-icono-preview.png', import.meta.url),
);

const BACKGROUND = rgba(BACKGROUND_HEX);

/** Motivo base: 38 celdas de diámetro en una grilla de 40. */
const GRID = 40;
const RADIUS = 19;

const motif = drawMotif(GRID, RADIUS);
// Capas adaptativas: 1024 px = 108 dp. Con celdas de 15 px el motivo queda con 30 dp de radio,
// dentro de la zona segura de 33 dp que ninguna máscara de launcher recorta.
const ADAPTIVE_CELL = 15;
const foreground = upscaleOnCanvas(motif, ADAPTIVE_CELL, 1024);
const background = createImage(1024, 1024, BACKGROUND);
const monochrome = upscaleOnCanvas(drawMonochrome(GRID, RADIUS), ADAPTIVE_CELL, 1024);
// Sin máscara propia, el motivo puede ocupar más.
const icon = upscaleOnCanvas(motif, 22, 1024, BACKGROUND);
// 40 celdas en 160 dp (imageWidth en app.json): 4 dp por celda, entero en todas las densidades.
const splash = upscaleOnCanvas(motif, 16, GRID * 16);
const favicon = upscaleOnCanvas(drawMotif(48, 22), 1, 48, BACKGROUND);

const assets: [string, Image, boolean][] = [
  ['icon.png', icon, true],
  ['android-icon-foreground.png', foreground, false],
  ['android-icon-background.png', background, true],
  ['android-icon-monochrome.png', monochrome, false],
  ['splash-icon.png', splash, false],
  ['favicon.png', favicon, true],
];
for (const [name, image, opaque] of assets) {
  fs.writeFileSync(`${OUT_DIR}${name}`, encodePng(image, { opaque }));
}

// --- Hoja de aprobación ---

/** Compone `top` sobre `base` (misma medida). */
function over(base: Image, top: Image): Image {
  const out = createImage(base.width, base.height);
  for (let i = 0; i < out.data.length; i += 4) {
    const a = top.data[i + 3] / 255;
    for (let c = 0; c < 3; c++) out.data[i + c] = top.data[i + c] * a + base.data[i + c] * (1 - a);
    out.data[i + 3] = 255;
  }
  return out;
}

/** Cambia el color de lo opaco, como hace Android con el ícono temático. */
function tint(source: Image, color: Rgba): Image {
  const out = createImage(source.width, source.height);
  for (let i = 0; i < out.data.length; i += 4) {
    out.data.set([color[0], color[1], color[2], source.data[i + 3]], i);
  }
  return out;
}

/**
 * Dibuja en `sheet` el recorte central `crop` de `source`, reducido a `size` px (promedio de
 * área) y recortado por `inside`, con coordenadas de -1 a 1.
 */
function place(
  sheet: Image,
  source: Image,
  { x, y, size, crop }: { x: number; y: number; size: number; crop: number },
  inside: (u: number, v: number) => boolean = () => true,
): void {
  const samples = 4;
  const start = (source.width - crop) / 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      let alpha = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const fx = (px + (sx + 0.5) / samples) / size;
          const fy = (py + (sy + 0.5) / samples) / size;
          if (!inside(fx * 2 - 1, fy * 2 - 1)) continue;
          const i =
            (Math.floor(start + fy * crop) * source.width + Math.floor(start + fx * crop)) * 4;
          const a = source.data[i + 3] / 255;
          for (let c = 0; c < 3; c++) sum[c] += source.data[i + c] * a;
          alpha += a;
        }
      }
      const coverage = alpha / (samples * samples);
      const at = ((y + py) * sheet.width + (x + px)) * 4;
      for (let c = 0; c < 3; c++) {
        const color = alpha ? sum[c] / alpha : 0;
        sheet.data[at + c] = color * coverage + sheet.data[at + c] * (1 - coverage);
      }
    }
  }
}

const circle = (u: number, v: number) => u * u + v * v <= 1;
const squircle = (u: number, v: number) => u ** 4 + v ** 4 <= 1;

/** Lo que muestra el launcher: los 72 dp centrales de los 108. */
const VISIBLE = (1024 * 72) / 108;
const adaptive = over(background, foreground);
const themed = over(createImage(1024, 1024, rgba('#d9e2ff')), tint(monochrome, rgba('#1b2a5c')));
const themedDark = over(
  createImage(1024, 1024, rgba('#2b2f3d')),
  tint(monochrome, rgba('#c9d6ff')),
);

// Fila 1: círculo, squircle, temático claro y oscuro. Fila 2: icon.png, splash en una pantalla
// de 360 × 780 dp, y el tamaño chico (48 px reales y el mismo ampliado).
const sheet = createImage(1360, 1180, rgba('#787880'));
const row1 = { y: 40, size: 300, crop: VISIBLE };
place(sheet, adaptive, { ...row1, x: 32 }, circle);
place(sheet, adaptive, { ...row1, x: 364 }, squircle);
place(sheet, themed, { ...row1, x: 696 }, circle);
place(sheet, themedDark, { ...row1, x: 1028 }, circle);

place(sheet, icon, { x: 32, y: 380, size: 512, crop: 1024 });

const phone = createImage(360, 780, BACKGROUND);
place(phone, splash, { x: 100, y: 310, size: 160, crop: splash.width });
for (let y = 0; y < phone.height; y++) {
  sheet.data.set(
    phone.data.subarray(y * phone.width * 4, (y + 1) * phone.width * 4),
    ((380 + y) * sheet.width + 600) * 4,
  );
}

const small = createImage(48, 48, rgba('#787880'));
place(small, adaptive, { x: 0, y: 0, size: 48, crop: VISIBLE }, circle);
place(sheet, small, { x: 1024, y: 380, size: 48, crop: 48 });
place(sheet, small, { x: 1024, y: 460, size: 288, crop: 48 });
place(sheet, favicon, { x: 1096, y: 380, size: 48, crop: 48 });

fs.writeFileSync(PREVIEW_PATH, encodePng(sheet, { opaque: true }));

console.log(`${assets.length} imágenes en assets/images y la vista previa en ${PREVIEW_PATH}`);
