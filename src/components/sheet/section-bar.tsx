import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PixelIcon } from '@/components/pixel-icon';
import { TAB_ICONS } from '@/components/tab-icons';
import { colors, radius, spacing, type } from '@/theme';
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

interface SectionBarProps {
  selected: SheetSection;
  onSelect: (section: SheetSection) => void;
  /** Punto sobre Constantes: el Big Crunch ya alcanza para comprar algo. */
  constantsBadge: boolean;
}

/** Las 4 secciones de la hoja, siempre visibles (48 dp de alto, 8 dp entre botones). */
export function SectionBar({ selected, onSelect, constantsBadge }: SectionBarProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar} accessibilityRole="tablist" accessibilityLabel={t('sheet.sections')}>
      {SHEET_SECTIONS.map((section) => {
        const active = section === selected;
        const badge = section === 'constants' && constantsBadge;
        // El inactivo usa el gris claro (contraste ≥ 5:1 sobre la hoja), no el tabInactive.
        const color = active ? colors.number : colors.textMuted;
        return (
          <Pressable
            key={section}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={badge ? t('tabs.constantsReadyA11y') : t(LABELS[section])}
            onPress={() => onSelect(section)}
            style={({ pressed }) => [
              styles.button,
              active && styles.active,
              pressed && styles.pressed,
            ]}
          >
            <View>
              <PixelIcon grid={ICONS[section]} color={color} size={22} />
              {badge && <View testID="crunch-dot" style={styles.dot} />}
            </View>
            <Text style={[type.muted, styles.label, { color }]} numberOfLines={1}>
              {t(LABELS[section])}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
