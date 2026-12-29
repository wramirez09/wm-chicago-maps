import React from 'react';
import {Linking, Share, StyleSheet, Text, View} from 'react-native';

import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import type {Coordinates} from '../lib/device/location';
import {clock, distanceLabel, type EventGroup, hasStarted, whenLabel} from '../lib/events';
import type {ReviewDraft, ReviewSubject} from '../lib/reviewDrafts';
import {EventsCredit} from './EventsCredit';
import {InkButton} from './InkButton';
import {Page} from './Page';
import {ReviewsSection} from './ReviewParts';

type Props = {
  event: EventGroup;
  /** "Today" or "Sat 26". */
  dayName: string;
  from: Coordinates | null;
  draft: ReviewDraft | undefined;
  onClose?: () => void;
  /** Beside the list on a tablet, rather than over everything. */
  inset?: boolean;
  /** Whether the map or list beside it already shows the credit its source needs. */
  credited?: boolean;
  onDirections: (event: EventGroup) => void;
  onWrite: (subject: ReviewSubject) => void;
};

/** Everything the listing says about one event. */
export function EventPage({event, dayName, from, draft, onClose, inset, credited, onDirections, onWrite}: Props) {
  const styles = useThemedStyles(createStyles);
  const when = event.ongoing ? whenLabel(event) : `${dayName}, ${whenLabel(event)}`;
  const {url} = event;
  return (
    <Page
      title="Event"
      closeLabel="Close event"
      onClose={onClose}
      inset={inset}
      footer={
        <View style={styles.actions}>
          <InkButton main grow text="Directions" onPress={() => onDirections(event)} />
          {url ? (
            <InkButton
              text="Share"
              onPress={() => {
                Share.share({message: `${event.title}\n${when}\n${url}`}).catch(() => {});
              }}
            />
          ) : null}
        </View>
      }>
      <View style={styles.top}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.when}>{event.free ? `${when} · Free` : when}</Text>
        <Text style={styles.venue}>
          {[event.venue, from && distanceLabel(from, event.coordinates)].filter(Boolean).join(' · ')}
        </Text>
      </View>

      {event.times.length > 1 ? (
        <View style={styles.times}>
          <Text style={styles.heading} accessibilityRole="header">
            {event.times.length} times
          </Text>
          <Text style={styles.text}>{event.times.map(time => clock(time.start)).join(' · ')}</Text>
        </View>
      ) : null}

      {url ? (
        <InkButton
          text={`See it on ${siteName(url)}`}
          accessibilityRole="link"
          onPress={() => {
            Linking.openURL(url).catch(() => {});
          }}
        />
      ) : null}

      {hasStarted(event, Date.now()) || draft ? (
        <ReviewsSection
          subject={{key: `event:${event.key}`, title: event.title, subtitle: event.venue ?? 'Event'}}
          draft={draft}
          onWrite={onWrite}
        />
      ) : (
        <Text style={styles.note}>You can review this once it has started.</Text>
      )}

      {credited ? null : <EventsCredit events={[event]} />}
    </Page>
  );
}

/** "ticketmaster.com" from a listing's address. */
function siteName(url: string): string {
  return /^https?:\/\/(?:www\.)?([^/:?#]+)/.exec(url)?.[1] ?? 'its website';
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    actions: {flexDirection: 'row', gap: 10},
    top: {gap: 4},
    title: {...ROUNDED, fontSize: 25, lineHeight: 31, fontWeight: '800', color: theme.text},
    when: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '800', color: theme.link},
    venue: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '600', color: theme.textSoft},
    times: {gap: 6, padding: 12, borderRadius: 18, backgroundColor: theme.fill},
    heading: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    text: {...ROUNDED, fontSize: 14, lineHeight: 22, color: theme.textSoft},
    note: {...ROUNDED, fontSize: 14, color: theme.muted},
  });
