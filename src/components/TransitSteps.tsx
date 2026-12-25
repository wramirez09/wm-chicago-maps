import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import type {RouteLegData} from '../api/route';
import {formatClock, formatDuration} from '../lib/format';
import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';

const CTA_LINES = new Set(['Red', 'Blue', 'Brown', 'Green', 'Orange', 'Pink', 'Purple', 'Yellow']);

const RIDES: Record<string, {icon: string; name: string}> = {
  bus: {icon: '🚌', name: 'Bus'},
  subway: {icon: '🚇', name: 'Train'},
  tram: {icon: '🚊', name: 'Tram'},
  rail: {icon: '🚆', name: 'Train'},
  ferry: {icon: '⛴️', name: 'Ferry'},
};

/** "Bus 12", "Red Line", "BNSF", or just "Train" when the line is unknown. */
function rideName({mode, line}: RouteLegData): string {
  const kind = RIDES[mode]?.name ?? 'Transit';
  if (!line) {
    return kind;
  }
  if (mode === 'bus') {
    return `Bus ${line}`;
  }
  return CTA_LINES.has(line) ? `${line} Line` : line;
}

/**
 * Walks split at a station entrance ("12 min", then "1 min" inside) become one:
 * nobody plans around the door. The first part's "arrive" line goes with it.
 */
function mergeWalks(legs: RouteLegData[]): RouteLegData[] {
  const merged: RouteLegData[] = [];
  for (const leg of legs) {
    const last = merged[merged.length - 1];
    if (last?.mode === 'walk' && leg.mode === 'walk') {
      merged[merged.length - 1] = {
        ...last,
        distanceMeters: last.distanceMeters + leg.distanceMeters,
        durationSeconds: last.durationSeconds + leg.durationSeconds,
        instructions: [
          ...last.instructions.filter(line => !line.startsWith('Arrive at')),
          ...leg.instructions,
        ],
      };
    } else {
      merged.push(leg);
    }
  }
  return merged;
}

/** A transit trip one part at a time: walk, ride, walk. */
export function TransitSteps({legs: allLegs}: {legs: RouteLegData[]}) {
  const styles = useThemedStyles(createStyles);
  const legs = mergeWalks(allLegs);
  return (
    <View style={styles.legs}>
      {legs.map((leg, index) =>
        leg.mode === 'walk' ? (
          <WalkLeg key={index} leg={leg} to={legs[index + 1]?.fromStop?.name} />
        ) : (
          <RideLeg key={index} leg={leg} />
        ),
      )}
    </View>
  );
}

/** Turns stay behind a tap, so the ride is not lost among them. */
function WalkLeg({leg, to}: {leg: RouteLegData; to?: string}) {
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const title = to ? `Walk to ${to}` : 'Walk';
  const time = legDuration(leg);
  const hasTurns = leg.instructions.length > 0;
  return (
    <View style={[styles.leg, styles.walk]}>
      <Pressable
        disabled={!hasTurns}
        onPress={() => setOpen(value => !value)}
        hitSlop={4}
        accessibilityRole={hasTurns ? 'button' : 'text'}
        accessibilityState={hasTurns ? {expanded: open} : undefined}
        accessibilityLabel={`${title}, ${time}`}>
        <LegHeader title={`🚶 ${title}`} time={time} />
        {hasTurns ? <Text style={styles.toggle}>{open ? 'Hide turns' : 'Show turns'}</Text> : null}
      </Pressable>
      {open ? <Lines lines={leg.instructions} /> : null}
    </View>
  );
}

function RideLeg({leg}: {leg: RouteLegData}) {
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const {fromStop, toStop, headsign, stops = []} = leg;
  const toward = headsign ? ` toward ${headsign}` : '';
  const departs = leg.departAt ? formatClock(leg.departAt) : null;
  const arrives = leg.arriveAt ? formatClock(leg.arriveAt) : null;
  // Both ends are counted as riders count them: the stops until you get off.
  const count = stops.length + 1;
  return (
    <View style={[styles.leg, leg.color ? {borderLeftColor: leg.color} : styles.ride]}>
      <LegHeader
        title={`${RIDES[leg.mode]?.icon ?? '🚆'} ${rideName(leg)}${toward}`}
        time={legDuration(leg)}
      />
      {fromStop && toStop ? (
        <>
          <Text style={styles.stop}>
            {departs ? `${departs} · ` : ''}Board at {fromStop.name}
          </Text>
          {stops.length > 0 ? (
            <Pressable
              onPress={() => setOpen(value => !value)}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityState={{expanded: open}}>
              <Text style={styles.toggle}>{open ? 'Hide stops' : `Ride ${count} stops`}</Text>
            </Pressable>
          ) : null}
          {open ? <Lines lines={stops.map(stop => stop.name)} /> : null}
          <Text style={styles.stop}>
            {arrives ? `${arrives} · ` : ''}Get off at {toStop.name}
          </Text>
          {(departs || arrives) && leg.timesAre === 'scheduled' ? (
            <Text style={styles.note}>Scheduled times, not live</Text>
          ) : null}
        </>
      ) : (
        <Lines lines={leg.instructions} />
      )}
    </View>
  );
}

function LegHeader({title, time}: {title: string; time: string}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.time}>{time}</Text>
    </View>
  );
}

function Lines({lines}: {lines: string[]}) {
  const styles = useThemedStyles(createStyles);
  return (
    <>
      {lines.map((line, index) => (
        <Text key={index} style={styles.line}>
          {line}
        </Text>
      ))}
    </>
  );
}

/** A walk across the street rounds to 0 min, which reads as a mistake. */
function legDuration(leg: RouteLegData): string {
  return formatDuration(Math.max(60, leg.durationSeconds));
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    legs: {gap: 10},
    leg: {borderLeftWidth: 4, paddingLeft: 10, gap: 2},
    walk: {borderLeftColor: theme.line},
    ride: {borderLeftColor: theme.action},
    header: {flexDirection: 'row', justifyContent: 'space-between', gap: 8},
    title: {flex: 1, ...ROUNDED, fontSize: 14, fontWeight: '600', color: theme.text},
    time: {...ROUNDED, fontSize: 13, color: theme.textSoft},
    stop: {...ROUNDED, fontSize: 13, color: theme.textSoft, lineHeight: 18},
    line: {...ROUNDED, fontSize: 13, color: theme.textSoft, lineHeight: 18, paddingLeft: 8},
    toggle: {...ROUNDED, fontSize: 13, color: theme.link, fontWeight: '600', lineHeight: 18},
    note: {...ROUNDED, fontSize: 12, color: theme.muted},
  });
