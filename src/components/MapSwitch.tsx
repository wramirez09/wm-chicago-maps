import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';

import {inked, ROUNDED, type Theme, useThemedStyles} from '../config/theme';

type Props = {
  testID: string;
  /** What is on or off; the face shows what a tap would give instead. */
  label: string;
  on: boolean;
  face: string;
  onPress: () => void;
};

/** A round on/off button over the map, matching the locate button. */
export function MapSwitch({testID, label, on, face, onPress}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={styles.button}
      accessibilityRole="switch"
      accessibilityState={{checked: on}}
      accessibilityLabel={label}>
      <Text style={styles.face}>{face}</Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      width: 48,
      height: 48,
      borderRadius: 24,
      ...inked(theme),
      alignItems: 'center',
      justifyContent: 'center',
    },
    face: {...ROUNDED, fontSize: 18, fontWeight: '800', color: theme.text},
  });
