import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';

import {inked, type Theme, useTheme, useThemedStyles, useToggleTheme} from '../config/theme';

/** Switches between the summer day and neon night looks, and shows what you'd get. */
export function ThemeButton() {
  const styles = useThemedStyles(createStyles);
  const night = useTheme().name === 'night';
  return (
    <Pressable
      testID="theme-button"
      onPress={useToggleTheme()}
      style={styles.button}
      accessibilityRole="switch"
      accessibilityState={{checked: night}}
      accessibilityLabel="Neon night theme">
      <Text style={styles.icon}>{night ? '☀️' : '🌙'}</Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    // The same size and shape as the locate button it sits above.
    button: {
      width: 48,
      height: 48,
      borderRadius: 24,
      ...inked(theme),
      alignItems: 'center',
      justifyContent: 'center',
    },
    icon: {fontSize: 20},
  });
