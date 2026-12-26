import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  type BusDirection,
  type BusStopPlace,
  fetchNextBus,
  type NextBusResult,
  type RouteDirections,
  runsDirection,
} from '../api/nextBus';
import {nearMe} from '../lib/device/nearMe';
import type {ApproachingData} from '../api/approaching';
import {wayColor} from '../lib/approaching';
import {TimesRow} from './TimesRow';
import {createTimesStyles} from './timesStyles';
import {ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';

type Props = {
  /** Hidden rather than unmounted, so the last answer is there on return. */
  visible: boolean;
  /** Which directions each route runs; every direction is offered until known. */
  directions?: RouteDirections;
  /** The next buses each way at the stop in the answer, kept current; absent until known. */
  approaching?: ApproachingData;
  onShowStop: (stop: BusStopPlace, route: string) => void;
  /** Each new answer, and null when the question changes, so the map can follow. */
  onAnswer: (result: NextBusResult | null) => void;
};

const DIRECTIONS: {value: BusDirection | undefined; label: string}[] = [
  {value: undefined, label: 'Any'},
  {value: 'north', label: 'North'},
  {value: 'south', label: 'South'},
  {value: 'east', label: 'East'},
  {value: 'west', label: 'West'},
];

const DIRECTION_NAMES: Record<string, string> = {
  N: 'northbound',
  S: 'southbound',
  E: 'eastbound',
  W: 'westbound',
  LOOP: 'Loop-bound',
};

/**
 * The Alexa skill's question as a form: which bus, where, and optionally which
 * way. An empty "where" means the closest stop to the user.
 */
export function BusTimes({visible, directions, approaching, onShowStop, onAnswer}: Props) {
  const styles = useThemedStyles(createStyles);
  const timesStyles = useThemedStyles(createTimesStyles);
  const theme = useTheme();
  const [route, setRoute] = useState('');
  const [place, setPlace] = useState('');
  const [picked, setPicked] = useState<BusDirection | undefined>();
  const [result, setResult] = useState<NextBusResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Aborted when the question changes, so a slow answer never replaces a
  // newer one.
  const request = useRef<AbortController | null>(null);

  const offered = DIRECTIONS.filter(
    ({value}) => !value || runsDirection(directions, route, value),
  );
  // A direction picked for one bus means nothing to a bus that doesn't run it.
  const direction = offered.some(({value}) => value === picked) ? picked : undefined;

  const reset = useCallback(() => {
    request.current?.abort();
    setResult(null);
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => onAnswer(result), [onAnswer, result]);

  const ask = async (way: BusDirection | undefined) => {
    const bus = route.trim();
    if (!bus) {
      return;
    }
    reset();
    Keyboard.dismiss();
    const current = new AbortController();
    request.current = current;
    const superseded = () => current.signal.aborted;
    setLoading(true);

    try {
      const stop = place.trim();
      const where = stop ? {stop} : {near: await nearMe('stop')};
      if (superseded()) {
        return;
      }
      const answer = await fetchNextBus({route: bus, direction: way, ...where}, current.signal);
      if (!superseded()) {
        setResult(answer);
      }
    } catch (reason) {
      if (!superseded()) {
        setError(reason instanceof Error ? reason.message : 'Could not get bus times.');
      }
    } finally {
      if (!superseded()) {
        setLoading(false);
      }
    }
  };

  if (!visible) {
    return null;
  }

  const ready = route.trim().length > 0;

  return (
    <>
      <View style={styles.fields}>
        <TextInput
          style={[timesStyles.input, styles.routeInput]}
          value={route}
          onChangeText={text => {
            setRoute(text);
            // Forgotten, not just hidden, or it would come back with a later bus.
            if (picked && !runsDirection(directions, text, picked)) {
              setPicked(undefined);
            }
            reset();
          }}
          placeholder="Bus, e.g. 22"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Bus number"
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => ask(direction)}
        />
        <TextInput
          style={[timesStyles.input, styles.placeInput]}
          value={place}
          onChangeText={text => {
            setPlace(text);
            reset();
          }}
          placeholder="Near me, or Clark & Belmont"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Stop or cross streets. Leave empty for the closest stop"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => ask(direction)}
        />
      </View>

      <View style={styles.directions}>
        {offered.map(({value, label}) => {
          const active = value === direction;
          return (
            <Pressable
              key={label}
              onPress={() => {
                setPicked(value);
                // With an answer showing, a direction is a follow-up question.
                if (result || error) {
                  ask(value);
                } else {
                  reset();
                }
              }}
              style={[styles.chip, active && timesStyles.chipActive]}
              accessibilityRole="button"
              accessibilityLabel={value ? `${label}bound` : 'Any direction'}
              accessibilityState={{selected: active}}>
              <Text style={[timesStyles.chipText, active && timesStyles.chipTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        disabled={!ready || loading}
        onPress={() => ask(direction)}
        style={[timesStyles.button, !ready && styles.buttonDisabled]}
        accessibilityRole="button"
        accessibilityLabel="Get bus times"
        accessibilityState={{disabled: !ready || loading, busy: loading}}>
        {loading ? (
          <ActivityIndicator size="small" color={theme.onAction} />
        ) : (
          <Text style={timesStyles.buttonText}>Get bus times</Text>
        )}
      </Pressable>

      {result ? (
        <Answer
          result={result}
          route={route.trim()}
          directions={directions}
          approaching={approaching}
          onShowStop={onShowStop}
        />
      ) : null}
      {error ? <Text style={timesStyles.error}>{error}</Text> : null}
    </>
  );
}

function Answer({
  result: {speech, answer, stop},
  route,
  directions,
  approaching,
  onShowStop,
}: {
  result: NextBusResult;
  route: string;
  directions?: RouteDirections;
  approaching?: ApproachingData;
  onShowStop: Props['onShowStop'];
}) {
  const styles = useThemedStyles(createStyles);
  const timesStyles = useThemedStyles(createTimesStyles);
  const minutes = answer.minutes ?? [];
  if (answer.kind !== 'ARRIVALS' || minutes.length === 0) {
    const asked = answer.routeId ?? route;
    // The backend looks for the stop first, so it blames that for a bus number
    // that doesn't exist.
    if (directions && !directions[asked.toUpperCase()]) {
      return (
        <View style={timesStyles.answer} accessibilityLiveRegion="polite">
          <Text style={timesStyles.sentence}>{`There's no CTA bus ${asked}. Check the number.`}</Text>
        </View>
      );
    }
    return (
      <View style={timesStyles.answer} accessibilityLiveRegion="polite">
        <Text style={timesStyles.sentence}>
          {answer.kind === 'NO_STOP_NEARBY'
            ? // The spoken version talks about "your address", which is an Echo's.
              `No ${answer.routeId ?? route} stop within a 5-minute walk of you. Enter the cross streets instead.`
            : speech}
        </Text>
        {/* Nothing the way that was asked about, but maybe the other. */}
        {stop && approaching?.directions.some(({vehicles}) => vehicles.length > 0) ? (
          <BothWays directions={approaching.directions} />
        ) : null}
      </View>
    );
  }

  const bus = answer.routeId ?? route;
  const heading = answer.direction ? DIRECTION_NAMES[answer.direction] : undefined;
  const toward = answer.destination ? `toward ${answer.destination}` : undefined;
  const stopName = stop?.name ?? answer.stopName;
  const [next, ...later] = minutes;
  // Kept current, unlike the answer, so it takes over once it is there.
  const live = approaching?.directions.some(({vehicles}) => vehicles.length > 0);
  return (
    <View style={timesStyles.answer} accessibilityLiveRegion="polite">
      <Text style={timesStyles.sentence}>{['Bus', bus, ...(live ? [] : [heading, toward])].filter(Boolean).join(' ')}</Text>
      {stopName ? <Text style={timesStyles.detail}>at {stopName}</Text> : null}
      {live ? (
        <BothWays directions={approaching!.directions} />
      ) : (
        <View style={styles.times}>
          <Text style={styles.next}>{next <= 0 ? 'Due now' : `${next} min`}</Text>
          {later.length > 0 ? (
            <Text style={styles.later}>then {later.map(m => `${m} min`).join(', ')}</Text>
          ) : null}
          {answer.delayed ? <Text style={timesStyles.delayed}>Delayed</Text> : null}
        </View>
      )}
      {stop ? (
        <Pressable onPress={() => onShowStop(stop, bus)} hitSlop={8} accessibilityRole="button">
          <Text style={timesStyles.link}>Show stop and directions</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Each way along the route in the colour of its buses on the map. */
function BothWays({directions}: Pick<ApproachingData, 'directions'>) {
  return (
    <>
      {directions.map(({direction, toward, vehicles: [next, ...later]}, way) => (
        <TimesRow
          key={direction}
          color={wayColor(way)}
          title={toward ? `${direction} to ${toward}` : direction}
          note={
            !next
              ? 'None on the way right now'
              : later.length > 0
                ? `then ${later.map(({minutes}) => `${minutes} min`).join(', ')}`
                : undefined
          }
          delayed={next?.delayed}
          minutes={next?.minutes ?? null}
        />
      ))}
    </>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fields: {flexDirection: 'row', gap: 8},
    routeInput: {width: 112},
    placeInput: {flex: 1},
    directions: {flexDirection: 'row', gap: 6},
    chip: {
      flex: 1,
      alignItems: 'center',
      borderRadius: 14,
      paddingVertical: 7,
      backgroundColor: theme.fill,
    },
    buttonDisabled: {opacity: 0.4},
    times: {flexDirection: 'row', alignItems: 'baseline', gap: 8, marginVertical: 2},
    next: {...ROUNDED, fontSize: 26, fontWeight: '800', color: theme.link},
    later: {...ROUNDED, fontSize: 15, color: theme.textSoft},
  });
