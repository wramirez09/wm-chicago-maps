import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import type {ReviewDraft, ReviewSubject} from '../lib/reviewDrafts';
import {InkButton} from './InkButton';
import {ReviewBody} from './ReviewParts';

type Props = {
  drafts: ReviewDraft[];
  onWrite: (subject: ReviewSubject) => void;
  onDelete: (key: string) => void;
  onFindPlace: () => void;
  /** Inside a tablet's panel or sheet, which has its own edges. */
  inset?: boolean;
};

/** Reviews: none are posted anywhere yet, so this is the ones being written. */
export function ReviewsPanel({drafts, onWrite, onDelete, onFindPlace, inset}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={inset ? styles.inset : styles.panel}>
      <ScrollView contentContainerStyle={[styles.content, inset && styles.contentInset]}>
        <Text style={styles.title} accessibilityRole="header">
          Reviews
        </Text>
        <View style={styles.empty}>
          <Text style={styles.heading}>No reviews yet</Text>
          <Text style={styles.text}>
            Posting isn’t open yet, but you can write a review now and keep it on this device. Find a
            place and tap See reviews, or open an event that has started.
          </Text>
          <InkButton main text="Find a place" onPress={onFindPlace} />
        </View>
        {drafts.length > 0 ? (
          <Text style={styles.heading} accessibilityRole="header">
            Your drafts, only on this device
          </Text>
        ) : null}
        {drafts.map(draft => (
          <View key={draft.subject.key} style={styles.card}>
            <Text style={styles.name}>{draft.subject.title}</Text>
            <Text style={styles.where}>{draft.subject.subtitle}</Text>
            <ReviewBody draft={draft} />
            <View style={styles.links}>
              <Pressable
                onPress={() => onWrite(draft.subject)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Edit review of ${draft.subject.title}`}>
                <Text style={styles.link}>Edit</Text>
              </Pressable>
              <Pressable
                onPress={() => onDelete(draft.subject.key)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Delete review of ${draft.subject.title}`}>
                <Text style={[styles.link, styles.delete]}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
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
      overflow: 'hidden',
    },
    inset: {flex: 1},
    content: {padding: 14, gap: 14},
    contentInset: {paddingHorizontal: 0},
    title: {...ROUNDED, fontSize: 22, fontWeight: '800', color: theme.text},
    empty: {gap: 10, padding: 14, borderRadius: 18, backgroundColor: theme.fill},
    heading: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    text: {...ROUNDED, fontSize: 14, lineHeight: 20, color: theme.textSoft},
    card: {gap: 5, padding: 14, borderRadius: 18, backgroundColor: theme.fill},
    name: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    where: {...ROUNDED, fontSize: 13, color: theme.muted},
    links: {flexDirection: 'row', gap: 24, paddingTop: 6},
    link: {...ROUNDED, fontSize: 14, fontWeight: '800', color: theme.link},
    delete: {color: theme.error},
  });
