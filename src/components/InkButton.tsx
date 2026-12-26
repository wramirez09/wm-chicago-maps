import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';

import {HIGHLIGHT, inked, ON_HIGHLIGHT, ROUNDED, type Theme, useThemedStyles} from '../config/theme';

type Props = {
  text: string;
  onPress: () => void;
  /** Yellow for the one main thing to do, or plain. */
  main?: boolean;
  disabled?: boolean;
  /** Takes an equal share of a row. */
  grow?: boolean;
  accessibilityRole?: 'button' | 'link';
};

/** A large outlined button. */
export function InkButton({text, onPress, main, disabled, grow, accessibilityRole = 'button'}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, main && styles.main, grow && styles.grow, disabled && styles.disabled]}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={text}
      accessibilityState={{disabled: Boolean(disabled)}}>
      <Text style={[styles.text, main && styles.mainText]}>{text}</Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      minHeight: 48,
      paddingHorizontal: 18,
      alignItems: 'center',
      justifyContent: 'center',
      ...inked(theme),
      borderRadius: 24,
    },
    main: {backgroundColor: HIGHLIGHT},
    grow: {flex: 1},
    disabled: {opacity: 0.45},
    text: {textAlign: 'center', ...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    mainText: {color: ON_HIGHLIGHT},
  });
