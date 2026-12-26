import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {
  LAYER_ACCENT,
  LAYER_CHIPS,
  LAYER_LABEL,
  LAYER_NOTE,
  type LayerKey,
  type LayerVisibility,
} from '../config/layers';
import {
  HIGHLIGHT,
  inked,
  ON_HIGHLIGHT,
  ROUNDED,
  type Theme,
  useTheme,
  useThemedStyles,
  useToggleTheme,
} from '../config/theme';

type Props = {
  visibility: LayerVisibility;
  onToggle: (key: LayerKey) => void;
  tilted: boolean;
  onToggleTilt: () => void;
  onClose: () => void;
  /** A card under its button on a tablet, not a sheet above the bottom bar. */
  floating?: boolean;
};

/** How the map looks and what it shows, in one panel above the bottom bar. */
export function LayersPanel({visibility, onToggle, tilted, onToggleTilt, onClose, floating}: Props) {
  const styles = useThemedStyles(createStyles);
  const night = useTheme().name === 'night';
  const toggleTheme = useToggleTheme();
  return (
    <View style={[styles.panel, floating && styles.floating]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Map layers
        </Text>
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close map layers">
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
        <Choice options={['Summer day', 'Neon night']} second={night} onSwitch={toggleTheme} />
        <Choice options={['Flat', '3D']} second={tilted} onSwitch={onToggleTilt} />
        <View>
          {LAYER_CHIPS.map(key => {
            const on = visibility[key];
            return (
              <Pressable
                key={key}
                onPress={() => onToggle(key)}
                style={styles.row}
                accessibilityRole="switch"
                accessibilityState={{checked: on}}
                accessibilityLabel={LAYER_LABEL[key]}>
                <View style={[styles.dot, {backgroundColor: LAYER_ACCENT[key]}]} />
                <View style={styles.words}>
                  <Text style={styles.label}>{LAYER_LABEL[key]}</Text>
                  <Text style={styles.note}>{LAYER_NOTE[key]}</Text>
                </View>
                <View style={[styles.box, on && styles.boxOn]}>
                  {on ? <Text style={styles.tick}>✓</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

type ChoiceProps = {
  options: readonly [string, string];
  /** Whether the second option is the one in use. */
  second: boolean;
  onSwitch: () => void;
};

/** Two options side by side, one of them always in use. */
function Choice({options, second, onSwitch}: ChoiceProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.choice} accessibilityRole="radiogroup">
      {options.map((option, index) => {
        const active = second === (index === 1);
        return (
          <Pressable
            key={option}
            onPress={active ? undefined : onSwitch}
            style={[styles.option, active && styles.optionActive]}
            accessibilityRole="radio"
            accessibilityLabel={option}
            accessibilityState={{checked: active}}>
            <Text style={[styles.optionText, active && styles.optionTextActive]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Two stacked sheets, drawn with Views so it needs no icon font or asset. */
function LayersIcon() {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.icon}>
      <View style={[styles.sheet, styles.sheetUnder]} />
      <View style={[styles.sheet, styles.sheetTop]} />
    </View>
  );
}

/** Opens and closes the panel, from beside the search field. */
export function LayersButton({open, onPress}: {open: boolean; onPress: () => void}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      testID="layers-button"
      onPress={onPress}
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel="Map layers"
      accessibilityState={{expanded: open}}>
      <LayersIcon />
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      // As tall as the search field it sits beside.
      width: 44,
      height: 44,
      borderRadius: 22,
      ...inked(theme),
      alignItems: 'center',
      justifyContent: 'center',
    },
    icon: {width: 22, height: 20, alignItems: 'center'},
    sheet: {
      position: 'absolute',
      width: 15,
      height: 15,
      borderWidth: 2.5,
      borderColor: theme.link,
      borderRadius: 2,
      transform: [{scaleY: 0.6}, {rotate: '45deg'}],
    },
    sheetTop: {top: -1, backgroundColor: theme.surface},
    sheetUnder: {top: 5},
    panel: {
      flexShrink: 1,
      backgroundColor: theme.surface,
      borderWidth: 2.5,
      borderBottomWidth: 0,
      borderColor: theme.ink,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingTop: 14,
    },
    floating: {...inked(theme, 5), borderRadius: 26, paddingBottom: 8},
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    title: {...ROUNDED, fontSize: 22, fontWeight: '800', color: theme.text},
    close: {...ROUNDED, fontSize: 18, color: theme.muted, paddingHorizontal: 4},
    scroll: {flexGrow: 0},
    content: {paddingHorizontal: 16, paddingBottom: 8, gap: 10},
    choice: {flexDirection: 'row', gap: 8},
    option: {
      flex: 1,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 20,
      borderWidth: 2.5,
      borderColor: theme.fill,
      backgroundColor: theme.fill,
    },
    optionActive: {backgroundColor: HIGHLIGHT, borderColor: theme.ink},
    optionText: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    optionTextActive: {color: ON_HIGHLIGHT},
    row: {flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50},
    dot: {width: 16, height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: theme.ink},
    words: {flex: 1},
    note: {...ROUNDED, fontSize: 13, fontWeight: '600', color: theme.muted},
    label: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    box: {
      width: 26,
      height: 26,
      borderRadius: 8,
      borderWidth: 2.5,
      borderColor: theme.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxOn: {backgroundColor: theme.action, borderColor: theme.action},
    tick: {...ROUNDED, fontSize: 15, lineHeight: 19, fontWeight: '900', color: theme.onAction},
  });
