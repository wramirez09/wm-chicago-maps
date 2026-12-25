import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {HIGHLIGHT, ON_HIGHLIGHT, ROUNDED, type Theme, useThemedStyles} from '../config/theme';

type Props = {
  options: readonly string[];
  chosen: readonly string[];
  onPress: (option: string) => void;
  /** One of these at a time, or any number. */
  role: 'radio' | 'checkbox';
};

/** Rounded choices that wrap, the chosen ones in yellow. */
export function Choices({options, chosen, onPress, role}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      {options.map(option => {
        const on = chosen.includes(option);
        return (
          <Pressable
            key={option}
            onPress={() => onPress(option)}
            style={[styles.choice, on && styles.on]}
            accessibilityRole={role}
            accessibilityLabel={option}
            accessibilityState={{checked: on}}>
            <Text style={[styles.text, on && styles.textOn]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
    choice: {
      minHeight: 44,
      paddingHorizontal: 14,
      justifyContent: 'center',
      borderRadius: 22,
      borderWidth: 2.5,
      borderColor: theme.fill,
      backgroundColor: theme.fill,
    },
    on: {backgroundColor: HIGHLIGHT, borderColor: theme.ink},
    text: {...ROUNDED, fontSize: 14, fontWeight: '800', color: theme.text},
    textOn: {color: ON_HIGHLIGHT},
  });
