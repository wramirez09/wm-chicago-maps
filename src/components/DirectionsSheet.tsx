import React, {useRef} from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {RouteData, RouteMode} from '../api/route';
import {MAP_IMAGES} from '../config/map';
import {HIGHLIGHT, inked, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';
import {exactClock} from '../lib/events';
import {formatDistance, formatDuration} from '../lib/format';
import {hasRide, isArrival, mergeWalks, rideName, tripTimes} from '../lib/trip';
import {readTurn} from '../lib/turns';
import {ROUTE_MODES} from './DirectionsAction';
import {InkButton} from './InkButton';
import {legDuration, readableOn, rideImage, TripTimeline, useLineColor} from './TripTimeline';
import {TurnIcon} from './TurnIcon';
import {TurnList} from './TurnList';

type Props = {
  destination: string;
  mode: RouteMode;
  route: RouteData | null;
  /** When the route was asked for: walking and driving start then. */
  askedAt: number;
  /** Seconds each way takes, for the ways asked about so far. */
  times: Partial<Record<RouteMode, number>>;
  loading: boolean;
  error: string | null;
  /** Whether a transit trip shows every step rather than its outline. */
  steps: boolean;
  onSteps: (steps: boolean) => void;
  /** Pulled down, so the map can be seen. */
  down: boolean;
  onDown: (down: boolean) => void;
  maxHeight: number;
  onRequest: (mode: RouteMode) => void;
  onClear: () => void;
  /** Sets off: guidance along the way. */
  onStart: () => void;
  onHeight: (height: number) => void;
};

/** Pulled at least this far, the sheet goes the way it was pulled. */
const PULL = 50;

/** How to get to a place: the ways there, and every step of the chosen one. */
export function DirectionsSheet(props: Props) {
  const {destination, mode, route, askedAt, loading, error, steps, onSteps, down, onDown, maxHeight, onClear, onStart, onHeight} = props;
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const riding = route !== null && hasRide(route);
  const outline = riding && !steps;

  const pulled = useRef(new Animated.Value(0)).current;
  const onDownRef = useRef(onDown);
  onDownRef.current = onDown;
  const pan = useRef(
    PanResponder.create({
      // A tap stays a tap; only a clear pull up or down is ours.
      onMoveShouldSetPanResponder: (_, {dx, dy}) => Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx),
      onPanResponderMove: (_, {dy}) => pulled.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, {dy}) => {
        if (Math.abs(dy) > PULL) {
          onDownRef.current(dy > 0);
        }
        Animated.spring(pulled, {toValue: 0, useNativeDriver: true, bounciness: 0}).start();
      },
      onPanResponderTerminate: () => pulled.setValue(0),
    }),
  ).current;

  const title = route ? headline(route, destination, askedAt) : `To ${destination}`;

  return (
    <Animated.View
      onLayout={event => onHeight(event.nativeEvent.layout.height)}
      style={[styles.sheet, {maxHeight, paddingBottom: insets.bottom + 10, transform: [{translateY: pulled}]}]}>
      <View {...pan.panHandlers}>
        <Pressable
          onPress={() => onDown(!down)}
          style={styles.handle}
          accessibilityRole="button"
          accessibilityLabel={down ? 'Show directions' : 'Show the map'}
          accessibilityState={{expanded: !down}}>
          <View style={styles.grip} />
        </Pressable>
        {down || (riding && steps) ? null : <Modes {...props} />}
        {outline && !down ? null : (
          <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
            {title}
          </Text>
        )}
      </View>

      {down ? null : (
        <>
          {loading ? <ActivityIndicator style={styles.loading} color={theme.muted} /> : null}
          {route && !riding && mode === 'transit' ? (
            <Text style={styles.note}>No bus or train gets you there sooner than walking.</Text>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {route ? (
            <ScrollView style={styles.scroll} contentContainerStyle={styles.content} testID="route-steps">
              {outline ? (
                <TripOutline route={route} />
              ) : riding ? (
                <TripTimeline route={route} destination={destination} />
              ) : (
                <TurnList lines={route.legs.flatMap(leg => leg.instructions)} destination={destination} />
              )}
            </ScrollView>
          ) : null}
          <View style={styles.footer}>
            {route ? <InkButton main grow text="Start" onPress={onStart} /> : null}
            {outline ? <InkButton text="All steps" onPress={() => onSteps(true)} /> : null}
            <InkButton grow={!route} text="Clear" onPress={onClear} />
          </View>
        </>
      )}
    </Animated.View>
  );
}

/** "33 min to Wrigley Field", or "1.7 mi, get there 7:54 PM" without a timetable. */
function headline(route: RouteData, destination: string, askedAt: number): string {
  if (hasRide(route)) {
    return `${formatDuration(route.durationSeconds)} to ${destination}`;
  }
  const {arrive} = tripTimes(route, askedAt);
  return `${formatDistance(route.distanceMeters)}, get there ${exactClock(arrive!)}`;
}

/** Walk, transit and drive, with the time each takes once it is known. */
function Modes({mode: current, times, loading, onRequest}: Props) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  return (
    <View style={styles.modes}>
      {ROUTE_MODES.map(({mode, image, label}) => {
        const active = mode === current;
        const seconds = times[mode];
        const time = seconds === undefined ? null : formatDuration(seconds);
        return (
          <Pressable
            key={mode}
            // Other ways stay open while one loads: a slow transit lookup
            // should not stop someone from switching to walking. Asking for
            // the same way again brings a trip whose time has passed up to date.
            disabled={active && loading}
            onPress={() => onRequest(mode)}
            style={[styles.mode, active && styles.modeActive]}
            accessibilityRole="button"
            accessibilityLabel={time ? `${label}, ${time}` : label}
            accessibilityState={{selected: active, busy: active && loading}}>
            <Image source={image} style={[styles.modeIcon, {tintColor: active ? ON_HIGHLIGHT : theme.muted}]} />
            <Text style={[styles.modeText, active && styles.modeTextActive]} numberOfLines={1}>
              {time ?? label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** When to leave, what it takes, and the first thing to do. */
function TripOutline({route}: {route: RouteData}) {
  const styles = useThemedStyles(createStyles);
  const legs = mergeWalks(route.legs);
  const {leave, arrive} = tripTimes(route, 0);
  const rides = legs.filter(leg => leg.mode !== 'walk');
  const live = rides.every(leg => leg.timesAre === 'realtime');
  return (
    <View style={styles.outline}>
      {leave !== null && arrive !== null ? (
        <View>
          <View style={styles.when}>
            <View>
              <Text style={styles.label}>Leave by</Text>
              <Text style={styles.leave}>{exactClock(leave)}</Text>
            </View>
            <View style={styles.arrive}>
              <Text style={styles.label}>Get there</Text>
              <Text style={styles.there}>{exactClock(arrive)}</Text>
            </View>
          </View>
          <Text style={styles.label}>{live ? 'Live times' : 'Scheduled times, not live'}</Text>
        </View>
      ) : (
        <Text style={styles.there}>
          {formatDuration(route.durationSeconds)}, {formatDistance(route.distanceMeters)}
        </Text>
      )}
      <View
        style={styles.parts}
        accessible
        accessibilityLabel={legs
          .map(leg => `${leg.mode === 'walk' ? 'Walk' : rideName(leg)} ${legDuration(leg)}`)
          .join(', ')}>
        {legs.map((leg, index) => (
          <Part key={index} leg={leg} />
        ))}
      </View>
      <FirstStep legs={legs} />
    </View>
  );
}

type Leg = RouteData['legs'][number];

function Part({leg}: {leg: Leg}) {
  const styles = useThemedStyles(createStyles);
  const line = useLineColor(leg);
  const walk = leg.mode === 'walk';
  const color = walk ? WALK : line;
  const on = readableOn(color);
  const time = legDuration(leg).replace(/ min$/, '');
  return (
    <View style={[styles.part, !walk && styles.partRide, {backgroundColor: color}]}>
      <Image source={walk ? MAP_IMAGES['mode-walk'] : rideImage(leg)} style={[styles.partIcon, {tintColor: on}]} />
      <Text style={[styles.partText, {color: on}]} numberOfLines={1}>
        {walk ? time : `${rideName(leg)}, ${time}`}
      </Text>
    </View>
  );
}

function FirstStep({legs: [first, second]}: {legs: Leg[]}) {
  const styles = useThemedStyles(createStyles);
  if (!first) {
    return null;
  }
  const walk = first.mode === 'walk';
  const place = walk ? second?.fromStop?.name : first.fromStop?.name;
  const turn = walk ? first.instructions.filter(line => !isArrival(line)).map(readTurn)[0] : undefined;
  return (
    <View style={styles.first}>
      <View style={styles.tile}>
        <TurnIcon turn={turn?.turn ?? 'other'} size={24} color={ON_HIGHLIGHT} />
      </View>
      <View style={styles.firstWords}>
        <Text style={styles.firstTitle}>
          {walk ? 'First, walk' : `First, board the ${rideName(first)}`}
          {place ? ` ${walk ? 'to' : 'at'} ${place}` : ''}
        </Text>
        {turn ? (
          <Text style={styles.firstNote}>{[turn.lead, turn.main].filter(Boolean).join(' ')}</Text>
        ) : null}
      </View>
    </View>
  );
}

const WALK = '#ffd3ee';

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 16,
      backgroundColor: theme.surface,
      borderWidth: 2.5,
      borderBottomWidth: 0,
      borderColor: theme.ink,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
    },
    handle: {height: 44, marginBottom: -12, paddingTop: 9, alignItems: 'center'},
    grip: {width: 44, height: 5, borderRadius: 3, backgroundColor: theme.line},
    title: {...ROUNDED, fontSize: 22, lineHeight: 27, fontWeight: '800', color: theme.text, paddingBottom: 12},
    modes: {flexDirection: 'row', gap: 8, paddingBottom: 13},
    mode: {
      flex: 1,
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 6,
      borderRadius: 24,
      borderWidth: 2.5,
      borderColor: theme.fill,
      backgroundColor: theme.fill,
    },
    modeActive: {backgroundColor: HIGHLIGHT, borderColor: theme.ink},
    modeIcon: {width: 21, height: 21},
    modeText: {flexShrink: 1, ...ROUNDED, fontSize: 15, fontWeight: '800', color: theme.text},
    modeTextActive: {color: ON_HIGHLIGHT},
    loading: {paddingVertical: 24},
    note: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '600', color: theme.muted, paddingBottom: 10},
    error: {...ROUNDED, fontSize: 15, lineHeight: 21, color: theme.error, paddingBottom: 14},
    scroll: {flexGrow: 0, flexShrink: 1},
    content: {paddingTop: 2, paddingBottom: 14},
    footer: {flexDirection: 'row', gap: 10, paddingTop: 10, paddingBottom: 4, borderTopWidth: 2, borderTopColor: theme.fill},
    outline: {gap: 13},
    when: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end'},
    label: {...ROUNDED, fontSize: 14, lineHeight: 19, fontWeight: '700', color: theme.muted},
    leave: {...ROUNDED, fontSize: 32, lineHeight: 38, fontWeight: '800', color: theme.text},
    arrive: {alignItems: 'flex-end'},
    there: {...ROUNDED, fontSize: 22, lineHeight: 34, fontWeight: '800', color: theme.text},
    // A trip with changes takes a second row rather than losing a part.
    parts: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
    part: {
      minWidth: 66,
      height: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingHorizontal: 10,
      borderRadius: 14,
      borderWidth: 2.5,
      borderColor: theme.ink,
    },
    partRide: {flexGrow: 1},
    partIcon: {width: 18, height: 18},
    partText: {...ROUNDED, fontSize: 15, fontWeight: '800'},
    first: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: theme.fill},
    tile: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      ...inked(theme),
      borderRadius: 14,
      backgroundColor: HIGHLIGHT,
    },
    firstWords: {flex: 1},
    firstTitle: {...ROUNDED, fontSize: 16, lineHeight: 22, fontWeight: '800', color: theme.text},
    firstNote: {...ROUNDED, fontSize: 13, lineHeight: 18, fontWeight: '600', color: theme.muted},
  });
