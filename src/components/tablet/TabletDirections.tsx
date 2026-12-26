import React from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {ROUNDED, type Theme, useTheme, useThemedStyles} from '../../config/theme';
import {hasRide} from '../../lib/trip';
import {type DirectionsProps, headline, Modes, TripParts, TripWhen} from '../DirectionsSheet';
import {InkButton} from '../InkButton';
import {TripTimeline} from '../TripTimeline';
import {TurnList} from '../TurnList';

type Props = Omit<DirectionsProps, 'steps' | 'onSteps' | 'down' | 'onDown' | 'maxHeight' | 'onHeight'> & {
  /** Every step beside the trip in short, or under it. */
  columns: boolean;
};

/** Directions where there is room for the trip in short and every step at once. */
export function TabletDirections(props: Props) {
  const {destination, mode, route, askedAt, loading, error, columns, onClear, onStart} = props;
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const riding = route !== null && hasRide(route);
  const steps = !route ? null : riding ? (
    <TripTimeline route={route} destination={destination} />
  ) : (
    <TurnList lines={route.legs.flatMap(leg => leg.instructions)} destination={destination} />
  );
  return (
    <View style={[styles.fill, columns && styles.columns]}>
      <View style={columns ? styles.short : styles.fill}>
        <View style={styles.top}>
          <Pressable onPress={onClear} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
            <View style={styles.chevron} />
          </Pressable>
          <View style={styles.fill}>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
              {destination}
            </Text>
            <Text style={styles.from}>From your location</Text>
          </View>
        </View>
        <Modes {...props} />
        {loading ? <ActivityIndicator style={styles.loading} color={theme.muted} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {route && !riding && mode === 'transit' ? (
          <Text style={styles.note}>No bus or train gets you there sooner than walking.</Text>
        ) : null}
        {riding ? (
          <View style={styles.trip}>
            <TripWhen route={route} />
            {columns ? <TripParts route={route} /> : null}
          </View>
        ) : route ? (
          <Text style={styles.headline}>{headline(route, destination, askedAt)}</Text>
        ) : null}
        {columns ? (
          <View style={styles.fill} />
        ) : (
          <ScrollView style={styles.fill} contentContainerStyle={styles.steps} testID="route-steps">
            {steps}
          </ScrollView>
        )}
        {route ? (
          <View style={styles.footer}>
            <InkButton main grow text="Start" onPress={onStart} />
          </View>
        ) : null}
      </View>
      {columns ? (
        <ScrollView style={styles.fill} contentContainerStyle={styles.steps} testID="route-steps">
          {steps}
        </ScrollView>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: {flex: 1},
    columns: {flexDirection: 'row', gap: 28, paddingHorizontal: 24},
    short: {width: '46%'},
    top: {flexDirection: 'row', alignItems: 'center', paddingBottom: 14},
    back: {width: 44, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center'},
    chevron: {
      width: 13,
      height: 13,
      marginLeft: 6,
      borderLeftWidth: 3,
      borderBottomWidth: 3,
      borderColor: theme.text,
      transform: [{rotate: '45deg'}],
    },
    title: {...ROUNDED, fontSize: 24, lineHeight: 29, fontWeight: '800', color: theme.text},
    from: {...ROUNDED, fontSize: 14, lineHeight: 19, fontWeight: '700', color: theme.muted},
    loading: {paddingVertical: 24},
    error: {...ROUNDED, fontSize: 15, lineHeight: 21, color: theme.error},
    note: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '600', color: theme.muted, paddingBottom: 10},
    trip: {gap: 13, paddingBottom: 12},
    headline: {...ROUNDED, fontSize: 20, lineHeight: 26, fontWeight: '800', color: theme.text, paddingBottom: 8},
    steps: {paddingTop: 4, paddingBottom: 24},
    footer: {flexDirection: 'row', paddingTop: 10, paddingBottom: 8},
  });
