import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';

type Props = {
  title: string;
  closeLabel: string;
  /** Left out where it has nothing to close back to. */
  onClose?: () => void;
  /** In a card on a tablet, whose edges and rounding are the card's own. */
  inset?: boolean;
  /** Stays at the bottom while the rest scrolls. */
  footer: React.ReactNode;
  children: React.ReactNode;
};

/** A full screen over the map and the bottom bar, or the inside of a card on a tablet. */
export function Page({title, closeLabel, onClose, inset, footer, children}: Props) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.page, inset ? styles.inset : {paddingTop: insets.top}]} accessibilityViewIsModal={!inset}>
      <View style={styles.header}>
        {onClose ? (
          <Pressable
            onPress={onClose}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        ) : (
          <View style={styles.close} />
        )}
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        <View style={styles.close} />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View style={[styles.footer, {paddingBottom: insets.bottom + 10}, inset && styles.footerInset]}>{footer}</View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    page: {...StyleSheet.absoluteFill, backgroundColor: theme.surface},
    inset: {paddingTop: 6, borderRadius: 25},
    footerInset: {paddingBottom: 16, borderBottomLeftRadius: 25, borderBottomRightRadius: 25},
    header: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8},
    close: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
    closeText: {...ROUNDED, fontSize: 20, fontWeight: '800', color: theme.text},
    title: {flex: 1, textAlign: 'center', ...ROUNDED, fontSize: 18, fontWeight: '800', color: theme.text},
    content: {padding: 16, gap: 18},
    footer: {
      paddingTop: 12,
      paddingHorizontal: 16,
      gap: 10,
      backgroundColor: theme.surface,
      borderTopWidth: 2.5,
      borderTopColor: theme.ink,
    },
  });
