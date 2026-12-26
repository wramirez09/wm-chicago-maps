import React, {useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';

import type {RouteData, RouteLegData} from '../api/route';
import {MAP_IMAGES, ROUTE_COLOR} from '../config/map';
import {HIGHLIGHT, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';
import {exactClock} from '../lib/events';
import {formatDistance, formatDuration} from '../lib/format';
import {isArrival, rideName, type TripStop, tripStops} from '../lib/trip';
import {readTurn} from '../lib/turns';
import {TurnIcon} from './TurnIcon';

/** A transit trip from door to door, one dot for each place something changes. */
export function TripTimeline({route, destination}: {route: RouteData; destination: string}) {
  const stops = tripStops(route, destination);
  return (
    <View>
      {stops.map((stop, index) => (
        <Stop key={index} stop={stop} />
      ))}
    </View>
  );
}

function Stop({stop}: {stop: TripStop}) {
  const styles = useThemedStyles(createStyles);
  const {kind, time, title, note, walk, ride} = stop;
  const [hour, half] = time === null ? [] : exactClock(time).split(' ');
  return (
    <View style={styles.stop}>
      <View style={styles.time}>
        {hour ? (
          <>
            <Text style={styles.hour} accessibilityLabel={`${hour} ${half}`}>
              {hour}
            </Text>
            <Text style={styles.half} accessible={false}>
              {half}
            </Text>
          </>
        ) : null}
      </View>
      <View style={styles.rail}>
        {ride ? <RideRail leg={ride} /> : null}
        {walk ? <WalkRail turns={walk.instructions.length} /> : null}
        {kind === 'end' ? (
          <View style={styles.flag}>
            <TurnIcon turn="arrive" size={15} color={ON_HIGHLIGHT} />
          </View>
        ) : (
          <View style={[styles.dot, kind === 'start' && styles.dotStart]} />
        )}
      </View>
      <View style={[styles.words, kind !== 'end' && styles.wordsGap]}>
        <Text style={styles.title}>{title}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {ride ? <Ride leg={ride} /> : null}
        {walk ? <Walk leg={walk} /> : null}
      </View>
    </View>
  );
}

function RideRail({leg}: {leg: RouteLegData}) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.rideRail, {backgroundColor: useLineColor(leg)}]} />;
}

/** More dots than are needed; the rail cuts off the rest. */
function WalkRail({turns}: {turns: number}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.walkRail}>
      {Array.from({length: 10 + turns * 5}, (_, index) => (
        <View key={index} style={styles.walkDot} />
      ))}
    </View>
  );
}

function Walk({leg}: {leg: RouteLegData}) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  return (
    <View style={styles.walk}>
      <Text style={styles.walkTitle}>
        Walk {legDuration(leg)}
        <Text style={styles.note}>{`  ${formatDistance(leg.distanceMeters)}`}</Text>
      </Text>
      {leg.instructions
        .filter(line => !isArrival(line))
        .map((line, index) => {
          const {turn, lead, main, distance} = readTurn(line);
          return (
            <View key={index} style={styles.turn}>
              <TurnIcon turn={turn} size={16} color={theme.text} />
              <Text style={styles.turnText}>
                {[[lead, main].filter(Boolean).join(' '), distance].filter(Boolean).join(', ')}
              </Text>
            </View>
          );
        })}
    </View>
  );
}

function Ride({leg}: {leg: RouteLegData}) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const {headsign, stops, fromStop, toStop, timesAre} = leg;
  const timed = Boolean(leg.departAt ?? leg.arriveAt);
  // Counted as riders count: the stops until you get off, that one included.
  const count = (stops?.length ?? 0) + 1;
  const ride = stops ? `Ride ${count} ${count === 1 ? 'stop' : 'stops'}, ` : 'Ride ';
  return (
    <View style={styles.ride}>
      <View style={styles.lineRow}>
        <LineTag leg={leg} />
        {timed && timesAre === 'realtime' ? <Text style={styles.live}>Live</Text> : null}
      </View>
      {headsign ? (
        <Text style={styles.toward}>
          Toward <Text style={styles.towardName}>{headsign}</Text>
        </Text>
      ) : null}
      {/* Without its stops the API's own wording says the most. */}
      {fromStop && toStop
        ? null
        : leg.instructions.map((line, index) => (
            <Text key={index} style={styles.turnText}>
              {line}
            </Text>
          ))}
      {stops && stops.length > 0 ? (
        <Pressable
          onPress={() => setOpen(value => !value)}
          style={styles.stopsButton}
          accessibilityRole="button"
          accessibilityLabel={`${ride}${legDuration(leg)}. ${open ? 'Hide' : 'Show'} the stops`}
          accessibilityState={{expanded: open}}>
          <Text style={styles.stopsText}>
            {ride}
            {legDuration(leg)}
          </Text>
          <View style={[styles.chevron, {borderColor: theme.link}, open && styles.chevronOpen]} />
        </Pressable>
      ) : (
        <Text style={styles.walkTitle}>
          {ride}
          {legDuration(leg)}
        </Text>
      )}
      {open
        ? stops?.map((stop, index) => (
            <Text key={index} style={styles.turnText}>
              {stop.name}
            </Text>
          ))
        : null}
      {timed && timesAre !== 'realtime' ? (
        <Text style={styles.note}>Scheduled times, not live</Text>
      ) : null}
    </View>
  );
}

/** "Brown Line" on its own colour. */
function LineTag({leg}: {leg: RouteLegData}) {
  const styles = useThemedStyles(createStyles);
  const color = useLineColor(leg);
  const on = readableOn(color);
  return (
    <View style={[styles.tag, {backgroundColor: color}]}>
      <Image source={rideImage(leg)} style={[styles.tagIcon, {tintColor: on}]} />
      <Text style={[styles.tagText, {color: on}]} numberOfLines={1}>
        {rideName(leg)}
      </Text>
    </View>
  );
}

export const rideImage = ({mode}: RouteLegData) =>
  MAP_IMAGES[mode === 'bus' ? 'vehicle-bus' : 'vehicle-train'];

export function useLineColor({line, color}: RouteLegData): string {
  const theme = useTheme();
  return theme.lineColors[line ?? ''] ?? color ?? theme.action;
}

/** Ink or white, whichever is easier to read on a line's colour. */
export function readableOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map(at => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.25 ? ON_HIGHLIGHT : '#ffffff';
}

/** A walk across the street rounds to 0 min, which reads as a mistake. */
export const legDuration = (leg: RouteLegData) => formatDuration(Math.max(60, leg.durationSeconds));

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    stop: {flexDirection: 'row', gap: 10},
    time: {width: 44, alignItems: 'flex-end'},
    hour: {...ROUNDED, fontSize: 15, lineHeight: 24, fontWeight: '800', color: theme.text},
    half: {...ROUNDED, fontSize: 11, lineHeight: 13, fontWeight: '700', color: theme.muted},
    rail: {width: 28, alignItems: 'center'},
    dot: {
      position: 'absolute',
      top: 2,
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 4,
      borderColor: theme.name === 'night' ? '#ffffff' : theme.ink,
      backgroundColor: theme.surface,
    },
    dotStart: {backgroundColor: theme.action, borderWidth: 3},
    flag: {
      position: 'absolute',
      top: -2,
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      borderWidth: 2.5,
      borderColor: theme.ink,
      backgroundColor: HIGHLIGHT,
    },
    // Both run on into the next dot.
    rideRail: {
      position: 'absolute',
      top: 14,
      bottom: -6,
      width: 12,
      borderLeftWidth: 2.5,
      borderRightWidth: 2.5,
      borderColor: theme.ink,
    },
    walkRail: {position: 'absolute', top: 27, bottom: 0, gap: 5, overflow: 'hidden'},
    walkDot: {width: 5, height: 5, borderRadius: 2.5, backgroundColor: ROUTE_COLOR},
    words: {flex: 1},
    wordsGap: {paddingBottom: 18},
    title: {...ROUNDED, fontSize: 17, lineHeight: 24, fontWeight: '800', color: theme.text},
    note: {...ROUNDED, fontSize: 14, lineHeight: 19, fontWeight: '600', color: theme.muted},
    walk: {gap: 4, paddingTop: 6},
    walkTitle: {...ROUNDED, fontSize: 16, lineHeight: 22, fontWeight: '800', color: theme.text},
    turn: {flexDirection: 'row', gap: 8, paddingTop: 1},
    turnText: {flexShrink: 1, ...ROUNDED, fontSize: 14, lineHeight: 20, fontWeight: '600', color: theme.textSoft},
    ride: {gap: 2, paddingTop: 4},
    lineRow: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 2},
    live: {...ROUNDED, fontSize: 13, fontWeight: '800', color: theme.link},
    toward: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '600', color: theme.muted},
    towardName: {fontWeight: '800', color: theme.text},
    stopsButton: {minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10},
    stopsText: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.link},
    chevron: {
      width: 9,
      height: 9,
      marginTop: -5,
      borderRightWidth: 3,
      borderBottomWidth: 3,
      transform: [{rotate: '45deg'}],
    },
    chevronOpen: {marginTop: 5, transform: [{rotate: '225deg'}]},
    tag: {
      flexShrink: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      height: 28,
      paddingLeft: 7,
      paddingRight: 10,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: theme.ink,
    },
    tagIcon: {width: 15, height: 15},
    tagText: {flexShrink: 1, ...ROUNDED, fontSize: 14, fontWeight: '800'},
  });
