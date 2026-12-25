import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {
  LAYER_ACCENT,
  LAYER_CHIPS,
  LAYER_LABEL,
  type LayerKey,
  type LayerVisibility,
} from '../config/layers';
import {inked, ROUNDED, type Theme, useThemedStyles} from '../config/theme';

type Props = {
  visibility: LayerVisibility;
  onToggle: (key: LayerKey) => void;
};

export function LayerToggle({visibility, onToggle}: Props) {
  const styles = useThemedStyles(createStyles);
  // One scrolling row rather than a wrapping block: with a dozen layers, the
  // wrapped chips grew to three rows and covered the top third of the map.
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled">
      {LAYER_CHIPS.map(key => {
        const on = visibility[key];
        // Built out here rather than inline: the swatch colour is data, and the
        // no-inline-styles lint rule can't tell those apart.
        const dotStyle = {
          backgroundColor: on ? LAYER_ACCENT[key] : 'transparent',
          borderColor: LAYER_ACCENT[key],
        };
        return (
          <Pressable
            key={key}
            onPress={() => onToggle(key)}
            style={styles.chip}
            accessibilityRole="switch"
            accessibilityState={{checked: on}}
            accessibilityLabel={LAYER_LABEL[key]}>
            <View style={[styles.dot, dotStyle]} />
            <Text style={[styles.label, on && styles.labelOn]}>
              {LAYER_LABEL[key]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    // Vertical padding so the chips' shadows are not clipped by the scroll view.
    row: {flexDirection: 'row', gap: 8, paddingTop: 4, paddingBottom: 6, paddingRight: 8},
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      ...inked(theme, 3),
      borderRadius: 17,
      paddingVertical: 5,
      paddingHorizontal: 11,
    },
    dot: {width: 11, height: 11, borderRadius: 6, borderWidth: 2.5},
    label: {...ROUNDED, fontSize: 13, color: theme.muted, fontWeight: '700'},
    labelOn: {color: theme.text, fontWeight: '800'},
  });
