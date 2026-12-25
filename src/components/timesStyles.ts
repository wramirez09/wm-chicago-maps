import {StyleSheet} from 'react-native';

/** What the bus and train questions share, so the two read as one panel. */
export const timesStyles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
  },
  chipActive: {backgroundColor: '#0b7285'},
  chipText: {fontSize: 13, fontWeight: '500', color: '#374151'},
  chipTextActive: {color: '#ffffff'},
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  buttonText: {color: '#ffffff', fontSize: 15, fontWeight: '600'},
  answer: {gap: 3},
  sentence: {fontSize: 15, lineHeight: 21, color: '#111827'},
  detail: {fontSize: 14, color: '#6b7280'},
  delayed: {fontSize: 13, fontWeight: '600', color: '#b45309'},
  link: {fontSize: 14, fontWeight: '600', color: '#2563eb', paddingVertical: 4},
  error: {fontSize: 13, color: '#b91c1c'},
});
