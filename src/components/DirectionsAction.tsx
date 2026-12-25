import React, {useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import type {RouteData, RouteMode} from '../api/route';
import {formatDistance, formatDuration} from '../lib/format';
import {TransitSteps} from './TransitSteps';
import {themed, useTheme} from '../theme/ThemeContext';

type Props = {
  /** The mode last asked for; null before any request. */
  mode: RouteMode | null;
  route: RouteData | null;
  loading: boolean;
  error: string | null;
  onRequest: (mode: RouteMode) => void;
  onClear: () => void;
};

const MODES: {mode: RouteMode; icon: string; label: string; accessibilityLabel: string}[] = [
  {mode: 'walk', icon: '🚶', label: 'Walk', accessibilityLabel: 'Walking directions here'},
  {mode: 'transit', icon: '🚆', label: 'Transit', accessibilityLabel: 'Public transit directions here'},
  {mode: 'drive', icon: '🚗', label: 'Drive', accessibilityLabel: 'Driving directions here'},
];

/** Routes from the user's location to the selected feature, by a chosen mode. */
export function DirectionsAction({mode, route, loading, error, onRequest, onClear}: Props) {
  const styles = useStyles();
  const {colors} = useTheme();
  const [stepsOpen, setStepsOpen] = useState(false);
  const steps = route?.legs.flatMap(leg => leg.instructions) ?? [];
  // Walking or driving is one list of turns; a trip with a ride in it reads
  // better one part at a time.
  const grouped = route?.legs.some(leg => leg.mode !== 'walk' && leg.mode !== 'drive') ?? false;

  return (
    <View style={styles.wrapper}>
      <View style={styles.modes}>
        {MODES.map(option => {
          const active = option.mode === mode;
          // Before a choice every mode is an equal offer; after one, the
          // others step back so the active one is clear.
          const filled = active || mode === null;
          return (
            <Pressable
              key={option.mode}
              // Other modes stay tappable while one loads: a slow transit
              // lookup should not stop someone from switching to walking.
              disabled={active && (loading || route !== null)}
              onPress={() => onRequest(option.mode)}
              style={[styles.button, !filled && styles.buttonIdle]}
              accessibilityRole="button"
              accessibilityState={{selected: active, busy: active && loading}}
              accessibilityLabel={option.accessibilityLabel}>
              {active && loading ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={[styles.buttonText, !filled && styles.buttonTextIdle]} numberOfLines={1}>
                  {option.icon} {option.label}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {route ? (
        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            {formatDuration(route.durationSeconds)} · {formatDistance(route.distanceMeters)}
          </Text>
          <View style={styles.links}>
            {steps.length > 0 ? (
              <Pressable
                onPress={() => setStepsOpen(open => !open)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityState={{expanded: stepsOpen}}>
                <Text style={styles.link}>{stepsOpen ? 'Hide steps' : 'Steps'}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onClear} hitSlop={8} accessibilityRole="button">
              <Text style={styles.link}>Clear</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {route && stepsOpen && steps.length > 0 ? (
        <ScrollView style={grouped ? styles.groupedSteps : styles.steps} testID="route-steps">
          {grouped ? (
            <TransitSteps legs={route.legs} />
          ) : (
            steps.map((step, index) => (
              <Text key={index} style={styles.step}>
                {index + 1}. {step}
              </Text>
            ))
          )}
        </ScrollView>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const useStyles = themed(colors =>
  StyleSheet.create({
    wrapper: {marginTop: 10, gap: 8},
    modes: {flexDirection: 'row', gap: 6},
    button: {
      flex: 1,
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonIdle: {backgroundColor: colors.primarySoft},
    buttonText: {color: colors.onPrimary, fontSize: 14, fontWeight: '600'},
    buttonTextIdle: {color: colors.link},
    summary: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
    summaryText: {fontSize: 14, fontWeight: '600', color: colors.summary},
    links: {flexDirection: 'row', gap: 16},
    link: {fontSize: 13, color: colors.link, fontWeight: '600'},
    // Short enough that the card never covers the route it describes.
    steps: {maxHeight: 150},
    // Taller, so a walk, ride, walk trip fits without scrolling.
    groupedSteps: {maxHeight: 230},
    step: {fontSize: 13, color: colors.textBody, lineHeight: 18, marginBottom: 4},
    error: {fontSize: 12, color: colors.error},
  }),
);
