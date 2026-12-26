import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {PinIcon, SpeechIcon, TicketIcon} from './tabIcons';
import {MAP_IMAGES} from '../config/map';
import {type Layout, RAIL} from '../lib/layout';
import {HIGHLIGHT, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';

/** Without the phone's own bottom inset, which the bar adds underneath. */
export const BOTTOM_BAR_HEIGHT = 62;

export type Tab = 'map' | 'times' | 'events' | 'reviews';

type Props = {tab: Tab; onTab: (tab: Tab) => void; layout?: Layout};

const TABS: {tab: Tab; text: string; label: string; icon: (color: string) => React.ReactNode}[] = [
  {tab: 'map', text: 'Map', label: 'Map', icon: color => <PinIcon color={color} />},
  {
    tab: 'times',
    text: 'Bus & train',
    label: 'Bus and train times',
    icon: color => <Image source={MAP_IMAGES['vehicle-bus']} style={[busIcon, {tintColor: color}]} />,
  },
  {tab: 'events', text: 'Events', label: 'Events', icon: color => <TicketIcon color={color} />},
  {tab: 'reviews', text: 'Reviews', label: 'Reviews', icon: color => <SpeechIcon color={color} />},
];

const busIcon = {width: 20, height: 20};

/**
 * The app's main places to be: along the bottom where a thumb reaches, or down
 * the side of a tablet on its side.
 */
export function BottomBar({tab: current, onTab, layout = 'phone'}: Props) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const rail = layout === 'landscape';
  return (
    <View
      style={
        rail
          ? [styles.rail, {paddingTop: insets.top + 20}]
          : [
              styles.bar,
              layout === 'portrait' && styles.centered,
              // A tablet's inset is small enough to centre the tabs in the whole bar.
              {
                paddingBottom: layout === 'portrait' ? 0 : insets.bottom,
                height: BOTTOM_BAR_HEIGHT + insets.bottom,
              },
            ]
      }>
      {TABS.map(({tab, text, label, icon}) => {
        const active = tab === current;
        return (
          <Pressable
            key={tab}
            onPress={() => onTab(tab)}
            style={rail ? styles.railTab : styles.tab}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{selected: active}}>
            <View style={[styles.pill, active && styles.pillActive]}>
              {icon(active ? ON_HIGHLIGHT : theme.muted)}
            </View>
            <Text style={[styles.text, active && styles.textActive]}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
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
    centered: {paddingHorizontal: 130},
    rail: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: RAIL,
      alignItems: 'center',
      gap: 18,
      backgroundColor: theme.surface,
      borderRightWidth: 2.5,
      borderRightColor: theme.ink,
    },
    railTab: {width: 84, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 3},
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
  });
