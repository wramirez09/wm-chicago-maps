import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';

import {inked, type Theme, useThemedStyles} from '../../config/theme';

type Props = {width: number; height?: number; onClose: () => void; closeLabel: string; children: React.ReactNode};

/** Something to finish before going back to the map, in the middle of a tablet. */
export function Dialog({width, height, onClose, closeLabel, children}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} />
      <View style={[styles.card, {width}, height !== undefined && {height}]}>{children}</View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    cover: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center'},
    scrim: {...StyleSheet.absoluteFill, backgroundColor: 'rgba(27, 20, 80, 0.5)'},
    card: {maxWidth: '94%', maxHeight: '90%', ...inked(theme, 5), borderRadius: 28, overflow: 'hidden'},
  });
