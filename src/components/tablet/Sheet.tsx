import React from 'react';
import {Animated, Pressable, StyleSheet, View} from 'react-native';

import type {Theme} from '../../config/theme';
import {useThemedStyles} from '../../config/theme';
import {usePull} from '../../lib/usePull';

type Props = {
  height: number;
  /** What it stands on: the bottom bar, or the edge of the screen. */
  bottom: number;
  down: boolean;
  onDown: (down: boolean) => void;
  children: React.ReactNode;
};

/** A sheet across an upright tablet, which can be pulled down to see the map. */
export function Sheet({height, bottom, down, onDown, children}: Props) {
  const styles = useThemedStyles(createStyles);
  const {panHandlers, translateY} = usePull(onDown);
  return (
    <Animated.View style={[styles.sheet, {height, bottom, transform: [{translateY}]}]}>
      <View {...panHandlers}>
        <Pressable
          onPress={() => onDown(!down)}
          style={styles.handle}
          accessibilityRole="button"
          accessibilityLabel={down ? 'Show the list' : 'Show the map'}
          accessibilityState={{expanded: !down}}>
          <View style={styles.grip} />
        </Pressable>
      </View>
      {children}
    </Animated.View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      backgroundColor: theme.surface,
      borderTopWidth: 2.5,
      borderColor: theme.ink,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      overflow: 'hidden',
    },
    handle: {height: 44, marginBottom: -14, paddingTop: 10, alignItems: 'center'},
    grip: {width: 52, height: 5, borderRadius: 3, backgroundColor: theme.line},
  });
