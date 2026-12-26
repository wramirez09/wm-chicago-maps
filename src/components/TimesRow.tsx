import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import {createTimesStyles} from './timesStyles';

type Props = {
  color: string;
  title: string;
  /** Under the title: later ones, or how sure the time is. */
  note?: string;
  delayed?: boolean;
  /** Until the next one; null when none is coming. */
  minutes: number | null;
};

/** One way along a bus route or train line, and when the next is due. */
export function TimesRow({color, title, note, delayed, minutes}: Props) {
  const styles = useThemedStyles(createStyles);
  const timesStyles = useThemedStyles(createTimesStyles);
  return (
    <View style={styles.row}>
      <View style={[styles.dot, {backgroundColor: color}]} />
      <View style={styles.rowText}>
        <Text style={timesStyles.sentence}>{title}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {delayed ? <Text style={timesStyles.delayed}>Delayed</Text> : null}
      </View>
      {minutes === null ? null : (
        <Text style={styles.next}>{minutes <= 0 ? 'Due' : `${minutes} min`}</Text>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5},
    dot: {width: 12, height: 12, borderRadius: 6},
    rowText: {flex: 1},
    note: {...ROUNDED, fontSize: 13, color: theme.muted},
    next: {...ROUNDED, fontSize: 19, fontWeight: '800', color: theme.link},
  });
