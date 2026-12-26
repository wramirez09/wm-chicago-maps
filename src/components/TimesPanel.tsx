import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import type {ApproachingData} from '../api/approaching';
import type {BusStopPlace, NextBusResult, RouteDirections} from '../api/nextBus';
import {
  HIGHLIGHT,
  inked,
  ON_HIGHLIGHT,
  ROUNDED,
  type Theme,
  useThemedStyles,
} from '../config/theme';
import type {Station} from '../lib/stations';
import {BusTimes} from './BusTimes';
import {createTimesStyles} from './timesStyles';
import {type TrainAnswer, TrainTimes} from './TrainTimes';

export type TimesMode = 'bus' | 'train';

type Props = {
  visible: boolean;
  mode: TimesMode;
  onModeChange: (mode: TimesMode) => void;
  onClose: () => void;
  /** How tall the panel is, so the map can keep clear of it. */
  onHeight: (height: number) => void;
  busDirections?: RouteDirections;
  /** The next buses each way, for the bus answer showing. */
  approachingBuses?: ApproachingData;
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
  const styles = useThemedStyles(createStyles);
  const timesStyles = useThemedStyles(createTimesStyles);
  const {visible, mode} = props;
  const questions = (
    <>
      <BusTimes
        visible={visible && mode === 'bus'}
        directions={props.busDirections}
        approaching={props.approachingBuses}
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
    <View
      style={visible ? styles.panel : styles.hidden}
      onLayout={event => props.onHeight(event.nativeEvent.layout.height)}>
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

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    hidden: {display: 'none'},
    panel: {...inked(theme), borderRadius: 20, padding: 14, gap: 10},
    header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
    tabs: {flexDirection: 'row', backgroundColor: theme.fill, borderRadius: 18, padding: 3},
    tab: {
      paddingVertical: 5,
      paddingHorizontal: 16,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    tabActive: {backgroundColor: HIGHLIGHT, borderColor: theme.ink},
    tabTextActive: {color: ON_HIGHLIGHT, fontWeight: '800'},
    close: {...ROUNDED, fontSize: 18, color: theme.muted, paddingHorizontal: 4},
  });
