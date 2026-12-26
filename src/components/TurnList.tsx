import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {HIGHLIGHT, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';
import {isArrival} from '../lib/trip';
import {arrivalSide, readTurn, type TurnStep} from '../lib/turns';
import {TurnIcon} from './TurnIcon';

type Props =
  | {lines: readonly string[]; destination: string}
  /** Only some of the turns, without the place they lead to. */
  | {steps: readonly TurnStep[]};

/** Every turn of a walk or a drive, ending at the place itself. */
export function TurnList(props: Props) {
  const styles = useThemedStyles(createStyles);
  const turns = 'steps' in props ? props.steps : allTurns(props.lines, props.destination);
  return (
    <View>
      {turns.map((step, index) => (
        <TurnRow
          key={index}
          step={step}
          main={'lines' in props && (index === 0 || step.turn === 'arrive')}
          style={index < turns.length - 1 && styles.divided}
        />
      ))}
    </View>
  );
}

const allTurns = (lines: readonly string[], destination: string): TurnStep[] => [
  ...lines.filter(line => !isArrival(line)).map(readTurn),
  {turn: 'arrive', lead: arrivalSide(lines[lines.length - 1]), main: destination, distance: null},
];

type RowProps = {step: TurnStep; main: boolean; style?: React.ComponentProps<typeof View>['style']};

function TurnRow({step: {turn, lead, main: name, distance}, main, style}: RowProps) {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  return (
    <View
      style={[styles.row, style]}
      accessible
      accessibilityLabel={[[lead, name].filter(Boolean).join(' '), distance].filter(Boolean).join(', ')}>
      <View style={[styles.tile, main && styles.tileMain]}>
        <TurnIcon turn={turn} size={26} color={main ? ON_HIGHLIGHT : theme.text} />
      </View>
      <View style={styles.words}>
        {lead ? <Text style={styles.lead}>{lead}</Text> : null}
        <Text style={styles.name}>{name}</Text>
      </View>
      {distance ? <Text style={styles.distance}>{distance}</Text> : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6},
    divided: {borderBottomWidth: 2, borderBottomColor: theme.fill},
    tile: {
      width: 46,
      height: 46,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      borderWidth: 2.5,
      borderColor: theme.ink,
      backgroundColor: theme.fill,
    },
    tileMain: {backgroundColor: HIGHLIGHT},
    words: {flex: 1},
    lead: {...ROUNDED, fontSize: 14, lineHeight: 19, fontWeight: '700', color: theme.muted},
    name: {...ROUNDED, fontSize: 18, lineHeight: 23, fontWeight: '800', color: theme.text},
    distance: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
  });
