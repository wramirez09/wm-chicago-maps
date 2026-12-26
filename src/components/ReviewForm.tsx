import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';

import {ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';
import {
  MAX_REVIEW_LENGTH,
  MAX_STICKERS,
  type Rating,
  type ReviewDraft,
  type ReviewSubject,
  STICKERS,
} from '../lib/reviewDrafts';
import {Choices} from './Choices';
import {InkButton} from './InkButton';
import {Page} from './Page';
import {RatingPicker} from './ReviewParts';

type Props = {
  subject: ReviewSubject;
  draft: ReviewDraft | undefined;
  onSave: (draft: ReviewDraft) => void;
  onClose: () => void;
  inset?: boolean;
};

/** Writes a review, or picks a saved one up again. */
export function ReviewForm({subject, draft, onSave, onClose, inset}: Props) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const [rating, setRating] = useState<Rating | null>(draft?.rating ?? null);
  const [stickers, setStickers] = useState<string[]>(draft?.stickers ?? []);
  const [text, setText] = useState(draft?.text ?? '');

  const toggleSticker = (sticker: string) =>
    setStickers(current => {
      if (current.includes(sticker)) {
        return current.filter(other => other !== sticker);
      }
      return current.length < MAX_STICKERS ? [...current, sticker] : current;
    });

  return (
    <Page
      title={subject.title}
      closeLabel="Close review"
      onClose={onClose}
      inset={inset}
      footer={
        <>
          <Text style={styles.note}>
            Posting isn’t open yet. Your review is saved on this device, and only you can see it.
          </Text>
          <InkButton
            main
            text="Save draft"
            disabled={!rating}
            onPress={() => rating && onSave({subject, rating, stickers, text: text.trim(), savedAt: Date.now()})}
          />
        </>
      }>
      <RatingPicker value={rating} onChange={setRating} />
      <View style={styles.part}>
        <Text style={styles.heading} accessibilityRole="header">
          Pick up to {MAX_STICKERS} stickers
        </Text>
        <Choices options={STICKERS} chosen={stickers} onPress={toggleSticker} role="checkbox" />
      </View>
      <View style={styles.part}>
        <Text style={styles.heading}>Say more, if you like</Text>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          maxLength={MAX_REVIEW_LENGTH}
          multiline
          placeholder="What should someone know before they go?"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Say more, if you like"
        />
        <Text style={styles.count}>{MAX_REVIEW_LENGTH - text.length} left</Text>
      </View>
    </Page>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    part: {gap: 10},
    heading: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    input: {
      minHeight: 84,
      paddingVertical: 12,
      paddingHorizontal: 14,
      textAlignVertical: 'top',
      ...ROUNDED,
      fontSize: 15,
      lineHeight: 21,
      color: theme.text,
      backgroundColor: theme.fill,
      borderWidth: 2.5,
      borderColor: theme.line,
      borderRadius: 18,
    },
    count: {...ROUNDED, fontSize: 13, color: theme.muted, textAlign: 'right'},
    note: {...ROUNDED, fontSize: 13, lineHeight: 18, color: theme.muted},
  });
