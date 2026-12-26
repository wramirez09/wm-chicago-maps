import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {useArrivals} from '../api/hooks';
import {HIGHLIGHT, ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import {type EventGroup, exactClock, whenLabel} from '../lib/events';
import {metresBetween} from '../lib/geo';
import type {RidePart, View as GuideStep} from '../lib/guidance';
import type {Station} from '../lib/stations';
import {rideName} from '../lib/trip';
import {InkButton} from './InkButton';
import {useLineColor} from './TripTimeline';
import {TurnList} from './TurnList';

type Props = {
  view: GuideStep;
  now: number;
  destination: string;
  event?: EventGroup;
  stations: readonly Station[];
  onBoard: () => void;
  onAlight: () => void;
  onNewTrip: () => void;
  onDone: (event?: EventGroup) => void;
};

/** What a banner has no room for: the sign to look for, the stops, what comes after. */
export function GuidePanel(props: Props) {
  const {view, now, destination, event, stations, onBoard, onAlight, onNewTrip, onDone} = props;
  const styles = useThemedStyles(createStyles);
  if (view.stage === 'move') {
    return null;
  }
  if (view.stage === 'arrived') {
    return (
      <View style={styles.panel}>
        <View>
          {event ? <Text style={styles.when}>{whenLabel(event)}</Text> : null}
          <Text style={styles.title}>{event?.title ?? destination}</Text>
          {event?.venue ? <Text style={styles.note}>{event.venue}</Text> : null}
        </View>
        <View style={styles.buttons}>
          <InkButton main grow text="Done" onPress={() => onDone()} />
          {event ? <InkButton text="See event" onPress={() => onDone(event)} /> : null}
        </View>
      </View>
    );
  }

  const vehicle = view.part.leg.mode === 'bus' ? 'bus' : 'train';
  if (view.stage === 'board') {
    const {headsign, timesAre} = view.part.leg;
    const missed = view.departs !== null && now - view.departs > 2 * 60_000;
    return (
      <View style={styles.panel}>
        <View>
          <Text style={styles.title}>
            {headsign ? `Look for ${headsign} on the ${vehicle}` : `Wait for the ${rideName(view.part.leg)}`}
          </Text>
          <Text style={styles.note}>
            {[view.part.stops[0].name, view.departs !== null && `${exactClock(view.departs)}, ${timesAre === 'realtime' ? 'live' : 'scheduled'}`]
              .filter(Boolean)
              .join(', ')}
          </Text>
        </View>
        {vehicle === 'train' ? <NextTrains part={view.part} stations={stations} /> : null}
        <View style={styles.buttons}>
          <InkButton main grow text={`I’m on the ${vehicle}`} onPress={onBoard} />
          {missed ? <InkButton text="I missed it" onPress={onNewTrip} /> : null}
        </View>
      </View>
    );
  }

  if (view.off) {
    const turns = view.next?.moves.slice(0, 2) ?? [];
    return (
      <View style={styles.panel}>
        {turns.length > 0 ? (
          <View>
            <Text style={styles.title}>When you’re off the {vehicle}</Text>
            <TurnList steps={turns} />
          </View>
        ) : null}
        <View style={styles.buttons}>
          <InkButton main grow text={`I’m off the ${vehicle}`} onPress={onAlight} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.panel}>
      <Stops part={view.part} passed={view.passed} />
    </View>
  );
}

/** Live trains to the same place from the same platform, when there are any. */
function NextTrains({part: {leg, stops}, stations}: {part: RidePart; stations: readonly Station[]}) {
  const styles = useThemedStyles(createStyles);
  const color = useLineColor(leg);
  const at = stops[0].coordinates;
  const station = at
    ? stations.find(({lines, coordinates}) => lines.includes(leg.line ?? '') && metresBetween(coordinates, at) < 200)
    : undefined;
  const arrivals = useArrivals(station?.id ?? null, 'rail', {enabled: Boolean(station)});
  const same = (text = '') => text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const trains = (arrivals.data?.arrivals ?? [])
    .filter(train => train.live && train.route === leg.line && same(train.destination) === same(leg.headsign))
    .slice(0, 2);
  return trains.length === 0 ? null : (
    <View style={styles.trains}>
      {trains.map((train, index) => (
        <View key={index} style={styles.train}>
          <View style={[styles.dot, {backgroundColor: color}]} />
          <Text style={[styles.stop, styles.here]} numberOfLines={1}>
            {train.destination}
          </Text>
          <Text style={styles.live}>Live</Text>
          <Text style={styles.count}>{train.minutes < 1 ? 'Now' : `${train.minutes} min`}</Text>
        </View>
      ))}
    </View>
  );
}

/** Rows that fit without scrolling, which nobody does on a moving train. */
const ROWS = 5;

/** Where they are now and what is left, ending where they get off. */
function Stops({part: {leg, stops, counted}, passed}: {part: RidePart; passed: number}) {
  const styles = useThemedStyles(createStyles);
  const color = useLineColor(leg);
  const last = stops.length - 1;
  if (!counted) {
    return <Text style={styles.title}>Get off at {stops[last].name || 'your stop'}</Text>;
  }
  const ahead = stops.map((stop, index) => ({...stop, index})).slice(passed - 1);
  const hidden = Math.max(0, ahead.length - ROWS);
  const rows = hidden > 0 ? [...ahead.slice(0, ROWS - 2), null, ahead[ahead.length - 1]] : ahead;
  return (
    <View>
      {rows.map((stop, row) => {
        const final = stop?.index === last;
        const here = row === 0;
        return (
          <View key={stop?.index ?? 'more'} style={styles.row}>
            {row < rows.length - 1 ? <View style={[styles.rail, {backgroundColor: color}]} /> : null}
            {stop ? (
              <View style={[styles.dot, here && styles.dotHere, final && styles.dotFinal]} />
            ) : (
              <View style={styles.gap} />
            )}
            <Text style={[styles.stop, (here || final) && styles.here]} numberOfLines={1}>
              {stop ? (final ? `${stop.name}, get off here` : stop.name) : `${hidden + 1} more stops`}
            </Text>
            {here ? <Text style={styles.live}>{passed === 1 ? 'Got on here' : 'Passed'}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    panel: {gap: 12, paddingTop: 16, paddingHorizontal: 16},
    title: {...ROUNDED, fontSize: 20, lineHeight: 25, fontWeight: '800', color: theme.text},
    note: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '700', color: theme.muted},
    when: {...ROUNDED, fontSize: 14, lineHeight: 19, fontWeight: '800', color: theme.link},
    buttons: {flexDirection: 'row', gap: 10},
    trains: {gap: 8},
    train: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 48,
      paddingHorizontal: 12,
      borderRadius: 18,
      backgroundColor: theme.fill,
    },
    count: {...ROUNDED, fontSize: 18, fontWeight: '800', color: theme.text},
    live: {...ROUNDED, fontSize: 14, fontWeight: '800', color: theme.muted},
    row: {flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 34},
    rail: {position: 'absolute', left: 7, top: 17, width: 8, height: 34},
    dot: {width: 22, height: 22, borderRadius: 11, borderWidth: 3.5, borderColor: theme.ink, backgroundColor: theme.surface},
    dotHere: {backgroundColor: theme.action},
    dotFinal: {backgroundColor: HIGHLIGHT},
    gap: {width: 22},
    stop: {flex: 1, ...ROUNDED, fontSize: 16, fontWeight: '700', color: theme.textSoft},
    here: {fontSize: 18, fontWeight: '800', color: theme.text},
  });
