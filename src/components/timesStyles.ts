import {StyleSheet} from 'react-native';

import {ROUNDED, type Theme} from '../config/theme';

/** What the bus and train questions share, so the two read as one panel. */
export const createTimesStyles = (theme: Theme) =>
  StyleSheet.create({
    input: {
      borderWidth: 2,
      borderColor: theme.line,
      backgroundColor: theme.fill,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 10,
      ...ROUNDED,
      fontSize: 15,
      color: theme.text,
    },
    chipActive: {backgroundColor: theme.action},
    chipText: {...ROUNDED, fontSize: 13, fontWeight: '600', color: theme.textSoft},
    chipTextActive: {color: theme.onAction},
    button: {
      backgroundColor: theme.action,
      borderRadius: 12,
      paddingVertical: 11,
      alignItems: 'center',
    },
    buttonText: {...ROUNDED, color: theme.onAction, fontSize: 15, fontWeight: '700'},
    answer: {gap: 3},
    sentence: {...ROUNDED, fontSize: 15, lineHeight: 21, color: theme.text},
    detail: {...ROUNDED, fontSize: 14, color: theme.muted},
    delayed: {...ROUNDED, fontSize: 13, fontWeight: '600', color: theme.warning},
    link: {...ROUNDED, fontSize: 14, fontWeight: '700', color: theme.link, paddingVertical: 4},
    error: {...ROUNDED, fontSize: 13, color: theme.error},
  });
