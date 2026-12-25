import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';

import {themed, useTheme} from '../theme/ThemeContext';

/** Switches between the day map and the neon night one, and shows what you'd get. */
export function ThemeButton() {
  const styles = useStyles();
  const {name, toggle} = useTheme();
  const neon = name === 'neon';
  return (
    <Pressable
      testID="theme-button"
      onPress={toggle}
      style={styles.button}
      accessibilityRole="switch"
      accessibilityState={{checked: neon}}
      accessibilityLabel="Neon night theme">
      <Text style={styles.icon}>{neon ? '☀️' : '🌙'}</Text>
    </Pressable>
  );
}

const useStyles = themed(colors =>
  StyleSheet.create({
    // The same size and shape as the locate button it sits above.
    button: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 8,
      shadowOffset: {width: 0, height: 2},
      elevation: 4,
    },
    icon: {fontSize: 20},
  }),
);
