import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';

import type {RouteMode} from '../api/route';
import {MAP_IMAGES} from '../config/map';
import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';

export const ROUTE_MODES: {
  mode: RouteMode;
  image: number;
  label: string;
  accessibilityLabel: string;
}[] = [
  {mode: 'walk', image: MAP_IMAGES['mode-walk'], label: 'Walk', accessibilityLabel: 'Walking directions here'},
  {mode: 'transit', image: MAP_IMAGES['vehicle-train'], label: 'Transit', accessibilityLabel: 'Public transit directions here'},
  {mode: 'drive', image: MAP_IMAGES['mode-drive'], label: 'Drive', accessibilityLabel: 'Driving directions here'},
];

/** The ways to get to the selected place; picking one opens DirectionsSheet. */
export function DirectionsAction({onRequest}: {onRequest: (mode: RouteMode) => void}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.modes}>
      {ROUTE_MODES.map(({mode, image, label, accessibilityLabel}) => (
        <Pressable
          key={mode}
          onPress={() => onRequest(mode)}
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}>
          <Image source={image} style={styles.icon} />
          <Text style={styles.text} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    modes: {marginTop: 10, flexDirection: 'row', gap: 6},
    button: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingHorizontal: 4,
      borderRadius: 14,
      backgroundColor: theme.action,
    },
    icon: {width: 18, height: 18, tintColor: theme.onAction},
    text: {flexShrink: 1, ...ROUNDED, fontSize: 14, fontWeight: '700', color: theme.onAction},
  });
