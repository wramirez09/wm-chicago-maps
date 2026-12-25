import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {HIGHLIGHT, inked, ON_HIGHLIGHT, ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import type {Rating, ReviewDraft, ReviewSubject} from '../lib/reviewDrafts';

// \uFE0E asks for the plain arrow rather than an emoji.
const RATINGS: {rating: Rating; face: string; label: string; said: string}[] = [
  {rating: 'yes', face: '↩\uFE0E', label: 'Yes', said: 'Would go back'},
  {rating: 'maybe', face: '~', label: 'Maybe', said: 'Might go back'},
  {rating: 'no', face: '✕', label: 'No', said: 'Would not go back'},
];

/** The question every review answers. The only place that knows how it is asked. */
export function RatingPicker({value, onChange}: {value: Rating | null; onChange: (rating: Rating) => void}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.question}>
      <Text style={styles.ask} accessibilityRole="header">
        Would you go back?
      </Text>
      <View style={styles.ratings}>
        {RATINGS.map(({rating, face, label}) => {
          const on = rating === value;
          return (
            <Pressable
              key={rating}
              onPress={() => onChange(rating)}
              style={[styles.rating, on && styles.ratingOn]}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{checked: on}}>
              <Text style={[styles.face, on && styles.onHighlight]}>{face}</Text>
              <Text style={[styles.ratingText, on && styles.onHighlight]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** What a review says, without who said it. */
export function ReviewBody({draft}: {draft: ReviewDraft}) {
  const styles = useThemedStyles(createStyles);
  const said = RATINGS.find(({rating}) => rating === draft.rating)?.said;
  return (
    <View style={styles.body}>
      <Text style={styles.said}>{[said, ...draft.stickers].filter(Boolean).join(' · ')}</Text>
      {draft.text ? <Text style={styles.text}>{draft.text}</Text> : null}
    </View>
  );
}

type SectionProps = {
  subject: ReviewSubject;
  draft: ReviewDraft | undefined;
  onWrite: (subject: ReviewSubject) => void;
};

/** Reviews of one place or event, on its card or page. */
export function ReviewsSection({subject, draft, onWrite}: SectionProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <View style={styles.sectionRow}>
        <Text style={styles.heading}>{draft ? 'Your draft, not posted' : 'No reviews yet'}</Text>
        <Pressable
          onPress={() => onWrite(subject)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={draft ? 'Edit your review' : 'Write a review'}>
          <Text style={styles.link}>{draft ? 'Edit' : 'Write a review'}</Text>
        </Pressable>
      </View>
      {draft ? <ReviewBody draft={draft} /> : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    question: {gap: 10},
    ask: {...ROUNDED, fontSize: 22, fontWeight: '800', color: theme.text},
    ratings: {flexDirection: 'row', gap: 8},
    rating: {
      flex: 1,
      minHeight: 92,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      borderRadius: 20,
      borderWidth: 2.5,
      borderColor: theme.fill,
      backgroundColor: theme.fill,
    },
    ratingOn: {...inked(theme), backgroundColor: HIGHLIGHT},
    face: {...ROUNDED, fontSize: 28, lineHeight: 34, fontWeight: '800', color: theme.link},
    ratingText: {...ROUNDED, fontSize: 14, fontWeight: '800', color: theme.text},
    onHighlight: {color: ON_HIGHLIGHT},
    body: {gap: 4},
    said: {...ROUNDED, fontSize: 14, fontWeight: '800', color: theme.text},
    text: {...ROUNDED, fontSize: 14, lineHeight: 20, color: theme.textSoft},
    section: {marginTop: 10, gap: 6},
    sectionRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
    heading: {...ROUNDED, fontSize: 14, fontWeight: '700', color: theme.muted},
    link: {...ROUNDED, fontSize: 14, fontWeight: '800', color: theme.link},
  });
