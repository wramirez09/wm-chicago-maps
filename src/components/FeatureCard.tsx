import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import type {EventGroup} from '../lib/events';
import type {ReviewSubject} from '../lib/reviewDrafts';
import type {Tracked} from '../lib/tracking';
import {ContactDetails, type ContactSubject} from './ContactDetails';
import {type LiveDetail, SelectionDetails} from './SelectionDetails';
import {inked, ROUNDED, type Theme, useThemedStyles} from '../config/theme';

/** Whatever the user last tapped on the map, flattened for display. */
export type MapSelection = {
  title: string;
  subtitle: string;
  /** Swatch colour, so the card reads as belonging to the layer it came from. */
  accent: string;
  /** Extra facts, one per line — dock counts, licence type, address. */
  details?: string[];
  /** Where the feature is, so the card can offer directions to it. */
  coordinates?: [number, number];
  /** Which live feed to load for this feature, if any. */
  live?: LiveDetail;
  /** Buses or trains to show moving on the map while this is open. */
  tracked?: Tracked;
  /** What to look up an address, phone and website for. */
  contact?: ContactSubject;
  /** Set when this is something people can review. */
  review?: ReviewSubject;
  /** The event this is, when it is one. */
  event?: EventGroup;
};

type Props = {
  selection: MapSelection;
  onDismiss: () => void;
  /** Rendered under the details — MapScreen supplies the directions action. */
  footer?: React.ReactNode;
};

export function FeatureCard({selection, onDismiss, footer}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card}>
      <View style={[styles.swatch, {backgroundColor: selection.accent}]} />
      <View style={styles.text}>
        <Text style={styles.name}>{selection.title}</Text>
        {selection.subtitle ? (
          <Text style={styles.subtitle}>{selection.subtitle}</Text>
        ) : null}
        {selection.details?.map(line => (
          <Text key={line} style={styles.detail}>
            {line}
          </Text>
        ))}
        {selection.contact ? <ContactDetails subject={selection.contact} /> : null}
        {selection.live ? <SelectionDetails detail={selection.live} /> : null}
        {footer}
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Dismiss">
        <Text style={styles.dismiss}>✕</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      // Top-aligned now that the card can grow; centred looked wrong once live
      // details pushed it to several lines.
      alignItems: 'flex-start',
      gap: 12,
      ...inked(theme),
      borderRadius: 20,
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    swatch: {width: 6, alignSelf: 'stretch', borderRadius: 3},
    text: {flex: 1},
    name: {...ROUNDED, fontSize: 17, fontWeight: '800', color: theme.text},
    subtitle: {marginTop: 2, ...ROUNDED, fontSize: 14, color: theme.muted},
    detail: {marginTop: 4, ...ROUNDED, fontSize: 13, color: theme.textSoft},
    dismiss: {...ROUNDED, fontSize: 18, color: theme.muted, paddingHorizontal: 4},
  });
