/** Small icons drawn with Views, so they need no icon font or asset. */
import React from 'react';
import {StyleSheet, View} from 'react-native';

type Props = {color: string};

export function PinIcon({color}: Props) {
  return (
    <View style={[styles.pin, {borderColor: color}]}>
      <View style={[styles.pinDot, {backgroundColor: color}]} />
    </View>
  );
}

export function TicketIcon({color}: Props) {
  return (
    <View style={[styles.ticket, {borderColor: color}]}>
      {[0, 1, 2].map(dash => (
        <View key={dash} style={[styles.dash, {backgroundColor: color}]} />
      ))}
    </View>
  );
}

export function SpeechIcon({color}: Props) {
  return (
    <View style={styles.speech}>
      <View style={[styles.bubble, {borderColor: color}]}>
        <View style={[styles.words, {backgroundColor: color}]} />
        <View style={[styles.words, styles.fewer, {backgroundColor: color}]} />
      </View>
      <View style={[styles.tail, {borderTopColor: color}]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // A square with three round corners, turned so the sharp one points down.
  pin: {
    width: 16,
    height: 16,
    marginTop: -3,
    borderWidth: 2.5,
    borderRadius: 8,
    borderBottomRightRadius: 0,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{rotate: '45deg'}],
  },
  pinDot: {width: 4, height: 4, borderRadius: 2},
  ticket: {
    width: 22,
    height: 16,
    paddingRight: 4,
    borderWidth: 2.5,
    borderRadius: 4,
    alignItems: 'flex-end',
    justifyContent: 'space-evenly',
  },
  dash: {width: 2, height: 2},
  speech: {width: 20, height: 18},
  bubble: {
    width: 20,
    height: 15,
    paddingLeft: 3,
    borderWidth: 2.5,
    borderRadius: 5,
    justifyContent: 'center',
    gap: 2,
  },
  words: {width: 9, height: 1.5},
  fewer: {width: 6},
  tail: {
    width: 0,
    height: 0,
    marginLeft: 4,
    borderTopWidth: 5,
    borderRightWidth: 5,
    borderRightColor: 'transparent',
  },
});
