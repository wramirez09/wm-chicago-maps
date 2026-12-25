import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import type {Tracked} from '../lib/tracking';
import {type LiveDetail, SelectionDetails} from './SelectionDetails';
import {themed, useTheme} from '../theme/ThemeContext';
import {themeAccent} from '../theme/palettes';

/** Whatever the user last tapped on the map, flattened for display. */
export type MapSelection = {
  title: string;
  subtitle: string;
  /** Swatch colour, so the card reads as belonging to the layer it came from. */
  accent: string;
  /** Extra facts, one per line — dock counts, licence type, address. */
  details?: string[];
  /** Where the feature is, so the card can offer directions to it. */
  coordinates?: [number, number];
  /** Which live feed to load for this feature, if any. */
  live?: LiveDetail;
  /** Buses or trains to show moving on the map while this is open. */
  tracked?: Tracked;
};

type Props = {
  selection: MapSelection;
  onDismiss: () => void;
  /** Rendered under the details — MapScreen supplies the directions action. */
  footer?: React.ReactNode;
};

export function FeatureCard({selection, onDismiss, footer}: Props) {
  const styles = useStyles();
  const {name} = useTheme();
  const swatch = {backgroundColor: themeAccent(name, selection.accent)};
  return (
    <View style={styles.card}>
      <View style={[styles.swatch, swatch]} />
      <View style={styles.text}>
        <Text style={styles.name}>{selection.title}</Text>
        {selection.subtitle ? (
          <Text style={styles.subtitle}>{selection.subtitle}</Text>
        ) : null}
        {selection.details?.map(line => (
          <Text key={line} style={styles.detail}>
            {line}
          </Text>
        ))}
        {selection.live ? <SelectionDetails detail={selection.live} /> : null}
        {footer}
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Dismiss">
        <Text style={styles.dismiss}>✕</Text>
      </Pressable>
    </View>
  );
}

const useStyles = themed(colors =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      // Top-aligned now that the card can grow; centred looked wrong once live
      // details pushed it to several lines.
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: 14,
      paddingVertical: 14,
      paddingHorizontal: 16,
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 12,
      shadowOffset: {width: 0, height: 4},
      elevation: 6,
    },
    swatch: {width: 6, alignSelf: 'stretch', borderRadius: 3},
    text: {flex: 1},
    name: {fontSize: 17, fontWeight: '600', color: colors.text},
    subtitle: {marginTop: 2, fontSize: 14, color: colors.muted},
    detail: {marginTop: 4, fontSize: 13, color: colors.textBody},
    dismiss: {fontSize: 18, color: colors.faint, paddingHorizontal: 4},
  }),
);
