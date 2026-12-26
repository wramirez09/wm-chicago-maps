import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';

import {HIGHLIGHT, inked, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../../config/theme';
import {type EventFilters, hasMoreFilters, NO_FILTERS, TIMES, type TimeOfDay} from '../../lib/eventFilters';
import {type CalendarDay, calendarWeeks, type DayOption} from '../../lib/events';
import {Choices} from '../Choices';
import {InkButton} from '../InkButton';
import {Dialog} from './Dialog';

type FilterProps = {filters: EventFilters; onFilters: (filters: EventFilters) => void};

export function EventSearch({filters, onFilters}: FilterProps) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  return (
    <View style={styles.search}>
      <Text style={styles.glass}>⌕</Text>
      <TextInput
        style={styles.input}
        value={filters.text}
        onChangeText={text => onFilters({...filters, text})}
        placeholder="Search events"
        placeholderTextColor={theme.muted}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Search events"
      />
      {filters.text ? (
        <Pressable
          onPress={() => onFilters({...filters, text: ''})}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear event search">
          <Text style={styles.clear}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const TYPES = ['All', 'Free'] as const;

export function TypeChoices({filters, onFilters}: FilterProps) {
  return (
    <Choices
      options={TYPES}
      chosen={[filters.free ? 'Free' : 'All']}
      onPress={type => onFilters({...filters, free: type === 'Free'})}
      role="radio"
    />
  );
}

export function TimeChoices({filters, onFilters}: FilterProps) {
  return (
    <Choices
      options={TIMES}
      chosen={[filters.time]}
      onPress={time => onFilters({...filters, time: time as TimeOfDay})}
      tight
      role="radio"
    />
  );
}

/** Opens every filter. Yellow while one that is not otherwise on screen is on. */
export function FilterButton({on, onPress}: {on: boolean; onPress: () => void}) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const color = on ? ON_HIGHLIGHT : theme.link;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.round, on && styles.on]}
      accessibilityRole="button"
      accessibilityLabel="More filters"
      accessibilityState={{selected: on}}>
      {[styles.knobRight, styles.knobLeft].map((side, index) => (
        <View key={index} style={styles.slider}>
          <View style={[styles.sliderLine, {backgroundColor: color}]} />
          <View style={[styles.knob, side, {borderColor: color}, on && styles.on]} />
        </View>
      ))}
    </Pressable>
  );
}

type FilterBarProps = FilterProps & {onMore: () => void};

/** Search and filters in one row, above a grid of events. */
export function FilterBar({filters, onFilters, onMore}: FilterBarProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.bar}>
      <EventSearch filters={filters} onFilters={onFilters} />
      <TypeChoices filters={filters} onFilters={onFilters} />
      <FilterButton on={hasMoreFilters(filters)} onPress={onMore} />
    </View>
  );
}

type DayProps = {days: DayOption[]; day: string; onDay: (day: string) => void};

/** The next few days, and a calendar for the ones after. */
export function DayChoices({days, day, onDay}: DayProps) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const later = !days.some(option => option.day === day);
  const color = later ? ON_HIGHLIGHT : theme.link;
  return (
    <View style={styles.dates}>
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
              <Text style={[styles.dayName, active && styles.onText]} numberOfLines={1}>
                {option.name}
              </Text>
              <Text style={[styles.dayDate, active && styles.onText]}>{option.date}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setOpen(value => !value)}
          style={[styles.day, styles.calendarButton, later && styles.on]}
          accessibilityRole="button"
          accessibilityLabel="Pick another date"
          accessibilityState={{expanded: open}}>
          <View style={[styles.calendarIcon, {borderColor: color}]}>
            <View style={[styles.calendarTop, {backgroundColor: color}]} />
          </View>
        </Pressable>
      </View>
      {open ? (
        <View style={styles.calendar}>
          {calendarWeeks(days[0].day).map(week => (
            <View key={week[0].day} style={styles.week}>
              {week.map(date => (
                <DateCell key={date.day} date={date} active={date.day === day} onDay={onDay} />
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function DateCell({date, active, onDay}: {date: CalendarDay; active: boolean; onDay: (day: string) => void}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={() => onDay(date.day)}
      disabled={date.past}
      style={[styles.date, active && styles.dayActive]}
      accessibilityRole="radio"
      accessibilityLabel={date.label}
      accessibilityState={{checked: active, disabled: date.past}}>
      <Text style={[styles.dateText, date.past && styles.past, active && styles.onText]}>{date.text}</Text>
    </Pressable>
  );
}

const DISTANCES: {text: string; within: number | null}[] = [
  {text: 'Half a mile', within: 0.5},
  {text: '1 mi', within: 1},
  {text: '2 mi', within: 2},
  {text: 'Any', within: null},
];

type PanelProps = FilterProps & DayProps & {
  /** Whether the user has been found, for filters that measure from them. */
  located: boolean;
  count: number;
  onClose: () => void;
};

/** Every filter at once. They apply as they are picked, so the count is always true. */
export function FiltersPanel({filters, onFilters, days, day, onDay, located, count, onClose}: PanelProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Dialog width={780} onClose={onClose} closeLabel="Close filters">
      <View style={styles.panelTop}>
        <Text style={styles.title} accessibilityRole="header">
          Filters
        </Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close filters">
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.panelScroll} contentContainerStyle={styles.columns}>
        <View style={styles.column}>
          <Part title="Date">
            <DayChoices days={days} day={day} onDay={onDay} />
          </Part>
          <Part title="Time">
            <TimeChoices filters={filters} onFilters={onFilters} />
          </Part>
        </View>
        <View style={styles.column}>
          <Part title="Type">
            <TypeChoices filters={filters} onFilters={onFilters} />
          </Part>
          {located ? (
            <>
              <Part title="Distance">
                <Choices
                  options={DISTANCES.map(({text}) => text)}
                  chosen={DISTANCES.filter(({within}) => within === filters.within).map(({text}) => text)}
                  onPress={chosen =>
                    onFilters({...filters, within: DISTANCES.find(({text}) => text === chosen)!.within})
                  }
                  role="radio"
                />
              </Part>
              <Part title="Sort by">
                <Choices
                  options={['Soonest', 'Closest']}
                  chosen={[filters.closest ? 'Closest' : 'Soonest']}
                  onPress={sort => onFilters({...filters, closest: sort === 'Closest'})}
                  role="radio"
                />
              </Part>
            </>
          ) : null}
        </View>
      </ScrollView>
      <View style={styles.panelBottom}>
        <InkButton
          text="Clear all"
          onPress={() => {
            onFilters(NO_FILTERS);
            onDay(days[0].day);
          }}
        />
        <InkButton main text={`Show ${count} ${count === 1 ? 'event' : 'events'}`} onPress={onClose} />
      </View>
    </Dialog>
  );
}

function Part({title, children}: {title: string; children: React.ReactNode}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.part}>
      <Text style={styles.heading}>{title}</Text>
      {children}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    bar: {flexDirection: 'row', alignItems: 'center', gap: 8},
    search: {
      flex: 1,
      height: 46,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
      ...inked(theme),
      borderRadius: 23,
    },
    glass: {...ROUNDED, fontSize: 19, color: theme.link},
    input: {flex: 1, padding: 0, ...ROUNDED, fontSize: 16, fontWeight: '700', color: theme.text},
    clear: {...ROUNDED, fontSize: 15, color: theme.muted},
    round: {width: 46, height: 46, alignItems: 'center', justifyContent: 'center', gap: 3, ...inked(theme), borderRadius: 23},
    on: {backgroundColor: HIGHLIGHT},
    onText: {color: ON_HIGHLIGHT},
    slider: {width: 20, height: 8, justifyContent: 'center'},
    sliderLine: {height: 2.5, borderRadius: 1},
    knob: {
      position: 'absolute',
      width: 8,
      height: 8,
      borderRadius: 4,
      borderWidth: 2.5,
      backgroundColor: theme.surface,
    },
    knobRight: {right: 2},
    knobLeft: {left: 2},
    dates: {gap: 10},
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
    calendarButton: {backgroundColor: theme.surface, borderColor: theme.ink},
    calendarIcon: {width: 18, height: 18, borderWidth: 2.5, borderRadius: 4},
    calendarTop: {height: 4},
    calendar: {gap: 4, padding: 8, borderRadius: 18, backgroundColor: theme.fill},
    week: {flexDirection: 'row', gap: 4},
    date: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      borderWidth: 2.5,
      borderColor: 'transparent',
    },
    dateText: {textAlign: 'center', ...ROUNDED, fontSize: 14, lineHeight: 17, fontWeight: '800', color: theme.text},
    past: {opacity: 0.35},
    panelTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 18,
      paddingHorizontal: 20,
    },
    title: {...ROUNDED, fontSize: 22, fontWeight: '800', color: theme.text},
    close: {...ROUNDED, fontSize: 20, fontWeight: '800', color: theme.text, paddingHorizontal: 4},
    panelScroll: {flexGrow: 0},
    columns: {flexDirection: 'row', gap: 28, padding: 20},
    column: {flex: 1, gap: 20},
    part: {gap: 8},
    heading: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    panelBottom: {flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 20, paddingBottom: 22},
  });
