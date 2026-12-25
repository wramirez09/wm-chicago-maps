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
} from '../api/nextBus';
import {CHICAGO_BOUNDS} from '../config/map';
import {getCurrentPosition, requestLocationPermission} from '../lib/device/location';
import {isInsideBounds} from '../lib/geo';
import {inked, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';

type Props = {
  /** Hidden rather than unmounted, so the last answer is there on return. */
  visible: boolean;
  onClose: () => void;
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
export function BusTimes({visible, onClose, onShowStop, onAnswer}: Props) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const [route, setRoute] = useState('');
  const [place, setPlace] = useState('');
  const [direction, setDirection] = useState<BusDirection | undefined>();
  const [result, setResult] = useState<NextBusResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Aborted when the question changes, so a slow answer never replaces a
  // newer one.
  const request = useRef<AbortController | null>(null);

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
      const where = stop ? {stop} : await nearMe();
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
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>When's the next bus?</Text>
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close bus times">
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>

      <View style={styles.fields}>
        <TextInput
          style={[styles.input, styles.routeInput]}
          value={route}
          onChangeText={text => {
            setRoute(text);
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
          style={[styles.input, styles.placeInput]}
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
        {DIRECTIONS.map(({value, label}) => {
          const active = value === direction;
          return (
            <Pressable
              key={label}
              onPress={() => {
                setDirection(value);
                // With an answer showing, a direction is a follow-up question.
                if (result || error) {
                  ask(value);
                } else {
                  reset();
                }
              }}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="button"
              accessibilityLabel={value ? `${label}bound` : 'Any direction'}
              accessibilityState={{selected: active}}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        disabled={!ready || loading}
        onPress={() => ask(direction)}
        style={[styles.button, !ready && styles.buttonDisabled]}
        accessibilityRole="button"
        accessibilityLabel="Get bus times"
        accessibilityState={{disabled: !ready || loading, busy: loading}}>
        {loading ? (
          <ActivityIndicator size="small" color={theme.onAction} />
        ) : (
          <Text style={styles.buttonText}>Get bus times</Text>
        )}
      </Pressable>

      {result ? <Answer result={result} route={route.trim()} onShowStop={onShowStop} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function Answer({
  result: {speech, answer, stop},
  route,
  onShowStop,
}: {
  result: NextBusResult;
  route: string;
  onShowStop: Props['onShowStop'];
}) {
  const styles = useThemedStyles(createStyles);
  const minutes = answer.minutes ?? [];
  if (answer.kind !== 'ARRIVALS' || minutes.length === 0) {
    return (
      <View style={styles.answer} accessibilityLiveRegion="polite">
        <Text style={styles.sentence}>
          {answer.kind === 'NO_STOP_NEARBY'
            ? // The spoken version talks about "your address", which is an Echo's.
              `No ${answer.routeId ?? route} stop within a 5-minute walk of you. Enter the cross streets instead.`
            : speech}
        </Text>
      </View>
    );
  }

  const bus = answer.routeId ?? route;
  const heading = answer.direction ? DIRECTION_NAMES[answer.direction] : undefined;
  const toward = answer.destination ? `toward ${answer.destination}` : undefined;
  const stopName = stop?.name ?? answer.stopName;
  const [next, ...later] = minutes;
  return (
    <View style={styles.answer} accessibilityLiveRegion="polite">
      <Text style={styles.sentence}>{['Bus', bus, heading, toward].filter(Boolean).join(' ')}</Text>
      {stopName ? <Text style={styles.detail}>at {stopName}</Text> : null}
      <View style={styles.times}>
        <Text style={styles.next}>{next <= 0 ? 'Due now' : `${next} min`}</Text>
        {later.length > 0 ? (
          <Text style={styles.later}>then {later.map(m => `${m} min`).join(', ')}</Text>
        ) : null}
        {answer.delayed ? <Text style={styles.delayed}>Delayed</Text> : null}
      </View>
      {stop ? (
        <Pressable onPress={() => onShowStop(stop, bus)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>Show stop and directions</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The user's position as a place to search from, or a reason it can't be. */
async function nearMe(): Promise<{near: [number, number]}> {
  if ((await requestLocationPermission()) !== 'granted') {
    throw new Error('Enter a stop, or allow location to use the closest one.');
  }
  const {longitude, latitude} = await getCurrentPosition({timeoutMs: 12_000});
  if (!isInsideBounds([longitude, latitude], CHICAGO_BOUNDS)) {
    throw new Error("You're outside Chicago, so enter a stop.");
  }
  return {near: [longitude, latitude]};
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    panel: {
      ...inked(theme),
      borderRadius: 20,
      padding: 14,
      gap: 10,
    },
    header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
    title: {...ROUNDED, fontSize: 17, fontWeight: '800', color: theme.text},
    close: {...ROUNDED, fontSize: 18, color: theme.muted, paddingHorizontal: 4},
    fields: {flexDirection: 'row', gap: 8},
    input: {
      borderWidth: 2,
      backgroundColor: theme.fill,
      borderColor: theme.line,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 10,
      ...ROUNDED, fontSize: 15,
      color: theme.text,
    },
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
    chipActive: {backgroundColor: theme.action},
    chipText: {...ROUNDED, fontSize: 13, fontWeight: '500', color: theme.textSoft},
    chipTextActive: {color: theme.onAction},
    button: {
      backgroundColor: theme.action,
      borderRadius: 10,
      paddingVertical: 11,
      alignItems: 'center',
    },
    buttonDisabled: {opacity: 0.4},
    buttonText: {color: theme.onAction, ...ROUNDED, fontSize: 15, fontWeight: '600'},
    answer: {gap: 3},
    sentence: {...ROUNDED, fontSize: 15, lineHeight: 21, color: theme.text},
    detail: {...ROUNDED, fontSize: 14, color: theme.muted},
    times: {flexDirection: 'row', alignItems: 'baseline', gap: 8, marginVertical: 2},
    next: {...ROUNDED, fontSize: 26, fontWeight: '700', color: theme.link},
    later: {...ROUNDED, fontSize: 15, color: theme.textSoft},
    delayed: {...ROUNDED, fontSize: 13, fontWeight: '600', color: theme.warning},
    link: {...ROUNDED, fontSize: 14, fontWeight: '600', color: theme.link, paddingVertical: 4},
    error: {...ROUNDED, fontSize: 13, color: theme.error},
  });
