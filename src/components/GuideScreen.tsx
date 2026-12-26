import type {CameraRef} from '@maplibre/maplibre-react-native';
import React, {type RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {RouteData, RouteMode} from '../api/route';
import {inked, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';
import {type EventGroup, exactClock} from '../lib/events';
import {formatDistance, formatDuration} from '../lib/format';
import type {View as GuideStep} from '../lib/guidance';
import {pointAt} from '../lib/routeLine';
import {GUIDE_COLUMN, type Layout, MARGIN} from '../lib/layout';
import type {Station} from '../lib/stations';
import {TILT, zoomForPitch} from '../lib/tilt';
import {pointBeside} from '../lib/tracking';
import {useGuidance} from '../lib/useGuidance';
import {bannerOf, GuideBanner, minutes} from './GuideBanner';
import {GuidePanel} from './GuidePanel';
import {TurnList} from './TurnList';

/** Following along, showing all of the route, or wherever the user moved it. */
export type GuideView = 'follow' | 'route' | 'free';

type Props = {
  route: RouteData;
  mode: RouteMode;
  destination: string;
  to: [number, number];
  /** Set when the trip began from an event. */
  event?: EventGroup;
  stations: readonly Station[];
  layout?: Layout;
  cameraRef: RefObject<CameraRef | null>;
  /** How the map leans and turns now. */
  angle: RefObject<{pitch: number; bearing: number}>;
  view: GuideView;
  onView: (view: GuideView) => void;
  onWholeRoute: (sheetHeight: number) => void;
  onRoute: (route: RouteData) => void;
  /** Which way they are going, for the arrow on the map. */
  onFacing: (degrees: number) => void;
  onEnd: () => void;
  onDone: (event?: EventGroup) => void;
};

const ZOOM = {walk: 17, drive: 16, ride: 15};
/** Points the user sits below the middle, so more of what is ahead shows. */
const AHEAD = 110;
/** The bottom bar alone; a taller sheet pushes the user up by half the rest. */
const BAR = 110;

/** Turn by turn, over the map, until the trip ends or is ended. */
export function GuideScreen(props: Props) {
  const {route, mode, destination, to, event, stations, layout = 'phone', cameraRef, angle, view: mapView, onView, onWholeRoute, onRoute, onFacing, onEnd, onDone} = props;
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const {guide, heading, facing, view, at, now, notice, onBoard, onAlight, onNewTrip} = useGuidance({route, mode, destination, to, onRoute});
  const banner = bannerOf(view, now);
  const [sheet, setSheet] = useState(0);
  const side = layout === 'landscape';

  // A screen reader hears each new move once, not every change of distance.
  const move = view.stage === 'move' ? (banner.small ?? banner.big) : `${view.stage === 'board' ? '' : banner.big}. ${banner.small ?? ''}`;
  const spoken = [view.stage === 'move' && banner.small ? banner.big : null, move].filter(Boolean).join(', ');
  const spokenRef = useRef(spoken);
  spokenRef.current = spoken;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(spokenRef.current);
  }, [move]);
  useEffect(() => {
    if (notice) {
      AccessibilityInfo.announceForAccessibility(notice.title);
    }
  }, [notice?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onFacing(facing), [facing, onFacing]);

  // The first move leans the map back; the ones after wait for it to land.
  const landsAt = useRef(0);
  const follow = useCallback(() => {
    if (Date.now() < landsAt.current) {
      return;
    }
    const flat = angle.current.pitch < TILT.pitch - 5;
    const duration = flat ? 900 : 1000;
    landsAt.current = Date.now() + (flat ? duration : 0);
    const kind = view.stage === 'ride' ? 'ride' : view.stage === 'move' && view.drive ? 'drive' : 'walk';
    const zoom = ZOOM[kind];
    const up = AHEAD - Math.max(0, sheet - BAR) * 0.7;
    // In the middle of the map that shows, not under the column beside it.
    const right = side ? -(GUIDE_COLUMN + MARGIN) / 2 : 0;
    cameraRef.current?.easeTo({
      center: pointBeside(at ?? pointAt(guide.line, view.along), {right, up}, zoom, heading),
      zoom: zoomForPitch(zoom, angle.current.pitch, TILT.pitch, Platform.OS),
      bearing: heading,
      pitch: TILT.pitch,
      duration,
      easing: flat ? 'ease' : 'linear',
    });
  }, [angle, at, cameraRef, guide, heading, sheet, side, view]);
  const followRef = useRef(follow);
  followRef.current = follow;
  useEffect(() => {
    if (mapView === 'follow') {
      followRef.current();
    }
  }, [mapView, now, sheet]);

  const toggleView = () => {
    if (mapView === 'follow') {
      onView('route');
      onWholeRoute(sheet);
    } else {
      onView('follow');
    }
  };

  const viewButton =
    view.stage === 'arrived' ? null : (
      <Pressable
        onPress={toggleView}
        style={[styles.viewButton, mapView !== 'follow' && styles.followButton]}
        accessibilityRole="button"
        accessibilityLabel={mapView === 'follow' ? 'See the whole route' : 'Follow me'}>
        {mapView === 'follow' ? <RouteIcon /> : <Text style={styles.followText}>Follow me</Text>}
      </Pressable>
    );
  const panel = (
    <GuidePanel
      view={view}
      now={now}
      destination={destination}
      event={event}
      stations={stations}
      onBoard={onBoard}
      onAlight={onAlight}
      onNewTrip={onNewTrip}
      onDone={onDone}
    />
  );
  const bar =
    view.stage === 'arrived' ? null : (
      <View style={styles.bar}>
        <View style={styles.barWords}>
          <Text style={styles.arrive} accessibilityLabel={`Get there ${exactClock(view.arrive)}`}>
            {exactClock(view.arrive)}
          </Text>
          <Text style={styles.left} numberOfLines={2}>
            {leftLine(view)}
          </Text>
        </View>
        <Pressable onPress={onEnd} style={styles.end} accessibilityRole="button" accessibilityLabel="End">
          <Text style={styles.endText}>End</Text>
        </Pressable>
      </View>
    );
  const edge = Math.max(insets.bottom, MARGIN);

  if (side) {
    return (
      <View style={styles.fill} pointerEvents="box-none">
        <View style={[styles.column, {top: insets.top + 8, bottom: edge}]} pointerEvents="box-none">
          <GuideBanner view={view} banner={banner} notice={notice} />
          {view.stage !== 'move' ? (
            <View style={styles.card}>{panel}</View>
          ) : view.rest.length > 0 ? (
            <View style={[styles.card, styles.ahead]}>
              <Text style={styles.aheadTitle}>After that</Text>
              <ScrollView style={styles.scroll}>
                <TurnList steps={view.rest} />
              </ScrollView>
            </View>
          ) : null}
          <View style={styles.space} pointerEvents="none" />
          {bar ? <View style={styles.card}>{bar}</View> : null}
        </View>
        <View style={[styles.corner, {bottom: edge}]}>{viewButton}</View>
      </View>
    );
  }

  const wide = layout === 'portrait';
  return (
    <View style={styles.fill} pointerEvents="box-none">
      <View style={[styles.top, wide && styles.topWide, {top: insets.top + 8}]} pointerEvents="none">
        <GuideBanner view={view} banner={banner} notice={notice} />
      </View>
      <View style={[styles.bottom, wide && styles.bottomWide, wide && {bottom: edge}]} pointerEvents="box-none">
        {viewButton}
        <View
          style={wide ? styles.card : [styles.sheet, {paddingBottom: Math.max(insets.bottom, 12)}]}
          onLayout={({nativeEvent}) => setSheet(nativeEvent.layout.height)}>
          {panel}
          {bar}
        </View>
      </View>
    </View>
  );
}

/** Under the arrival time: how far is left, or what a rider needs instead. */
function leftLine(view: GuideStep): string {
  if (view.stage === 'ride') {
    const {arriveAt, timesAre} = view.part.leg;
    if (view.byTime) {
      return 'No location here, so going by the time';
    }
    if (view.off && view.next) {
      return `${minutes(view.next.seconds)} min walk after this stop`;
    }
    const time = Date.parse(arriveAt ?? '');
    return Number.isNaN(time) ? 'On your way' : `Get off at ${exactClock(time)}, ${timesAre === 'realtime' ? 'live' : 'scheduled'}`;
  }
  return `${formatDistance(view.metres)} left, ${formatDuration(Math.max(60, view.seconds))}`;
}

/** Two ends and the way between them. */
function RouteIcon() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const color = {borderColor: theme.link};
  return (
    <View style={styles.icon}>
      <View style={[styles.iconLine, {backgroundColor: theme.link}]} />
      <View style={[styles.iconDot, styles.iconStart, color]} />
      <View style={[styles.iconDot, styles.iconEnd, color]} />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: {...StyleSheet.absoluteFill},
    top: {position: 'absolute', left: 12, right: 12},
    bottom: {position: 'absolute', left: 0, right: 0, bottom: 0},
    topWide: {left: MARGIN, right: MARGIN},
    bottomWide: {left: MARGIN, right: MARGIN},
    column: {position: 'absolute', left: MARGIN, width: GUIDE_COLUMN, gap: 18},
    card: {...inked(theme, 5), borderRadius: 28, paddingBottom: 14},
    ahead: {flexShrink: 1, paddingTop: 14, paddingHorizontal: 16},
    aheadTitle: {...ROUNDED, fontSize: 16, lineHeight: 22, fontWeight: '800', color: theme.text, paddingBottom: 4},
    scroll: {flexGrow: 0},
    space: {flex: 1},
    corner: {position: 'absolute', right: MARGIN - 12},
    viewButton: {
      alignSelf: 'flex-end',
      minWidth: 50,
      height: 50,
      marginRight: 12,
      marginBottom: 16,
      alignItems: 'center',
      justifyContent: 'center',
      ...inked(theme),
      borderRadius: 25,
    },
    followButton: {paddingHorizontal: 18},
    followText: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    icon: {width: 24, height: 24},
    iconLine: {position: 'absolute', left: 10.5, top: 3, width: 3, height: 18, borderRadius: 1.5, transform: [{rotate: '45deg'}]},
    iconDot: {position: 'absolute', width: 10, height: 10, borderRadius: 5, borderWidth: 2.5, backgroundColor: theme.surface},
    iconStart: {left: 0, bottom: 0},
    iconEnd: {right: 0, top: 0},
    sheet: {
      backgroundColor: theme.surface,
      borderWidth: 2.5,
      borderBottomWidth: 0,
      borderColor: theme.ink,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
    },
    bar: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingHorizontal: 18},
    barWords: {flex: 1},
    arrive: {...ROUNDED, fontSize: 24, lineHeight: 30, fontWeight: '800', color: theme.text},
    left: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '700', color: theme.muted},
    end: {
      minWidth: 84,
      height: 50,
      alignItems: 'center',
      justifyContent: 'center',
      ...inked(theme),
      borderRadius: 25,
      backgroundColor: '#ff9fc4',
    },
    endText: {...ROUNDED, fontSize: 17, fontWeight: '800', color: ON_HIGHLIGHT},
  });
