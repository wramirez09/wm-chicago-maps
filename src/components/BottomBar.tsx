import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {MAP_IMAGES} from '../config/map';
import {HIGHLIGHT, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';

/** Without the phone's own bottom inset, which the bar adds underneath. */
export const BOTTOM_BAR_HEIGHT = 62;

type Props = {
  timesOpen: boolean;
  onMap: () => void;
  onTimes: () => void;
};

/** The app's main places to be, along the bottom where a thumb reaches. */
export function BottomBar({timesOpen, onMap, onTimes}: Props) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const color = (active: boolean) => (active ? ON_HIGHLIGHT : theme.muted);
  return (
    <View style={[styles.bar, {paddingBottom: insets.bottom, height: BOTTOM_BAR_HEIGHT + insets.bottom}]}>
      <Tab text="Map" label="Map" active={!timesOpen} onPress={onMap}>
        <View style={[styles.pin, {borderColor: color(!timesOpen)}]}>
          <View style={[styles.pinDot, {backgroundColor: color(!timesOpen)}]} />
        </View>
      </Tab>
      <Tab text="Bus & train" label="Bus and train times" active={timesOpen} onPress={onTimes}>
        <Image source={MAP_IMAGES['vehicle-bus']} style={[styles.bus, {tintColor: color(timesOpen)}]} />
      </Tab>
    </View>
  );
}

type TabProps = {
  text: string;
  label: string;
  active: boolean;
  onPress: () => void;
  children: React.ReactNode;
};

function Tab({text, label, active, onPress, children}: TabProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      style={styles.tab}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{selected: active}}>
      <View style={[styles.pill, active && styles.pillActive]}>{children}</View>
      <Text style={[styles.text, active && styles.textActive]}>{text}</Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      flexDirection: 'row',
      paddingHorizontal: 8,
      backgroundColor: theme.surface,
      borderTopWidth: 2.5,
      borderTopColor: theme.ink,
    },
    tab: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2},
    pill: {
      width: 60,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 16,
      borderWidth: 2.5,
      borderColor: 'transparent',
    },
    pillActive: {backgroundColor: HIGHLIGHT, borderColor: theme.ink},
    text: {...ROUNDED, fontSize: 12, lineHeight: 16, fontWeight: '800', color: theme.muted},
    textActive: {color: theme.text},
    bus: {width: 20, height: 20},
    // A square with three round corners, turned so the sharp one points down.
    pin: {
      width: 16,
      height: 16,
      marginTop: -3,
      borderWidth: 2.5,
      borderRadius: 8,
      borderBottomRightRadius: 0,
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{rotate: '45deg'}],
    },
    pinDot: {width: 4, height: 4, borderRadius: 2},
  });
