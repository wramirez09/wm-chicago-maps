import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';
import type {ReviewDraft, ReviewSubject} from '../lib/reviewDrafts';
import {InkButton} from './InkButton';
import {Page} from './Page';
import {ReviewBody} from './ReviewParts';

type Props = {
  subject: ReviewSubject;
  draft: ReviewDraft | undefined;
  onWrite: (subject: ReviewSubject) => void;
  onClose: () => void;
  inset?: boolean;
};

/** What people say about one place. Nothing can be posted yet, so only a draft shows. */
export function PlaceReviews({subject, draft, onWrite, onClose, inset}: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <Page
      title="Reviews"
      closeLabel="Close reviews"
      onClose={onClose}
      inset={inset}
      footer={
        <InkButton
          main
          text={draft ? 'Edit your review' : 'Write a review'}
          onPress={() => onWrite(subject)}
        />
      }>
      <View style={styles.top}>
        <Text style={styles.title}>{subject.title}</Text>
        <Text style={styles.where}>{subject.subtitle}</Text>
      </View>
      <View style={styles.box}>
        <Text style={styles.heading}>No reviews yet</Text>
        <Text style={styles.text}>
          Posting isn’t open yet, but you can write a review now and keep it on this device.
        </Text>
      </View>
      {draft ? (
        <View style={styles.box}>
          <Text style={styles.heading}>Your draft, not posted</Text>
          <ReviewBody draft={draft} />
        </View>
      ) : null}
    </Page>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    top: {gap: 4},
    title: {...ROUNDED, fontSize: 25, lineHeight: 31, fontWeight: '800', color: theme.text},
    where: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '600', color: theme.textSoft},
    box: {gap: 6, padding: 14, borderRadius: 18, backgroundColor: theme.fill},
    heading: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    text: {...ROUNDED, fontSize: 14, lineHeight: 20, color: theme.textSoft},
  });
