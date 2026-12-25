import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import type {BusStopPlace, NextBusResult, RouteDirections} from '../api/nextBus';
import type {Station} from '../lib/stations';
import {BusTimes} from './BusTimes';
import {useTimesStyles} from './timesStyles';
import {type TrainAnswer, TrainTimes} from './TrainTimes';
import {themed} from '../theme/ThemeContext';

export type TimesMode = 'bus' | 'train';

type Props = {
  visible: boolean;
  mode: TimesMode;
  onModeChange: (mode: TimesMode) => void;
  onClose: () => void;
  busDirections?: RouteDirections;
  stations: readonly Station[];
  onShowStop: (stop: BusStopPlace, route: string) => void;
  onBusAnswer: (result: NextBusResult | null) => void;
  onShowStation: (station: Station) => void;
  onTrainAnswer: (answer: TrainAnswer | null) => void;
};

const TABS: {mode: TimesMode; label: string}[] = [
  {mode: 'bus', label: '🚌 Bus'},
  {mode: 'train', label: '🚆 Train'},
];

/** Bus and train times in one card. Each keeps its answer while the other shows. */
export function TimesPanel(props: Props) {
  const styles = useStyles();
  const timesStyles = useTimesStyles();
  const {visible, mode} = props;
  const questions = (
    <>
      <BusTimes
        visible={visible && mode === 'bus'}
        directions={props.busDirections}
        onShowStop={props.onShowStop}
        onAnswer={props.onBusAnswer}
      />
      <TrainTimes
        visible={visible && mode === 'train'}
        stations={props.stations}
        onShowStation={props.onShowStation}
        onAnswer={props.onTrainAnswer}
      />
    </>
  );

  return (
    <View style={visible ? styles.panel : styles.hidden}>
      {visible ? (
        <View style={styles.header}>
          <View style={styles.tabs}>
            {TABS.map(tab => {
              const active = tab.mode === mode;
              return (
                <Pressable
                  key={tab.mode}
                  onPress={() => props.onModeChange(tab.mode)}
                  style={[styles.tab, active && styles.tabActive]}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.mode === 'bus' ? 'Bus' : 'Train'}
                  accessibilityState={{selected: active}}>
                  <Text style={[timesStyles.chipText, active && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={props.onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close times">
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
      ) : null}
      {questions}
    </View>
  );
}

const useStyles = themed(colors =>
  StyleSheet.create({
    hidden: {display: 'none'},
    panel: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      gap: 10,
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 12,
      shadowOffset: {width: 0, height: 4},
      elevation: 6,
    },
    header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
    tabs: {flexDirection: 'row', backgroundColor: colors.sunken, borderRadius: 10, padding: 3},
    tab: {paddingVertical: 7, paddingHorizontal: 18, borderRadius: 8},
    tabActive: {
      backgroundColor: colors.tabActive,
      shadowColor: colors.shadow,
      shadowOpacity: 0.12,
      shadowRadius: 3,
      shadowOffset: {width: 0, height: 1},
      elevation: 2,
    },
    tabTextActive: {color: colors.text, fontWeight: '600'},
    close: {fontSize: 18, color: colors.muted, paddingHorizontal: 4},
  }),
);
