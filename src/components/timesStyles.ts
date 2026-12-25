import {StyleSheet} from 'react-native';

import {themed} from '../theme/ThemeContext';

/** What the bus and train questions share, so the two read as one panel. */
export const useTimesStyles = themed(colors =>
  StyleSheet.create({
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 10,
      fontSize: 15,
      color: colors.text,
    },
    chipActive: {backgroundColor: colors.times},
    chipText: {fontSize: 13, fontWeight: '500', color: colors.textBody},
    chipTextActive: {color: colors.onTimes},
    button: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 11,
      alignItems: 'center',
    },
    buttonText: {color: colors.onPrimary, fontSize: 15, fontWeight: '600'},
    answer: {gap: 3},
    sentence: {fontSize: 15, lineHeight: 21, color: colors.text},
    detail: {fontSize: 14, color: colors.muted},
    delayed: {fontSize: 13, fontWeight: '600', color: colors.warning},
    link: {fontSize: 14, fontWeight: '600', color: colors.link, paddingVertical: 4},
    error: {fontSize: 13, color: colors.error},
  }),
);
