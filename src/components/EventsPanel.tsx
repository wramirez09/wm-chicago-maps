import React, {useMemo, useState} from 'react';
import {ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View} from 'react-native';

import {HIGHLIGHT, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';
import type {Coordinates} from '../lib/device/location';
import {type DayOption, distanceLabel, type EventGroup, eventsCredit, whenLabel} from '../lib/events';
import {Choices} from './Choices';
import {InkButton} from './InkButton';
import {TicketIcon} from './tabIcons';

type Props = {
  days: DayOption[];
  day: string;
  onDay: (day: string) => void;
  events: EventGroup[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  from: Coordinates | null;
  onOpen: (event: EventGroup) => void;
};

const FILTERS = ['All', 'Free'] as const;

/** What's on, one day at a time. */
export function EventsPanel({days, day, onDay, events, loading, failed, onRetry, from, onOpen}: Props) {
  const styles = useThemedStyles(createStyles);
  const [filter, setFilter] = useState<string>('All');
  const shown = useMemo(
    () => (filter === 'Free' ? events.filter(event => event.free) : events),
    [events, filter],
  );

  const credit = eventsCredit(shown);

  return (
    <View style={styles.panel}>
      <Text style={styles.title} accessibilityRole="header">
        What’s on
      </Text>
      <View style={styles.days}>
        {days.map(option => {
          const active = option.day === day;
          return (
            <Pressable
              key={option.day}
              onPress={() => onDay(option.day)}
              style={[styles.day, active && styles.dayActive]}
              accessibilityRole="radio"
              accessibilityLabel={`${option.name} ${option.date}`}
              accessibilityState={{checked: active}}>
              <Text style={[styles.dayName, active && styles.onHighlight]}>{option.name}</Text>
              <Text style={[styles.dayDate, active && styles.onHighlight]}>{option.date}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.filters}>
        <Choices options={FILTERS} chosen={[filter]} onPress={setFilter} role="radio" />
        {credit ? <Text style={styles.credit}>{credit}</Text> : null}
      </View>
      <FlatList
        data={shown}
        keyExtractor={event => event.key}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({item}) => <EventRow event={item} from={from} onPress={onOpen} />}
        ListEmptyComponent={
          <EventsNote
            loading={loading}
            failed={failed}
            onRetry={onRetry}
            text={
              filter === 'Free' && events.length > 0
                ? 'Nothing marked free on this day.'
                : 'Nothing listed for this day.'
            }
          />
        }
      />
    </View>
  );
}

type NoteProps = {loading: boolean; failed: boolean; onRetry: () => void; text: string};

/** In place of events: why there are none. */
export function EventsNote({loading, failed, onRetry, text}: NoteProps) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  if (loading) {
    return <ActivityIndicator color={theme.muted} />;
  }
  return failed ? (
    <View style={styles.empty}>
      <Text style={styles.note}>Events could not be loaded.</Text>
      <InkButton text="Try again" onPress={onRetry} />
    </View>
  ) : (
    <Text style={styles.note}>{text}</Text>
  );
}

type RowProps = {
  event: EventGroup;
  from: Coordinates | null;
  onPress: (event: EventGroup) => void;
  /** Whether it is open beside the list. */
  selected?: boolean;
};

export function EventRow({event, from, onPress, selected}: RowProps) {
  const styles = useThemedStyles(createStyles);
  const place = [event.venue, from && distanceLabel(from, event.coordinates)].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => onPress(event)}
      style={[styles.row, selected !== undefined && styles.rowRoom, selected && styles.rowOpen]}
      accessibilityRole="button"
      accessibilityLabel={[event.title, whenLabel(event), place, event.free && 'Free'].filter(Boolean).join(', ')}
      accessibilityState={{selected: Boolean(selected)}}>
      <View style={styles.tile}>
        <TicketIcon color={ON_HIGHLIGHT} />
      </View>
      <View style={styles.words}>
        <Text style={styles.when}>{whenLabel(event)}</Text>
        <Text style={styles.name} numberOfLines={2}>
          {event.title}
        </Text>
        <Text style={styles.place} numberOfLines={1}>
          {place}
        </Text>
        {event.free ? <Text style={styles.free}>Free</Text> : null}
      </View>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    panel: {
      flex: 1,
      backgroundColor: theme.surface,
      borderWidth: 2.5,
      borderBottomWidth: 0,
      borderColor: theme.ink,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingTop: 14,
      paddingHorizontal: 14,
      gap: 12,
    },
    title: {...ROUNDED, fontSize: 22, fontWeight: '800', color: theme.text},
    days: {flexDirection: 'row', gap: 6},
    day: {
      flex: 1,
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 16,
      borderWidth: 2.5,
      borderColor: theme.fill,
      backgroundColor: theme.fill,
    },
    dayActive: {backgroundColor: HIGHLIGHT, borderColor: theme.ink},
    dayName: {...ROUNDED, fontSize: 12, fontWeight: '800', color: theme.muted},
    dayDate: {...ROUNDED, fontSize: 17, fontWeight: '800', color: theme.text},
    onHighlight: {color: ON_HIGHLIGHT},
    filters: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
    credit: {...ROUNDED, fontSize: 12, color: theme.muted},
    list: {paddingTop: 2, paddingBottom: 16, gap: 14},
    empty: {alignItems: 'flex-start', gap: 12},
    note: {...ROUNDED, fontSize: 15, color: theme.muted},
    row: {flexDirection: 'row', alignItems: 'center', gap: 12},
    rowRoom: {marginHorizontal: -10, padding: 10, borderRadius: 20},
    rowOpen: {backgroundColor: theme.fill},
    tile: {
      width: 56,
      height: 56,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 16,
      borderWidth: 2.5,
      borderColor: theme.ink,
      backgroundColor: '#ff5f9e',
    },
    words: {flex: 1, gap: 1},
    when: {...ROUNDED, fontSize: 13, fontWeight: '800', color: theme.link},
    name: {...ROUNDED, fontSize: 16, lineHeight: 21, fontWeight: '800', color: theme.text},
    place: {...ROUNDED, fontSize: 13, fontWeight: '600', color: theme.muted},
    free: {...ROUNDED, fontSize: 13, fontWeight: '700', color: theme.textSoft},
  });
