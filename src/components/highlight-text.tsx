import type { StyleProp, TextStyle } from 'react-native';
import { Text } from 'react-native';
import { colors } from '@/theme';

const OPEN = '<hl>';
const CLOSE = '</hl>';

/** Parte un texto en tramos normales y resaltados (`<hl>…</hl>`). Sin anidar; una etiqueta sin cerrar se toma como texto. */
export function highlightParts(text: string): Array<{ text: string; hl: boolean }> {
  const parts: Array<{ text: string; hl: boolean }> = [];
  const push = (t: string, hl: boolean) => {
    if (t === '') return;
    const last = parts[parts.length - 1];
    if (last && last.hl === hl) last.text += t;
    else parts.push({ text: t, hl });
  };
  let rest = text;
  while (rest.length > 0) {
    const start = rest.indexOf(OPEN);
    if (start === -1) break;
    const end = rest.indexOf(CLOSE, start + OPEN.length);
    if (end === -1) break;
    push(rest.slice(0, start), false);
    push(rest.slice(start + OPEN.length, end), true);
    rest = rest.slice(end + CLOSE.length);
  }
  push(rest, false);
  return parts;
}

/** El texto sin las marcas, para etiquetas de accesibilidad. */
export function stripHighlight(text: string): string {
  return highlightParts(text)
    .map((p) => p.text)
    .join('');
}

/** `Text` con los tramos `hl` en `colors.number` (mismo tamaño). `style` es el del texto base. */
export function HighlightText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={style}>
      {highlightParts(text).map((p, i) =>
        p.hl ? (
          <Text key={i} style={{ color: colors.number }}>
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </Text>
  );
}
