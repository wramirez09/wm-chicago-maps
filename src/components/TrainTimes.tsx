import { CTA_LINE_COLORS } from '@wm/shared';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useArrivals } from '../api/hooks';
import { nearMe } from '../lib/device/nearMe';
import {
  findStations,
  groupTrains,
  nearestStation,
  type Station,
  type TrainGroup,
} from '../lib/stations';
import {useTimesStyles} from './timesStyles';
import {themed, useTheme} from '../theme/ThemeContext';
import {lineColor} from '../theme/palettes';

export type TrainAnswer = { station: Station; lines: string[] };

type Props = {
  /** Hidden rather than unmounted, so the last answer is there on return. */
  visible: boolean;
  stations: readonly Station[];
  onShowStation: (station: Station) => void;
  /** The station and lines showing, or null, so the map can follow. */
  onAnswer: (answer: TrainAnswer | null) => void;
};

const MAX_SUGGESTIONS = 5;

/**
 * "When's the next train?" at a named station, or the closest one when none is
 * given. Stations are matched on the phone; only the arrivals are requested,
 * and they stay current while the panel is open.
 */
export function TrainTimes({
  visible,
  stations,
  onShowStation,
  onAnswer,
}: Props) {
  const styles = useStyles();
  const timesStyles = useTimesStyles();
  const {name: theme, colors} = useTheme();
  const [typed, setTyped] = useState('');
  const [station, setStation] = useState<Station | null>(null);
  const [miles, setMiles] = useState<number | null>(null);
  const [line, setLine] = useState<string | undefined>();
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Bumped when the question changes, so a slow fix never replaces a newer one.
  const question = useRef(0);
  const arrivals = useArrivals(station?.id ?? null, 'rail', {
    enabled: visible,
  });

  useEffect(() => {
    onAnswer(
      station ? { station, lines: line ? [line] : station.lines } : null,
    );
  }, [line, onAnswer, station]);
  useEffect(
    () => () => {
      question.current += 1;
    },
    [],
  );

  const matches = useMemo(
    () => findStations(stations, typed),
    [stations, typed],
  );

  const reset = () => {
    question.current += 1;
    setStation(null);
    setMiles(null);
    setLine(undefined);
    setLocating(false);
    setMessage(null);
  };

  const choose = (chosen: Station, away: number | null = null) => {
    reset();
    Keyboard.dismiss();
    setTyped(chosen.name);
    setStation(chosen);
    setMiles(away);
  };

  const ask = async () => {
    if (stations.length === 0) {
      setMessage("Stations haven't loaded yet. Try again in a moment.");
      return;
    }
    if (typed.trim()) {
      if (matches.length === 1) {
        choose(matches[0]);
      } else {
        setMessage(
          matches.length === 0
            ? `No CTA station called "${typed.trim()}".`
            : 'More than one station matches. Pick one above.',
        );
      }
      return;
    }

    reset();
    Keyboard.dismiss();
    const asked = question.current;
    setLocating(true);
    try {
      const nearest = nearestStation(stations, await nearMe('station'));
      if (asked === question.current && nearest) {
        choose(nearest.station, nearest.miles);
      }
    } catch (reason) {
      if (asked === question.current) {
        setLocating(false);
        setMessage(
          reason instanceof Error
            ? reason.message
            : 'Could not get your location.',
        );
      }
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <>
      <TextInput
        style={timesStyles.input}
        value={typed}
        onChangeText={text => {
          reset();
          setTyped(text);
        }}
        placeholder="Near me, or a station like Belmont"
        placeholderTextColor={colors.muted}
        keyboardAppearance={theme === 'neon' ? 'dark' : 'default'}
        accessibilityLabel="Station. Leave empty for the closest one"
        autoCapitalize="words"
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        onSubmitEditing={ask}
      />

      {station
        ? null
        : matches.slice(0, MAX_SUGGESTIONS).map(match => (
            <Pressable
              key={match.id}
              onPress={() => choose(match)}
              style={styles.suggestion}
              accessibilityRole="button"
              accessibilityLabel={`${match.name}, ${match.lines.join(', ')}`}
            >
              <Text style={styles.suggestionText} numberOfLines={1}>
                {match.name}
              </Text>
              <View style={styles.dots}>
                {match.lines.map(name => (
                  <LineDot key={name} line={name} />
                ))}
              </View>
            </Pressable>
          ))}

      {station && station.lines.length > 1 ? (
        <View style={styles.lines}>
          {[undefined, ...station.lines].map(name => {
            const active = name === line;
            return (
              <Pressable
                key={name ?? 'all'}
                onPress={() => setLine(name)}
                style={[styles.lineChip, active && timesStyles.chipActive]}
                accessibilityRole="button"
                accessibilityLabel={name ? `${name} Line` : 'All lines'}
                accessibilityState={{ selected: active }}
              >
                {name ? <LineDot line={name} /> : null}
                <Text
                  style={[
                    timesStyles.chipText,
                    active && timesStyles.chipTextActive,
                  ]}
                >
                  {name ?? 'All'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {station ? null : (
        <Pressable
          disabled={locating}
          onPress={ask}
          style={timesStyles.button}
          accessibilityRole="button"
          accessibilityLabel="Get train times"
          accessibilityState={{ disabled: locating, busy: locating }}
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={timesStyles.buttonText}>Get train times</Text>
          )}
        </Pressable>
      )}

      {message ? <Text style={timesStyles.error}>{message}</Text> : null}

      {station ? (
        <View style={timesStyles.answer}>
          {miles === null ? null : (
            <Text
              style={timesStyles.detail}
            >{`Closest station · ${miles.toFixed(1)} mi away`}</Text>
          )}
          <Trains
            groups={
              arrivals.data ? groupTrains(arrivals.data.arrivals, line) : null
            }
            failed={arrivals.isError}
            line={line}
          />
          <Pressable
            onPress={() => onShowStation(station)}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={timesStyles.link}>Show station and directions</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}

function Trains({
  groups,
  failed,
  line,
}: {
  groups: TrainGroup[] | null;
  failed: boolean;
  line?: string;
}) {
  const styles = useStyles();
  const timesStyles = useTimesStyles();
  const {colors} = useTheme();
  if (failed) {
    return (
      <Text style={timesStyles.error}>
        Train times are unavailable right now.
      </Text>
    );
  }
  if (!groups) {
    return (
      <ActivityIndicator style={styles.loading} size="small" color={colors.faint} />
    );
  }
  if (groups.length === 0) {
    return (
      <Text style={timesStyles.sentence}>
        {line
          ? `No ${line} Line trains listed right now.`
          : 'No trains listed right now.'}
      </Text>
    );
  }
  return (
    // A Loop station has a dozen destinations; the map still has to show.
    <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
      {groups.map(
        ({ key, line: name, destination, trains: [next, ...later] }) => {
          const note = [
            later.length > 0
              ? `then ${later.map(t => `${t.minutes} min`).join(', ')}`
              : '',
            next.live ? '' : 'scheduled',
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <View key={key} style={styles.row}>
              <LineDot line={name} />
              <View style={styles.rowText}>
                <Text style={timesStyles.sentence}>
                  {destination ? `${name} to ${destination}` : `${name} Line`}
                </Text>
                {note ? <Text style={styles.later}>{note}</Text> : null}
                {next.delayed ? (
                  <Text style={timesStyles.delayed}>Delayed</Text>
                ) : null}
              </View>
              <Text style={styles.next}>
                {next.minutes <= 0 ? 'Due' : `${next.minutes} min`}
              </Text>
            </View>
          );
        },
      )}
    </ScrollView>
  );
}

function LineDot({ line }: { line: string }) {
  const styles = useStyles();
  const {name, colors} = useTheme();
  const official = (CTA_LINE_COLORS as Record<string, string>)[line];
  const color = official ? lineColor(name, official) : colors.muted;
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

const useStyles = themed(colors =>
  StyleSheet.create({
    suggestion: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingVertical: 7,
      paddingHorizontal: 4,
    },
    suggestionText: { flexShrink: 1, fontSize: 15, color: colors.text },
    dots: { flexDirection: 'row', gap: 4 },
    dot: { width: 12, height: 12, borderRadius: 6 },
    lines: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    lineChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderRadius: 14,
      paddingVertical: 6,
      paddingHorizontal: 10,
      backgroundColor: colors.sunken,
    },
    loading: { alignSelf: 'flex-start', marginVertical: 8 },
    list: { maxHeight: 210 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 5,
    },
    rowText: { flex: 1 },
    later: { fontSize: 13, color: colors.muted },
    next: { fontSize: 19, fontWeight: '700', color: colors.times },
  }),
);
