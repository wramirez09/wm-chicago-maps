import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {useLayers} from '../api/hooks';
import {
  LAYER_LABEL,
  LAYER_ORDER,
  LAYER_SOURCES,
  type LayerVisibility,
} from '../config/layers';
import {type EventGroup, hasJamBase} from '../lib/events';
import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import {EventsCredit} from './EventsCredit';

type Props = {
  visibility: LayerVisibility;
  /** The events on the map, whose source may ask for a credit too. */
  events?: readonly EventGroup[];
};

/**
 * Credit for the overlay data currently on the map.
 *
 * The attribution is not a constant: it comes from `GET /v1/layers`, per layer,
 * and the layers do not share one. Expressways and Metra are OpenStreetMap, the
 * bus layers are the CTA's own published data, and rail stations are both — OSM
 * geometry with CTA stop ids. Displaying one hardcoded OSM line would credit
 * the wrong source for half the map and would silently go stale the first time
 * a layer changed upstream.
 *
 * Collapsed it is one line, because this sits over the map; tapping expands it
 * to the full per-layer list. Only layers that are switched on are credited —
 * an attribution for data that is not being shown is noise.
 */
export function LayerAttribution({visibility, events = []}: Props) {
  const styles = useThemedStyles(createStyles);
  const index = useLayers();
  const [expanded, setExpanded] = useState(false);

  const credits = useMemo(() => {
    if (!index.data) {
      return [];
    }
    const byKey = new Map(index.data.layers.map(meta => [meta.key, meta]));

    // Grouped by attribution text rather than listed per layer: with rail on,
    // "lines" and "stations" would otherwise repeat the same OSM sentence.
    const grouped = new Map<string, string[]>();
    for (const layer of LAYER_ORDER) {
      if (!visibility[layer]) {
        continue;
      }
      for (const source of LAYER_SOURCES[layer] ?? []) {
        const attribution = byKey.get(source)?.attribution;
        if (!attribution) {
          continue;
        }
        const labels = grouped.get(attribution) ?? [];
        if (!labels.includes(LAYER_LABEL[layer])) {
          labels.push(LAYER_LABEL[layer]);
        }
        grouped.set(attribution, labels);
      }
    }
    return [...grouped].map(([attribution, labels]) => ({attribution, labels}));
  }, [index.data, visibility]);

  if (credits.length === 0 && !hasJamBase(events)) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      {credits.length > 0 ? (
        <Pressable
          testID="layer-attribution"
          onPress={() => setExpanded(previous => !previous)}
          accessibilityRole="button"
          accessibilityLabel={
            expanded ? 'Hide map data credits' : 'Show map data credits'
          }>
          {expanded ? (
            <View style={styles.list}>
              {credits.map(({attribution, labels}) => (
                <Text key={attribution} style={styles.text}>
                  <Text style={styles.label}>{labels.join(', ')}: </Text>
                  {attribution}
                </Text>
              ))}
            </View>
          ) : (
            <Text style={styles.text} numberOfLines={1}>
              {summarize(credits)}
            </Text>
          )}
        </Pressable>
      ) : null}
      {/* Always in view, and a link of its own: its terms ask for that. */}
      <EventsCredit events={events} small />
    </View>
  );
}

/**
 * The collapsed line. One source is named outright; more than one is counted,
 * since two full attributions do not fit on a phone in one line and a
 * truncated credit credits nobody.
 */
function summarize(credits: {attribution: string}[]): string {
  if (credits.length === 1) {
    return `Data: ${credits[0].attribution}`;
  }
  return `Data: ${credits.length} sources — tap for credits`;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    wrapper: {
      alignSelf: 'flex-start',
      maxWidth: '78%',
      backgroundColor: theme.surface,
      borderRadius: 9,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    list: {gap: 4},
    text: {...ROUNDED, fontSize: 10, lineHeight: 14, color: theme.textSoft},
    label: {fontWeight: '700', color: theme.textSoft},
  });
