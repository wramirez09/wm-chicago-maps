import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {HIGHLIGHT, inked, ROUNDED, type Theme, useThemedStyles} from '../config/theme';

type Props = {destination: string; onBack: () => void};

/** Where a route starts and ends, in the search bar's place. */
export function RouteEnds({destination, onBack}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card}>
      <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
        <View style={styles.chevron} />
      </Pressable>
      <View style={styles.ends}>
        <View style={styles.end}>
          <View style={[styles.dot, styles.from]} />
          <Text style={[styles.text, styles.fromText]} numberOfLines={1}>
            Your location
          </Text>
        </View>
        <View style={styles.end}>
          <View style={[styles.dot, styles.to]} />
          <Text style={styles.text} numberOfLines={1}>
            {destination}
          </Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingRight: 14,
      ...inked(theme),
      borderRadius: 24,
    },
    back: {width: 48, height: 52, alignItems: 'center', justifyContent: 'center'},
    chevron: {
      width: 13,
      height: 13,
      marginLeft: 6,
      borderLeftWidth: 3,
      borderBottomWidth: 3,
      borderColor: theme.text,
      transform: [{rotate: '45deg'}],
    },
    ends: {flex: 1, gap: 4},
    end: {flexDirection: 'row', alignItems: 'center', gap: 9},
    dot: {width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: theme.ink},
    from: {backgroundColor: theme.action},
    to: {backgroundColor: HIGHLIGHT},
    text: {flex: 1, ...ROUNDED, fontSize: 16, lineHeight: 24, fontWeight: '800', color: theme.text},
    fromText: {fontSize: 15, fontWeight: '700', color: theme.muted},
  });
