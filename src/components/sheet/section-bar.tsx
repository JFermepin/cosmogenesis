import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PixelIcon } from '@/components/pixel-icon';
import { TAB_ICONS } from '@/components/tab-icons';
import { colors, radius, spacing, type } from '@/theme';
import { useTutorialAnchor } from '@/tutorial/use-tutorial-anchor';
import { SHEET_SECTIONS, type SheetSection } from './sheet-model';

const ICONS = {
  generate: TAB_ICONS.index,
  upgrades: TAB_ICONS.upgrades,
  constants: TAB_ICONS.constants,
  journal: TAB_ICONS.journal,
} as const satisfies Record<SheetSection, readonly string[]>;

const LABELS = {
  generate: 'tabs.generate',
  upgrades: 'tabs.upgrades',
  constants: 'tabs.constants',
  journal: 'tabs.journal',
} as const satisfies Record<SheetSection, string>;

/** Etiqueta de accesibilidad cuando la sección tiene su punto (solo Constantes y Mejoras lo usan). */
const READY_A11Y = {
  generate: 'tabs.generate',
  upgrades: 'tabs.upgradesReadyA11y',
  constants: 'tabs.constantsReadyA11y',
  journal: 'tabs.journal',
} as const satisfies Record<SheetSection, string>;

interface SectionBarProps {
  selected: SheetSection;
  onSelect: (section: SheetSection) => void;
  /** Puntos de aviso: Constantes (el Big Crunch alcanza para comprar algo), Mejoras (hay una pagable). */
  badges: Partial<Record<SheetSection, boolean>>;
}

/** Las 4 secciones de la hoja, siempre visibles (48 dp de alto, 8 dp entre botones). */
export function SectionBar({ selected, onSelect, badges }: SectionBarProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar} accessibilityRole="tablist" accessibilityLabel={t('sheet.sections')}>
      {SHEET_SECTIONS.map((section) => (
        <SectionButton
          key={section}
          section={section}
          selected={section === selected}
          onSelect={onSelect}
          badge={badges[section] === true}
        />
      ))}
    </View>
  );
}

/** Pasos del tutorial que señalan una sección. */
const TUTORIAL_ANCHORS = { generate: 'section:generate', upgrades: 'section:upgrades' } as const;

function SectionButton({
  section,
  selected,
  onSelect,
  badge,
}: {
  section: SheetSection;
  selected: boolean;
  onSelect: (section: SheetSection) => void;
  badge: boolean;
}) {
  const { t } = useTranslation();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const { onLayout } = useTutorialAnchor(
    section === 'generate' || section === 'upgrades' ? TUTORIAL_ANCHORS[section] : null,
    ref,
  );
  // El inactivo usa el gris claro (contraste ≥ 5:1 sobre la hoja), no el tabInactive.
  const color = selected ? colors.number : colors.textMuted;
  return (
    <Pressable
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={badge ? t(READY_A11Y[section]) : t(LABELS[section])}
      onPress={() => onSelect(section)}
      style={({ pressed }) => [styles.button, selected && styles.active, pressed && styles.pressed]}
    >
      <View>
        <PixelIcon grid={ICONS[section]} color={color} size={22} />
        {badge && (
          <View
            testID={section === 'constants' ? 'crunch-dot' : `badge-${section}`}
            style={styles.dot}
          />
        )}
      </View>
      <Text style={[type.muted, styles.label, { color }]} numberOfLines={1}>
        {t(LABELS[section])}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  button: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    paddingVertical: spacing.xs,
  },
  active: { backgroundColor: colors.surfaceAlt },
  pressed: { opacity: 0.7 },
  label: { fontSize: 16, lineHeight: 18 },
  dot: {
    position: 'absolute',
    top: -3,
    right: -6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
    borderColor: colors.text,
    borderWidth: 1,
  },
});
