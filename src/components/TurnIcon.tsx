import React from 'react';
import {View} from 'react-native';

import type {Turn} from '../lib/turns';

type Props = {turn: Turn; size: number; color: string};

const PART = {position: 'absolute'} as const;
const CENTRED = {alignItems: 'center', justifyContent: 'center'} as const;

/** How far round from straight ahead each plain arrow points. */
const ANGLE: Partial<Record<Turn, string>> = {
  straight: '0deg',
  'slight-right': '45deg',
  'slight-left': '-45deg',
  'sharp-right': '135deg',
  'sharp-left': '-135deg',
};

/** An arrow for a turn, drawn with Views like the tab icons. */
export function TurnIcon({turn, size, color}: Props) {
  const stroke = size * 0.15;
  const head = size * 0.38;
  const box = {width: size, height: size};
  const angle = ANGLE[turn];

  if (angle) {
    return (
      <View style={[box, {transform: [{rotate: angle}]}]}>
        <View
          style={{...PART, left: (size - stroke) / 2, top: size * 0.12, width: stroke, height: size * 0.8, borderRadius: stroke / 2, backgroundColor: color}}
        />
        <View
          style={{...PART, left: (size - head) / 2, top: size * 0.16, width: head, height: head, borderColor: color, borderTopWidth: stroke, borderLeftWidth: stroke, transform: [{rotate: '45deg'}]}}
        />
      </View>
    );
  }
  if (turn === 'left' || turn === 'right') {
    return (
      <View style={[box, turn === 'left' && {transform: [{scaleX: -1}]}]}>
        <View
          style={{...PART, left: size * 0.14, top: size * 0.32, width: size * 0.7, height: size * 0.6, borderColor: color, borderTopWidth: stroke, borderLeftWidth: stroke, borderTopLeftRadius: size * 0.24}}
        />
        <View
          style={{...PART, left: size * 0.5, top: size * 0.32 + stroke / 2 - head / 2, width: head, height: head, borderColor: color, borderTopWidth: stroke, borderRightWidth: stroke, transform: [{rotate: '45deg'}]}}
        />
      </View>
    );
  }
  if (turn === 'u-turn') {
    return (
      <View style={box}>
        <View
          style={{...PART, left: size * 0.16, top: size * 0.1, width: size * 0.56, height: size * 0.8, borderColor: color, borderTopWidth: stroke, borderLeftWidth: stroke, borderTopLeftRadius: size * 0.28, borderTopRightRadius: size * 0.28}}
        />
        <View
          style={{...PART, left: size * 0.72 - stroke, top: size * 0.3, width: stroke, height: size * 0.42, backgroundColor: color}}
        />
        <View
          style={{...PART, left: size * 0.72 - stroke / 2 - head / 2, top: size * 0.36, width: head, height: head, borderColor: color, borderBottomWidth: stroke, borderRightWidth: stroke, transform: [{rotate: '45deg'}]}}
        />
      </View>
    );
  }
  if (turn === 'arrive') {
    return (
      <View style={box}>
        <View
          style={{...PART, left: size * 0.2, top: size * 0.1, width: stroke, height: size * 0.82, borderRadius: stroke / 2, backgroundColor: color}}
        />
        <View
          style={{...PART, left: size * 0.2, top: size * 0.12, width: size * 0.64, height: size * 0.42, borderTopRightRadius: size * 0.08, borderBottomRightRadius: size * 0.08, backgroundColor: color}}
        />
      </View>
    );
  }
  return (
    <View style={[box, CENTRED]}>
      <View style={{width: size * 0.4, height: size * 0.4, borderRadius: size * 0.2, backgroundColor: color}} />
    </View>
  );
}
