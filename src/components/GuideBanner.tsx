import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';

import {HIGHLIGHT, inked, ON_HIGHLIGHT, ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import {brief, guideDistance, type View as GuideStep} from '../lib/guidance';
import {rideName} from '../lib/trip';
import type {Turn, TurnStep} from '../lib/turns';
import type {GuideNotice} from '../lib/useGuidance';
import {readableOn, rideImage, useLineColor} from './TripTimeline';
import {TurnIcon} from './TurnIcon';

export type Banner = {
  /** The first thing to read: a distance, a time, or the move itself. */
  big: string;
  small: string | null;
  then: {turn: Turn; text: string} | null;
  turn: Turn;
  /** Yellow all over, for what must not be missed. */
  loud: boolean;
};

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
export const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** What the banner says at each stage. */
export function bannerOf(view: GuideStep, now: number): Banner {
  const quiet = {then: null, loud: false};
  switch (view.stage) {
    case 'arrived':
      return {
        ...quiet, turn: 'arrive', loud: true, big: 'You’re here',
        small: view.side ? `It’s ${view.side.toLowerCase()}` : null,
      };
    case 'move': {
      const text = brief(view.move);
      const then = view.then && {turn: view.then.turn, text: thenText(view.then)};
      return view.distance === null
        ? {...quiet, turn: view.move.turn, big: text, small: null, then}
        : {...quiet, turn: view.move.turn, big: guideDistance(view.distance), small: text, then};
    }
    case 'board': {
      const {leg, stops, counted} = view.part;
      const left = view.departs === null ? null : Math.floor((view.departs - now) / 60_000);
      const off = stops[stops.length - 1].name;
      return {
        ...quiet, turn: 'other',
        big: left === null ? 'Board' : left < 1 ? 'Now' : `${left} min`,
        small: `Board the ${rideName(leg).replace(/^Bus/, 'bus')}`,
        then: {
          turn: 'arrive',
          text: `ride ${counted ? `${plural(stops.length - 1, 'stop')} ` : ''}to ${off || 'your stop'}`,
        },
      };
    }
    case 'ride': {
      const stop = view.part.stops[view.part.stops.length - 1].name || 'your stop';
      if (view.off) {
        return {
          ...quiet, turn: 'other', loud: true,
          big: view.off === 'now' ? 'Get off now' : 'Get off next',
          small: view.off === 'now' ? stop : `${stop}, about ${minutes(view.toStop)} min`,
        };
      }
      return {
        ...quiet, turn: 'other',
        big: view.left === null ? `About ${minutes(view.toStop)} min` : plural(view.left, 'stop'),
        small: `then get off at ${stop}`,
      };
    }
  }
}

/** "right on Wells St" after "Then", but a place keeps its capital. */
function thenText(step: TurnStep): string {
  const text = brief(step);
  return step.turn === 'arrive' && !step.lead ? text : text[0].toLowerCase() + text.slice(1);
}

type Props = {view: GuideStep; banner: Banner; notice: GuideNotice | null};

export function GuideBanner({view, banner: {big, small, then, turn, loud}, notice}: Props) {
  const styles = useThemedStyles(createStyles);
  const on = loud ? ON_HIGHLIGHT : '#ffffff';
  const wordy = view.stage === 'move' && small === null;
  return (
    <View style={styles.stack} pointerEvents="none">
      <View
        style={[styles.card, loud && styles.loud]}
        accessible
        accessibilityRole="header"
        accessibilityLabel={[big, small, then ? `Then ${then.text}` : null].filter(Boolean).join('. ')}>
        <View style={styles.main}>
          {view.stage === 'board' || view.stage === 'ride' ? (
            <RideTile leg={view.part.leg} loud={loud} />
          ) : (
            <View style={[styles.tile, loud && styles.tileLoud]}>
              <TurnIcon turn={turn} size={46} color={loud ? HIGHLIGHT : ON_HIGHLIGHT} />
            </View>
          )}
          <View style={styles.words}>
            <Text
              style={[styles.big, view.stage === 'move' && view.drive && styles.drive, wordy && styles.wordy, loud && styles.bigLoud, {color: on}]}
              numberOfLines={wordy ? 3 : 2}>
              {big}
            </Text>
            {small ? (
              <Text style={[styles.small, {color: on}]} numberOfLines={2}>
                {small}
              </Text>
            ) : null}
          </View>
        </View>
        {then ? (
          <View style={styles.then}>
            <Text style={styles.thenText}>Then</Text>
            <TurnIcon turn={then.turn} size={19} color="#ffffff" />
            <Text style={[styles.thenText, styles.thenMain]} numberOfLines={1}>
              {then.text}
            </Text>
          </View>
        ) : null}
      </View>
      {notice ? (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>{notice.title}</Text>
          {notice.note ? <Text style={styles.noticeNote}>{notice.note}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

function RideTile({leg, loud}: {leg: Parameters<typeof useLineColor>[0]; loud: boolean}) {
  const styles = useThemedStyles(createStyles);
  const line = useLineColor(leg);
  const color = loud ? ON_HIGHLIGHT : line;
  return (
    <View style={[styles.tile, {backgroundColor: color}]}>
      <Image source={rideImage(leg)} style={[styles.ride, {tintColor: loud ? HIGHLIGHT : readableOn(color)}]} />
    </View>
  );
}

const createStyles = (theme: Theme) => {
  const night = theme.name === 'night';
  return StyleSheet.create({
    stack: {gap: 10},
    card: {
      ...inked(theme, 5),
      borderRadius: 26,
      backgroundColor: night ? theme.surface : theme.ink,
    },
    loud: {backgroundColor: HIGHLIGHT},
    main: {flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14},
    tile: {
      width: 76,
      height: 76,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 20,
      borderWidth: 2.5,
      borderColor: theme.ink,
      backgroundColor: HIGHLIGHT,
    },
    tileLoud: {backgroundColor: ON_HIGHLIGHT},
    ride: {width: 46, height: 46},
    words: {flex: 1},
    big: {...ROUNDED, fontSize: 36, lineHeight: 42, fontWeight: '800'},
    drive: {fontSize: 42, lineHeight: 48},
    bigLoud: {fontSize: 32, lineHeight: 37},
    wordy: {fontSize: 24, lineHeight: 29},
    small: {...ROUNDED, fontSize: 20, lineHeight: 26, fontWeight: '800'},
    then: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderBottomLeftRadius: 22,
      borderBottomRightRadius: 22,
      backgroundColor: night ? theme.fill : theme.textSoft,
    },
    thenText: {...ROUNDED, fontSize: 16, lineHeight: 22, fontWeight: '800', color: '#ffffff'},
    thenMain: {flex: 1},
    notice: {...inked(theme), borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: HIGHLIGHT},
    noticeTitle: {...ROUNDED, fontSize: 16, lineHeight: 22, fontWeight: '800', color: ON_HIGHLIGHT},
    noticeNote: {...ROUNDED, fontSize: 14, lineHeight: 19, fontWeight: '700', color: ON_HIGHLIGHT},
  });
};
