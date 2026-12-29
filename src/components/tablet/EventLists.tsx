import React from 'react';
import {FlatList, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {HIGHLIGHT, inked, ON_HIGHLIGHT, ROUNDED, type Theme, useThemedStyles} from '../../config/theme';
import type {Coordinates} from '../../lib/device/location';
import {type EventFilters, hasMoreFilters, sectionsOf} from '../../lib/eventFilters';
import {type DayOption, distanceLabel, type EventGroup, whenLabel} from '../../lib/events';
import {EventsCredit} from '../EventsCredit';
import {EventRow, EventsNote} from '../EventsPanel';
import {TicketIcon} from '../tabIcons';
import {DayChoices, EventSearch, FilterBar, FilterButton, TimeChoices, TypeChoices} from './EventControls';

export type EventListProps = {
  /** Those that pass the filters. */
  events: EventGroup[];
  /** How many there are without the filters. */
  total: number;
  filters: EventFilters;
  onFilters: (filters: EventFilters) => void;
  onMore: () => void;
  days: DayOption[];
  day: string;
  onDay: (day: string) => void;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  from: Coordinates | null;
  /** Whether the map beside it already shows the credit its events need. */
  credited: boolean;
  /** The one that is open beside the list. */
  open: EventGroup | null;
  onOpen: (event: EventGroup) => void;
};

const COLUMNS = 3;

function Note({loading, failed, onRetry, total}: EventListProps) {
  return (
    <EventsNote
      loading={loading}
      failed={failed}
      onRetry={onRetry}
      text={total > 0 ? 'Nothing matches these filters on this day.' : 'Nothing listed for this day.'}
    />
  );
}

type HeadingProps = {title: string; onAll?: () => void};

function Heading({title, onAll}: HeadingProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.heading}>
      <Text style={styles.headingText} accessibilityRole="header">
        {title}
      </Text>
      {onAll ? (
        <Pressable onPress={onAll} hitSlop={14} accessibilityRole="button" accessibilityLabel="See all events">
          <Text style={styles.link}>See all</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** What is on, under the search field of a tablet on its side. */
export function NearbyList(props: EventListProps & {title: string; onAll: () => void}) {
  const {title, onAll, events, open, onOpen, from, credited} = props;
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.fill}>
      <Heading title={title} onAll={onAll} />
      <FlatList
        data={events}
        keyExtractor={event => event.key}
        contentContainerStyle={styles.rows}
        keyboardShouldPersistTaps="handled"
        renderItem={({item}) => <EventRow event={item} from={from} onPress={onOpen} selected={item.key === open?.key} />}
        ListEmptyComponent={<Note {...props} />}
      />
      {credited ? null : <EventsCredit events={events} />}
    </View>
  );
}

/** What is on, in the sheet of an upright tablet. Search and filters stay put above the cards. */
export function NearbyGrid(props: EventListProps & {title: string; onAll: () => void}) {
  const {title, onAll, events, onOpen, from, filters, onFilters, onMore, credited} = props;
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.fill, styles.wide]}>
      <Heading title={title} onAll={onAll} />
      <FilterBar filters={filters} onFilters={onFilters} onMore={onMore} />
      <FlatList
        data={events}
        numColumns={COLUMNS}
        keyExtractor={event => event.key}
        columnWrapperStyle={styles.cards}
        contentContainerStyle={styles.grid}
        keyboardShouldPersistTaps="handled"
        renderItem={({item, index}) => (
          <>
            <EventCard event={item} from={from} onPress={onOpen} />
            {index === events.length - 1 ? <Gaps count={(COLUMNS - (events.length % COLUMNS)) % COLUMNS} /> : null}
          </>
        )}
        ListEmptyComponent={<Note {...props} />}
      />
      {credited ? null : <EventsCredit events={events} />}
    </View>
  );
}

/** Keeps the cards of a short last row as wide as the rest. */
function Gaps({count}: {count: number}) {
  const styles = useThemedStyles(createStyles);
  return Array.from({length: count}, (_, index) => <View key={index} style={styles.fill} />);
}

/** The Events tab's list, with every filter that fits. */
export function EventsColumn(props: EventListProps) {
  const {events, open, onOpen, from, filters, onFilters, onMore, days, day, onDay, credited} = props;
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.fill, styles.column]}>
      <Text style={styles.title} accessibilityRole="header">
        What’s on
      </Text>
      <View style={styles.searchRow}>
        <EventSearch filters={filters} onFilters={onFilters} />
        <FilterButton on={hasMoreFilters({...filters, time: 'Any time'})} onPress={onMore} />
      </View>
      <DayChoices days={days} day={day} onDay={onDay} />
      <TimeChoices filters={filters} onFilters={onFilters} />
      <View style={styles.heading}>
        <TypeChoices filters={filters} onFilters={onFilters} />
      </View>
      <FlatList
        data={events}
        keyExtractor={event => event.key}
        contentContainerStyle={styles.rows}
        keyboardShouldPersistTaps="handled"
        renderItem={({item}) => <EventRow event={item} from={from} onPress={onOpen} selected={item.key === open?.key} />}
        ListEmptyComponent={<Note {...props} />}
      />
      {credited ? null : <EventsCredit events={events} />}
    </View>
  );
}

/** Everything on that day, by when it starts. */
export function AllEvents(props: EventListProps & {title: string; onBack: () => void}) {
  const {title, onBack, events, onOpen, from, filters, onFilters, onMore} = props;
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.fill, styles.wide]}>
      <View style={styles.heading}>
        <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
          <View style={styles.chevron} />
        </Pressable>
        <Text style={[styles.title, styles.fill]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.count}>{counted(events.length)}</Text>
      </View>
      <FilterBar filters={filters} onFilters={onFilters} onMore={onMore} />
      <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled">
        {events.length === 0 ? <Note {...props} /> : null}
        {sectionsOf(events).map(section => (
          <View key={section.title} style={styles.section}>
            <View style={styles.sectionTop}>
              <Text style={styles.headingText} accessibilityRole="header">
                {section.title}
              </Text>
              <Text style={styles.count}>{counted(section.events.length)}</Text>
            </View>
            {rowsOf(section.events).map(row => (
              <View key={row[0].key} style={styles.cards}>
                {row.map(event => (
                  <EventCard key={event.key} event={event} from={from} onPress={onOpen} />
                ))}
                <Gaps count={COLUMNS - row.length} />
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
      <EventsCredit events={events} />
    </View>
  );
}

const counted = (count: number) => `${count} ${count === 1 ? 'event' : 'events'}`;

const rowsOf = (events: EventGroup[]) =>
  Array.from({length: Math.ceil(events.length / COLUMNS)}, (_, row) =>
    events.slice(row * COLUMNS, (row + 1) * COLUMNS),
  );

type CardProps = {event: EventGroup; from: Coordinates | null; onPress: (event: EventGroup) => void};

/** One event in a grid. The listings have no pictures, so the time leads. */
function EventCard({event, from, onPress}: CardProps) {
  const styles = useThemedStyles(createStyles);
  const place = [from && distanceLabel(from, event.coordinates), event.venue].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => onPress(event)}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={[event.title, whenLabel(event), place, event.free && 'Free'].filter(Boolean).join(', ')}>
      <View style={styles.band}>
        <TicketIcon color={ON_HIGHLIGHT} />
        <Text style={styles.when} numberOfLines={1}>
          {whenLabel(event)}
        </Text>
        {event.free ? <Text style={styles.free}>Free</Text> : null}
      </View>
      <View style={styles.words}>
        <Text style={styles.name} numberOfLines={2}>
          {event.title}
        </Text>
        <Text style={styles.place} numberOfLines={1}>
          {place}
        </Text>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: {flex: 1},
    wide: {gap: 16, paddingHorizontal: 24},
    column: {gap: 12},
    title: {...ROUNDED, fontSize: 25, lineHeight: 31, fontWeight: '800', color: theme.text},
    heading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12},
    headingText: {...ROUNDED, fontSize: 17, lineHeight: 23, fontWeight: '800', color: theme.text},
    link: {...ROUNDED, fontSize: 15, fontWeight: '800', color: theme.link},
    count: {...ROUNDED, fontSize: 13, fontWeight: '600', color: theme.muted},
    searchRow: {flexDirection: 'row', gap: 8},
    rows: {paddingVertical: 8, gap: 4},
    grid: {paddingTop: 2, paddingBottom: 24, gap: 14},
    cards: {flexDirection: 'row', gap: 14},
    section: {gap: 14, paddingBottom: 12},
    sectionTop: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
    back: {width: 44, height: 44, marginLeft: -14, marginRight: -8, alignItems: 'center', justifyContent: 'center'},
    chevron: {
      width: 13,
      height: 13,
      marginLeft: 6,
      borderLeftWidth: 3,
      borderBottomWidth: 3,
      borderColor: theme.text,
      transform: [{rotate: '45deg'}],
    },
    card: {flex: 1, ...inked(theme), borderRadius: 20},
    band: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderTopLeftRadius: 17,
      borderTopRightRadius: 17,
      borderBottomWidth: 2.5,
      borderColor: theme.ink,
      backgroundColor: '#ff9fc4',
    },
    when: {flex: 1, ...ROUNDED, fontSize: 14, fontWeight: '800', color: ON_HIGHLIGHT},
    free: {
      overflow: 'hidden',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 9,
      ...ROUNDED,
      fontSize: 12,
      fontWeight: '800',
      color: ON_HIGHLIGHT,
      backgroundColor: HIGHLIGHT,
    },
    words: {flex: 1, justifyContent: 'space-between', gap: 4, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 11},
    name: {...ROUNDED, fontSize: 16, lineHeight: 21, fontWeight: '800', color: theme.text},
    place: {...ROUNDED, fontSize: 13, lineHeight: 18, fontWeight: '700', color: theme.muted},
  });
