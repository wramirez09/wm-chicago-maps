import React from 'react';
import {Linking, Pressable, StyleSheet, Text} from 'react-native';

import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import {type EventGroup, hasJamBase} from '../lib/events';

type Props = {
  events: readonly EventGroup[];
  /** Over the map, where it sits with the other small print. */
  small?: boolean;
};

/**
 * The credit JamBase asks for on every screen that shows its events, in its own
 * words and linked to its site: https://data.jambase.com/api/docs/attribution
 */
export function EventsCredit({events, small}: Props) {
  const styles = useThemedStyles(createStyles);
  if (!hasJamBase(events)) {
    return null;
  }
  return (
    <Pressable
      onPress={() => {
        Linking.openURL('https://www.jambase.com').catch(() => {});
      }}
      style={small ? styles.small : styles.credit}
      accessibilityRole="link"
      accessibilityLabel="Concert data by JamBase">
      <Text style={small ? styles.smallText : styles.text}>
        Concert data by <Text style={styles.name}>JamBase</Text>
      </Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    credit: {alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16},
    text: {...ROUNDED, fontSize: 12, lineHeight: 16, fontWeight: '600', color: theme.muted},
    small: {alignSelf: 'flex-start'},
    smallText: {...ROUNDED, fontSize: 10, lineHeight: 14, color: theme.textSoft},
    name: {textDecorationLine: 'underline'},
  });
