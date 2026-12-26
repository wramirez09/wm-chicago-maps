import {
  Camera,
  type CameraRef,
  Images,
  Map,
  type PressEventWithFeatures,
  type TrackUserLocationChangeEvent,
  UserLocation,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BackHandler,
  type GestureResponderEvent,
  Keyboard,
  type NativeSyntheticEvent,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {Independence, PlaceSummary} from '@wm/shared';

import {BOTTOM_BAR_HEIGHT, BottomBar, type Tab} from './BottomBar';
import {DirectionsAction} from './DirectionsAction';
import {DirectionsSheet} from './DirectionsSheet';
import {GuideScreen, type GuideView} from './GuideScreen';
import {RouteEnds} from './RouteEnds';
import {EventPage} from './EventPage';
import {EventsPanel} from './EventsPanel';
import {FeatureCard, type MapSelection} from './FeatureCard';
import {LayerAttribution} from './LayerAttribution';
import {LayersButton, LayersPanel} from './LayersPanel';
import {LocateButton} from './LocateButton';
import {ReviewForm} from './ReviewForm';
import {InkButton} from './InkButton';
import {PlaceReviews} from './PlaceReviews';
import {ReviewsPanel} from './ReviewsPanel';
import {SEARCH_FIELD_HEIGHT, SearchBar} from './SearchBar';
import {type TimesMode, TimesPanel} from './TimesPanel';
import type {TrainAnswer} from './TrainTimes';
import {ArterialOverlay} from './overlays/ArterialOverlay';
import {BoundaryOverlay} from './overlays/BoundaryOverlay';
import {BusOverlay} from './overlays/BusOverlay';
import {DivvyOverlay} from './overlays/DivvyOverlay';
import {EventOverlay} from './overlays/EventOverlay';
import {ExpresswayOverlay} from './overlays/ExpresswayOverlay';
import {LandmarkOverlay} from './overlays/LandmarkOverlay';
import {MetraOverlay} from './overlays/MetraOverlay';
import {SearchPinOverlay} from './overlays/SearchPinOverlay';
import {RouteOverlay} from './overlays/RouteOverlay';
import {UserArrow} from './overlays/UserArrow';
import {VehicleOverlay} from './overlays/VehicleOverlay';
import {TransitOverlay} from './overlays/TransitOverlay';
import {
  FOCUS_ZOOM,
  LAYER_ACCENT,
  type LayerKey,
  type LayerVisibility,
} from '../config/layers';
import {
  CHICAGO_BOUNDS,
  CHICAGO_CENTER,
  CHICAGO_ZOOM,
  MAP_IMAGES,
  MAX_ZOOM,
  MIN_ZOOM,
  PLACE_ZOOM,
} from '../config/map';
import type {GeocodeResult} from '../api/geocode';
import {settingsStorage} from '../api/storage';
import {type Bbox, useAreas, useBusDirections, useEvents, useLayer, usePlaces, useVehicles} from '../api/hooks';
import type {VehicleData} from '../api/vehicles';
import type {BusStopPlace, NextBusResult} from '../api/nextBus';
import {fetchRoute, type RouteData, type RouteMode} from '../api/route';
import type {
  AreaSummary,
  ArterialProperties,
  BusRouteProperties,
  BusStopProperties,
  DivvyStation,
  ExpresswayProperties,
  MetraLineProperties,
  MetraStationProperties,
  TransitLineProperties,
  TransitStationProperties,
} from '../api/types';
import {
  type Coordinates,
  getCurrentPosition,
  requestLocationPermission,
} from '../lib/device/location';
import {
  bboxMovedSignificantly,
  isInsideBounds,
  metresBetween,
  roundBbox,
} from '../lib/geo';
import {
  isPanGesture,
  type RecenterMode,
  reconcileTrackingChange,
  recenterZoom,
  toTrackUserLocation,
  type TouchPoint,
} from '../lib/recenter';
import {type Bounds, boundsOf, fitCamera} from '../lib/fitCamera';
import {type EventGroup, eventsCredit, groupEvents, upcomingDays} from '../lib/events';
import {type ReviewDraft, type ReviewSubject, useReviewDrafts} from '../lib/reviewDrafts';
import {type Station, toStations} from '../lib/stations';
import {isTilted, TILT, TILTED_FIT, zoomForPitch} from '../lib/tilt';
import {degreesPerPoint, mergeTracked, trackBuses, type Tracked, trackLegs, trackTrains, zoomToNearest} from '../lib/tracking';
import type {SearchResult} from '../search/searchIndex';
import {ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';

/**
 * Inset from the screen's left and right edges, shared by every overlay control
 * so the search bar, compass and buttons all line up on both sides.
 */
const EDGE = 12;

/** Vertical gap between stacked top controls; matches topWrapper's `gap`. */
const STACK_GAP = 8;

const INITIAL_VISIBILITY: LayerVisibility = {
  expressways: true,
  arterials: true,
  transit: true,
  landmarks: true,
  // Live layers start off: turning one on is what makes its first request,
  // so the map still opens instantly and works offline. Buses and Metra are
  // fetched the same way, for size rather than freshness.
  bus: false,
  metra: false,
  divvy: false,
  events: false,
  neighborhoods: false,
};

type PressEvent = NativeSyntheticEvent<PressEventWithFeatures>;

/** Places refetch this long after the camera settles, not on every event. */
const PLACES_DEBOUNCE_MS = 300;

/**
 * Card wording for each independence state. `excluded` (landmarks, parks, and
 * anything outside the independence question) shows nothing: "Excluded" on
 * Cloud Gate would read as an error.
 */
const INDEPENDENCE_LABEL: Record<Independence, string | null> = {
  verified: 'Verified independent',
  vouched: 'Vouched independent',
  unverified: 'Independence unverified',
  chain: 'Chain',
  excluded: null,
};

/** One identity, so an idle overlay does not restart its animation. */
const NO_VEHICLES: VehicleData[] = [];

type Viewport = {zoom: number; center: [number, number]; bearing: number; pitch: number};

const TILT_STORAGE_KEY = 'tilted';

export function MapScreen() {
  const styles = useThemedStyles(createStyles);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraRef>(null);
  const [selected, setSelected] = useState<MapSelection | null>(null);
  // What the last search found. It keeps its pin when the card is closed.
  const [pinned, setPinned] = useState<MapSelection | null>(null);
  const [tab, setTab] = useState<Tab>('map');
  const timesOpen = tab === 'times';
  // Events and reviews are lists over the map; a card waits under them.
  const listOpen = tab === 'events' || tab === 'reviews';
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [openEvent, setOpenEvent] = useState<EventGroup | null>(null);
  const [reviewing, setReviewing] = useState<ReviewSubject | null>(null);
  /** The place whose reviews are open. */
  const [reviewsOf, setReviewsOf] = useState<ReviewSubject | null>(null);
  const {drafts, save: saveDraft, remove: removeDraft} = useReviewDrafts();
  const draftOf = (key: string) => drafts.find(draft => draft.subject.key === key);
  const [layersOpen, setLayersOpen] = useState(false);
  const [timesMode, setTimesMode] = useState<TimesMode>('bus');
  // What each kind of times is showing. The map follows the one on screen.
  const [answers, setAnswers] = useState<Record<TimesMode, TimesAnswer | null>>(NO_ANSWERS);
  const answer = timesOpen ? answers[timesMode] : null;
  const busDirections = useBusDirections({enabled: timesOpen});
  // Which view was last framed: a stop's card opens closer than its answer did.
  const framed = useRef<string | null>(null);
  // The zoom the open card's feature was shown at.
  const openedZoom = useRef(CHICAGO_ZOOM);
  const [chosenLayers, setChosenLayers] =
    useState<LayerVisibility>(INITIAL_VISIBILITY);
  // Buses drawn only because a stop was opened from bus times. They go when
  // its card does, unless the user has the layer on anyway.
  const [busesForStop, setBusesForStop] = useState(false);
  const visibility = useMemo(
    () => (busesForStop ? {...chosenLayers, bus: true} : chosenLayers),
    [busesForStop, chosenLayers],
  );
  const [viewport, setViewport] = useState<Viewport | null>(null);
  // From the camera itself, since two fingers can tilt the map as well.
  const [tilted, setTilted] = useState(() => settingsStorage.getBoolean(TILT_STORAGE_KEY) ?? false);
  // Where a new map opens: at launch, and again when the theme replaces it.
  const opening = viewport ?? {
    center: CHICAGO_CENTER,
    zoom: CHICAGO_ZOOM,
    pitch: tilted ? TILT.pitch : 0,
    bearing: tilted ? TILT.bearing : 0,
  };
  const angle = useRef({pitch: opening.pitch, bearing: opening.bearing});
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [recenterMode, setRecenterMode] = useState<RecenterMode>('off');
  const [outsideChicago, setOutsideChicago] = useState(false);
  // What the bottom bar covers. Everything else at the bottom sits above it.
  const barHeight = insets.bottom + BOTTOM_BAR_HEIGHT;
  // On iOS the map keeps its own controls inside the safe area already.
  const mapInsets = Platform.OS === 'ios' ? NO_INSETS : insets;
  const cardHeight = useRef(0);
  const screen = useWindowDimensions();
  const outsideChicagoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Follow starts once the ease to the user lands; see handleLocated.
  const followTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Where the current one-finger touch on the map began; null once handled.
  const touchStart = useRef<TouchPoint | null>(null);
  // The launch zoom needs both a fix and a style; they arrive in either order.
  const [launchFix, setLaunchFix] = useState<Coordinates | null>(null);
  const [mapReady, setMapReady] = useState(false);
  // Set once anything else has moved the map or is about to. A slow first fix
  // must not pull the user away from what they are looking at.
  const cameraClaimed = useRef(false);
  const [route, setRoute] = useState<RouteData | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeMode, setRouteMode] = useState<RouteMode | null>(null);
  const [routeAskedAt, setRouteAskedAt] = useState(0);
  /** Seconds each way to the selected place takes, for the ways asked about. */
  const [routeTimes, setRouteTimes] = useState<Partial<Record<RouteMode, number>>>({});
  const [routeSteps, setRouteSteps] = useState(false);
  const [routeDown, setRouteDown] = useState(false);
  /** Following the route turn by turn. */
  const [guiding, setGuiding] = useState(false);
  const [guideView, setGuideView] = useState<GuideView>('follow');
  /** Which way the arrow that marks them points. */
  const [facing, setFacing] = useState(0);
  const guidingRef = useRef(guiding);
  guidingRef.current = guiding;
  // The request in progress. Aborted when another mode or place is chosen, so
  // a slow answer never draws over what the user asked for since.
  const routeRequest = useRef<AbortController | null>(null);

  // Overlay collections from the API. Each is persisted to disk and revalidated
  // with its ETag, so after the first launch they render from cache at once —
  // including when the API is unreachable. A failed refetch keeps `data`.
  const expressways = useLayer('expressways');
  const arterials = useLayer('arterials');
  const transitLines = useLayer('transit-lines');
  const transitStations = useLayer('transit-stations');
  const stations = useMemo(() => toStations(transitStations.data), [transitStations.data]);
  // Buses and Metra are fetched only while their layer is on: together they
  // are bigger than everything else on the map put together.
  const busRoutes = useLayer('bus-routes', {enabled: visibility.bus});
  const busStops = useLayer('bus-stops', {enabled: visibility.bus});
  const metraLines = useLayer('metra-lines', {enabled: visibility.metra});
  const metraStations = useLayer('metra-stations', {enabled: visibility.metra});

  // The bbox that places are fetched for. Starts as the whole city so
  // landmarks draw before the first camera event; after that it follows the
  // viewport, debounced, and only when the view moved by more than ~10%.
  const [placesBbox, setPlacesBbox] = useState<Bbox>(CHICAGO_BOUNDS);
  const placesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (placesTimer.current) {
        clearTimeout(placesTimer.current);
      }
    },
    [],
  );
  const landmarks = usePlaces(placesBbox, 'landmark');
  // Places are keyed by viewport, so a pan starts a *new* query. React Query
  // keeps data on a failed refetch of the same key, but a new key that fails
  // (offline, API down) has no data at all, and the landmarks would vanish
  // on the first significant pan. Keep drawing the last successful collection
  // instead.
  const lastLandmarks = useRef(landmarks.data);
  if (landmarks.data) {
    lastLandmarks.current = landmarks.data;
  }
  const landmarkData = landmarks.data ?? lastLandmarks.current;

  // Live buses and trains, for whatever was asked about: the open card, the
  // rides of a transit trip, or the bus times answer.
  const tracked = useMemo(
    () =>
      mergeTracked(
        route ? trackLegs(route.legs) : null,
        selected?.tracked,
        answer?.tracked,
      ),
    [answer?.tracked, route, selected?.tracked],
  );
  const buses = useVehicles('bus', tracked.bus);
  const trains = useVehicles('rail', tracked.rail);

  // One day of events, shared by the list and the map.
  const days = upcomingDays(Date.now(), EVENT_DAYS);
  const today = days[0].day;
  const eventDay = pickedDay && pickedDay >= today ? pickedDay : today;
  const eventsOnMap = visibility.events || tab === 'events';
  const dayEvents = useEvents(eventDay, {enabled: eventsOnMap});
  const events = useMemo(
    () => groupEvents(dayEvents.data, eventDay, Date.now()),
    [dayEvents.data, eventDay],
  );
  const eventDayName = days
    .filter(option => option.day === eventDay)
    .map(({name, date}) => (eventDay === today ? name : `${name} ${date}`))[0];

  // Boundary polygons are fetched only while their layer is on.
  const communityAreas = useAreas({enabled: visibility.neighborhoods});

  // Fires once per gesture, at rest — not per frame — so no debounce needed.
  // The bbox is snapped so small pans reuse cached viewport queries.
  const cancelPendingFollow = useCallback(() => {
    if (followTimer.current) {
      clearTimeout(followTimer.current);
      followTimer.current = null;
    }
  }, []);

  useEffect(() => cancelPendingFollow, [cancelPendingFollow]);

  /** Shows the "outside Chicago" hint for a few seconds. */
  const showOutsideChicago = useCallback(() => {
    if (outsideChicagoTimer.current) {
      clearTimeout(outsideChicagoTimer.current);
    }
    setOutsideChicago(true);
    outsideChicagoTimer.current = setTimeout(() => setOutsideChicago(false), 5000);
  }, []);

  useEffect(
    () => () => {
      if (outsideChicagoTimer.current) {
        clearTimeout(outsideChicagoTimer.current);
      }
    },
    [],
  );

  /**
   * Any camera move we start ourselves (a tapped feature, a search result) has
   * to stop following first, or the native camera snaps straight back to the
   * user on the next location update.
   */
  const stopFollowing = useCallback(() => {
    cameraClaimed.current = true;
    cancelPendingFollow();
    setRecenterMode('off');
    setGuideView(view => (view === 'follow' ? 'free' : view));
  }, [cancelPendingFollow]);

  /**
   * A drag on the map stops following, as in Google Maps.
   *
   * Detected from raw touches rather than map events: onRegionWillChange's
   * `userInteraction` is also true on Android for the tracking camera's own
   * moves, so it cannot tell a drag from following. And the native camera's
   * own "tracking dismissed" event is not reliable enough to be the only way
   * out — when it was, the map snapped back to the user on every GPS fix and
   * could not be panned.
   */
  const handleMapTouchStart = useCallback((event: GestureResponderEvent) => {
    const {pageX, pageY, touches} = event.nativeEvent;
    cameraClaimed.current = true;
    touchStart.current = touches.length === 1 ? {x: pageX, y: pageY} : null;
  }, []);

  const handleMapTouchMove = useCallback(
    (event: GestureResponderEvent) => {
      const start = touchStart.current;
      if (!start) {
        return;
      }
      const {pageX, pageY, touches} = event.nativeEvent;
      if (touches.length !== 1) {
        // Became a pinch: not a pan, so stop watching this touch.
        touchStart.current = null;
        // Guidance sets the zoom, so it has to let go for a pinch too.
        setGuideView(view => (view === 'follow' ? 'free' : view));
        return;
      }
      if (isPanGesture(start, {x: pageX, y: pageY}, touches.length)) {
        touchStart.current = null;
        stopFollowing();
      }
    },
    [stopFollowing],
  );

  // Native may only step tracking down (e.g. rotating out of compass mode);
  // see reconcileTrackingChange for why it never turns tracking back on.
  const handleTrackUserLocationChange = useCallback(
    (event: NativeSyntheticEvent<TrackUserLocationChangeEvent>) => {
      const reported = event.nativeEvent.trackUserLocation;
      setRecenterMode(current => reconcileTrackingChange(current, reported));
    },
    [],
  );

  const handleRegionDidChange = useCallback(
    (event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
      const {bounds, zoom, center, bearing, pitch} = event.nativeEvent;
      setViewport({zoom, center, bearing, pitch});
      angle.current = {pitch, bearing};
      if (guidingRef.current) {
        // It tilts the map itself, and moves too often to look for places.
        return;
      }
      setTilted(isTilted(pitch));

      if (placesTimer.current) {
        clearTimeout(placesTimer.current);
      }
      placesTimer.current = setTimeout(() => {
        placesTimer.current = null;
        setPlacesBbox(current =>
          bboxMovedSignificantly(current, bounds) ? roundBbox(bounds) : current,
        );
      }, PLACES_DEBOUNCE_MS);
    },
    [],
  );


  const clearRoute = useCallback(() => {
    routeRequest.current?.abort();
    routeRequest.current = null;
    setRoute(null);
    setRouteMode(null);
    setRouteTimes({});
    setRouteSteps(false);
    setRouteDown(false);
    setGuiding(false);
    setRouteError(null);
    setRouteLoading(false);
  }, []);

  const toggleLayer = useCallback((key: LayerKey) => {
    // From what is on screen: buses shown for a stop turn off, not on.
    setChosenLayers(current => ({...current, [key]: !visibility[key]}));
    setBusesForStop(false);
  }, [visibility]);

  const select = useCallback((selection: MapSelection | null, layer?: LayerKey) => {
    setSelected(selection);
    setLayersOpen(false);
    if (selection) {
      // It has a card to show, which a list would cover.
      setTab(current => (current === 'times' ? current : 'map'));
      setOpenEvent(null);
    }
    // Going from one bus stop to the next keeps the buses.
    setBusesForStop(current => current && layer === 'bus');
    // A route belongs to the selection it was asked for.
    clearRoute();
  }, [clearRoute]);

  /**
   * Every overlay funnels its taps through here. `describe` turns that layer's
   * feature properties into card content; the camera move is shared.
   */
  const selectFeature = useCallback(
    <T,>(
      layer: LayerKey,
      describe: (
        properties: T,
        center: [number, number] | null,
      ) => Omit<MapSelection, 'accent'>,
    ) =>
      (event: PressEvent) => {
        const feature = event.nativeEvent.features[0];
        // A stray touch on the way must not swap the route for a card.
        if (!feature || guidingRef.current) {
          return;
        }

        const center = centerOf(feature.geometry);

        stopFollowing();
        select(
          {
            ...describe(feature.properties as T, center),
            accent: LAYER_ACCENT[layer],
            coordinates: center ?? undefined,
          },
          layer,
        );

        if (center) {
          openedZoom.current = FOCUS_ZOOM[layer];
          cameraRef.current?.easeTo({
            center,
            zoom: FOCUS_ZOOM[layer],
            duration: 400,
          });
        }
      },
    [select, stopFollowing],
  );

  /**
   * Moves the map, first leaning it if it leans another way: doing both in one
   * move lands in the wrong place on iOS.
   */
  const moveLeaning = useCallback(
    ({pitch, ...rest}: {center: [number, number]; zoom: number; pitch: number; bearing: number}) => {
      const lean = Math.abs(angle.current.pitch - pitch) > 1;
      if (lean) {
        cameraRef.current?.setStop({pitch, duration: 0});
        angle.current = {...angle.current, pitch};
      }
      const move = () => cameraRef.current?.easeTo({...rest, pitch, duration: 700});
      if (lean) {
        setTimeout(move, 60);
      } else {
        move();
      }
    },
    [],
  );

  /** Shows all of an area between the search bar and a card this tall. */
  const showAll = useCallback(
    (bounds: Bounds, card: number, above = 0, pitch = angle.current.pitch) => {
      const camera = fitCamera(
        bounds,
        screen,
        {
          top: insets.top + EDGE + SEARCH_FIELD_HEIGHT + HINT_ROOM + above,
          bottom: card + 24,
          left: 32,
          right: 32,
        },
        {min: MIN_ZOOM, max: 16},
      );
      const zoom = isTilted(pitch)
        ? Math.max(MIN_ZOOM, camera.zoom - TILTED_FIT)
        : camera.zoom;
      openedZoom.current = zoom;
      moveLeaning({center: camera.center, zoom, pitch, bearing: 0});
    },
    [insets.top, moveLeaning, screen],
  );

  /** Closes in on a searched-for spot and opens its card. */
  const showPinned = useCallback(
    (place: MapSelection & {coordinates: [number, number]}) => {
      stopFollowing();
      setPinned(place);
      select(place);
      openedZoom.current = PLACE_ZOOM;
      // They asked for this spot, so its trains arriving must not zoom back out.
      framed.current = `card:${place.coordinates.join(',')}`;
      cameraRef.current?.easeTo({center: place.coordinates, zoom: PLACE_ZOOM, duration: 600});
    },
    [select, stopFollowing],
  );

  const handlePinPress = useCallback(() => {
    if (guidingRef.current) {
      return;
    }
    if (routeMode && selected === pinned) {
      setRouteDown(false);
    } else if (pinned?.coordinates) {
      showPinned({...pinned, coordinates: pinned.coordinates});
    }
  }, [pinned, routeMode, selected, showPinned]);

  const handleSearchClear = useCallback(() => {
    setPinned(null);
    if (pinned && selected === pinned) {
      select(null);
    }
  }, [pinned, select, selected]);

  const handleSearchSelect = useCallback(
    (result: SearchResult) => {
      // Searching for something on a hidden layer should show it, not fly to
      // blank map.
      setChosenLayers(current =>
        current[result.layer] ? current : {...current, [result.layer]: true},
      );

      const placeId = result.live?.kind === 'place' ? result.live.id : undefined;
      const place = {
        title: result.title,
        subtitle: result.subtitle,
        accent: result.accent,
        coordinates: result.center,
        live: result.live,
        contact: placeId ? {name: result.title, near: result.center, placeId} : undefined,
        review: placeId ? reviewOfPlace(placeId, result.title) : undefined,
        tracked: result.tracked,
      };
      if (!result.bounds) {
        showPinned(place);
        return;
      }
      // A whole street or line has no one spot to mark.
      stopFollowing();
      setPinned(null);
      select(place);
      showAll(result.bounds, barHeight + SHORT_CARD);
    },
    [barHeight, select, showAll, showPinned, stopFollowing],
  );

  const openTimes = useCallback(() => {
    cameraClaimed.current = true;
    select(null);
    setTab('times');
  }, [select]);

  const handleBusAnswer = useCallback(
    (result: NextBusResult | null) => {
      const {kind, routeId} = result?.answer ?? {};
      const known = kind === 'ARRIVALS' || kind === 'NO_ARRIVALS';
      const bus = {
        tracked: known && routeId ? trackBuses(routeId) : null,
        stop: result?.stop?.coordinates ?? null,
      };
      setAnswers(current => ({...current, bus}));
      if (result?.stop) {
        stopFollowing();
        cameraRef.current?.easeTo({...belowPanel(result.stop.coordinates, 13, angle.current.bearing), duration: 600});
      }
    },
    [stopFollowing],
  );

  const handleTrainAnswer = useCallback(
    (result: TrainAnswer | null) => {
      const train = result && {
        tracked: trackTrains(result.lines.join(',')),
        stop: result.station.coordinates,
      };
      setAnswers(current => ({...current, train}));
    },
    [],
  );

  // Moves to a station once, not again each time one of its lines is picked.
  const trainStop = answers.train?.stop;
  useEffect(() => {
    if (trainStop) {
      stopFollowing();
      cameraRef.current?.easeTo({...belowPanel(trainStop, 13, angle.current.bearing), duration: 600});
    }
  }, [stopFollowing, trainStop]);

  /** From a train answer to the station's card, as tapping it would open. */
  const handleShowStation = useCallback(
    (station: Station) => {
      setTab('map');
      setChosenLayers(current => (current.transit ? current : {...current, transit: true}));
      stopFollowing();
      const lines = station.lines.join(', ');
      select({
        title: station.name,
        subtitle: lines ? `CTA · ${lines}` : 'CTA station',
        accent: LAYER_ACCENT.transit,
        coordinates: station.coordinates,
        live: {kind: 'arrivals', stop: station.id, mode: 'rail'},
        tracked: trackTrains(lines),
      });
      openedZoom.current = FOCUS_ZOOM.transit;
      cameraRef.current?.easeTo({
        center: station.coordinates,
        zoom: FOCUS_ZOOM.transit,
        duration: 600,
      });
    },
    [select, stopFollowing],
  );

  /** From a bus answer to the stop itself: every bus there, and how to reach it. */
  const handleShowBusStop = useCallback(
    (stop: BusStopPlace, busRoute: string) => {
      setTab('map');
      stopFollowing();
      select({
        title: stop.name,
        subtitle: `Bus stop · ${busRoute}`,
        accent: LAYER_ACCENT.bus,
        coordinates: stop.coordinates,
        live: {kind: 'arrivals', stop: stop.id, mode: 'bus'},
        tracked: trackBuses(busRoute),
      });
      setBusesForStop(true);
      openedZoom.current = FOCUS_ZOOM.bus;
      cameraRef.current?.easeTo({center: stop.coordinates, zoom: FOCUS_ZOOM.bus, duration: 600});
    },
    [select, stopFollowing],
  );

  const handleSelectAddress = useCallback(
    ({name, title, subtitle, center, lookupId}: GeocodeResult) =>
      showPinned({
        title,
        // A named place's address has its own line on the card.
        subtitle: name ? '' : subtitle,
        accent: '#7b84a8',
        coordinates: center,
        // A plain address is someone's door: nobody to call, and nothing to review.
        contact: name ? {name, near: center, lookupId, address: subtitle} : undefined,
        review: name ? {key: `spot:${name}:${center.join(',')}`, title, subtitle} : undefined,
      }),
    [showPinned],
  );

  /**
   * Off → follow. Ease in first, then hand the camera to native tracking.
   * Tracking keeps whatever zoom the map has and jumps rather than animates,
   * so enabling it straight away would cancel the ease and leave the user
   * zoomed out at city scale. A drag during the ease cancels the handover.
   */
  const handleLocated = useCallback(
    (coordinates: Coordinates) => {
      const duration = 600;
      cameraClaimed.current = true;
      setUserLocation(coordinates);
      cancelPendingFollow();

      // Native tracking ignores the Camera's maxBounds, so following a user
      // outside the city drags the Chicago map to wherever they are — on the
      // simulator's default location, downtown San Francisco. Stay on the
      // city and say why instead.
      if (!isInsideBounds([coordinates.longitude, coordinates.latitude], CHICAGO_BOUNDS)) {
        setRecenterMode('off');
        showOutsideChicago();
        return;
      }

      cameraRef.current?.easeTo({
        center: [coordinates.longitude, coordinates.latitude],
        zoom: recenterZoom(viewport?.zoom ?? CHICAGO_ZOOM),
        bearing: restingBearing(angle.current.pitch),
        duration,
      });
      followTimer.current = setTimeout(() => {
        followTimer.current = null;
        setRecenterMode('follow');
      }, duration + 50);
    },
    [cancelPendingFollow, showOutsideChicago, viewport?.zoom],
  );

  // At launch, find the user. Without permission or a fix the map simply stays
  // on the whole city; the recenter button is where problems are explained.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if ((await requestLocationPermission()) !== 'granted') {
          return;
        }
        const fix = await getCurrentPosition({timeoutMs: 12_000});
        if (mounted) {
          setLaunchFix(fix);
        }
      } catch {
        // No fix in time.
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!launchFix || !mapReady) {
      return;
    }
    setLaunchFix(null);
    if (cameraClaimed.current) {
      // Too late to move the map, but still worth showing where they are.
      setUserLocation(current => current ?? launchFix);
    } else {
      handleLocated(launchFix);
    }
  }, [handleLocated, launchFix, mapReady]);

  const handleRecenterModeChange = useCallback((mode: RecenterMode) => {
    setRecenterMode(mode);
    if (mode === 'follow') {
      // Leaving compass mode: back to north up, as Google Maps does.
      cameraRef.current?.setStop({bearing: restingBearing(angle.current.pitch), duration: 300});
    }
  }, []);

  const toggleTilt = useCallback(() => {
    const next = !tilted;
    cameraClaimed.current = true;
    settingsStorage.set(TILT_STORAGE_KEY, next);
    setTilted(next);
    const {center, zoom} = viewport ?? {center: CHICAGO_CENTER, zoom: CHICAGO_ZOOM};
    const target = {
      center,
      zoom: next ? Math.max(zoom, TILT.zoom) : zoom,
      pitch: next ? TILT.pitch : 0,
      bearing: next ? TILT.bearing : 0,
    };
    // Now rather than on arrival, so changing the theme on the way there opens
    // the new map where this one was going.
    setViewport(target);
    cameraRef.current?.easeTo({
      ...target,
      zoom: zoomForPitch(target.zoom, angle.current.pitch, target.pitch, Platform.OS),
      duration: 700,
    });
  }, [tilted, viewport]);

  const requestDirections = useCallback(async (mode: RouteMode) => {
    const destination = selected?.coordinates;
    if (!destination) {
      return;
    }

    routeRequest.current?.abort();
    const request = new AbortController();
    routeRequest.current = request;
    const superseded = () => request.signal.aborted;

    setRouteMode(mode);
    setRouteSteps(false);
    setRouteDown(false);
    setRouteAskedAt(Date.now());
    setRoute(null);
    setRouteLoading(true);
    setRouteError(null);

    try {
      const status = await requestLocationPermission();
      if (superseded()) {
        return;
      }
      if (status !== 'granted') {
        setRouteError('Directions need your location.');
        return;
      }
      // Asked for every time (a fix under 10 s old is reused): userLocation is
      // only updated by this and the locate button, so routing from it would
      // start wherever the user was the first time.
      const origin = await getCurrentPosition({timeoutMs: 12_000});
      if (superseded()) {
        return;
      }
      setUserLocation(origin);

      // Routes start from the user. Outside Chicago that is a request the
      // routing server may reject (walking routes are distance-capped), and not a
      // route this app has any business drawing.
      if (!isInsideBounds([origin.longitude, origin.latitude], CHICAGO_BOUNDS)) {
        setRouteError(
          "Directions start from your location, and you're outside Chicago.",
        );
        return;
      }

      if (metresBetween([origin.longitude, origin.latitude], destination) < HERE) {
        setRouteError('You’re already there.');
        return;
      }

      const result = await fetchRoute(
        mode,
        [origin.longitude, origin.latitude],
        destination,
        request.signal,
      );
      if (!superseded()) {
        setRoute(result);
        setRouteTimes(known => ({...known, [mode]: result.durationSeconds}));
      }
    } catch (error) {
      if (!superseded()) {
        setRouteError(error instanceof Error ? error.message : 'Could not get directions.');
      }
    } finally {
      if (!superseded()) {
        setRouteLoading(false);
      }
    }
  }, [selected?.coordinates]);

  // A new route, or one uncovered by pulling its sheet down: show all of it,
  // once the sheet has its new height. `showAll` is read through a ref so that
  // nothing else moves the map.
  const showAllRef = useRef(showAll);
  showAllRef.current = showAll;
  useEffect(() => {
    const bounds = route && boundsOf(route.geometry.coordinates);
    if (!bounds || guiding) {
      return;
    }
    const timer = setTimeout(() => showAllRef.current(bounds, cardHeight.current, ROUTE_ROOM, restingPitch()), 150);
    return () => clearTimeout(timer);
  }, [guiding, route, routeDown]);

  const startGuiding = useCallback(() => {
    stopFollowing();
    setGuideView('follow');
    setGuiding(true);
  }, [stopFollowing]);

  /** All of the route at once, flat, between the banner and the bottom sheet. */
  const showWholeRoute = useCallback(
    (sheet: number) => {
      const bounds = route && boundsOf(route.geometry.coordinates);
      if (bounds) {
        showAll(bounds, sheet, GUIDE_ROOM, 0);
      }
    },
    [route, showAll],
  );

  const finishGuiding = useCallback(
    (event?: EventGroup) => {
      select(null);
      const pitch = restingPitch();
      const {center, zoom} = viewport ?? {center: CHICAGO_CENTER, zoom: CHICAGO_ZOOM};
      moveLeaning({center, zoom, pitch, bearing: restingBearing(pitch)});
      if (event) {
        setOpenEvent(event);
      }
    },
    [moveLeaning, select, viewport],
  );

  // The stop or station whose vehicles are showing, if one is.
  const panelStop = answer?.stop ?? null;
  const cardStop = selected?.live?.kind === 'arrivals' ? selected.coordinates : undefined;
  const watchedStop = panelStop ?? cardStop;

  // Once per view, when its first positions arrive: zoom out if the nearest
  // vehicle is off screen. After that the camera is the user's.
  useEffect(() => {
    if (!watchedStop) {
      framed.current = null;
      return;
    }
    const vehicles = [...(buses.data?.vehicles ?? []), ...(trains.data?.vehicles ?? [])];
    const view = `${panelStop ? 'panel' : 'card'}:${watchedStop.join(',')}`;
    // A route has the camera while it shows.
    if (route || framed.current === view || vehicles.length === 0) {
      return;
    }
    framed.current = view;
    const closest = panelStop ? 13 : openedZoom.current;
    const zoom = zoomToNearest(watchedStop, vehicles, closest);
    if (zoom < closest) {
      cameraRef.current?.easeTo({
        ...(panelStop ? belowPanel(watchedStop, zoom, angle.current.bearing) : {center: watchedStop, zoom}),
        duration: 800,
      });
    }
  }, [buses.data, panelStop, route, trains.data, watchedStop]);

  const handleMapPress = useCallback(() => select(null), [select]);
  // Touching the map makes room for it, rather than losing the route.
  const handleMapBackgroundPress = listOpen || guiding
    ? undefined
    : routeMode
      ? () => setRouteDown(true)
      : handleMapPress;

  const toggleLayers = useCallback(() => {
    Keyboard.dismiss();
    setLayersOpen(open => !open);
  }, []);

  const showTab = useCallback(
    (next: Tab) => {
      Keyboard.dismiss();
      setLayersOpen(false);
      if (next === 'times') {
        openTimes();
      } else {
        setTab(next);
      }
    },
    [openTimes],
  );

  const handleEventDirections = useCallback(
    (event: EventGroup) => {
      stopFollowing();
      setChosenLayers(current => ({...current, events: true}));
      select({
        title: event.title,
        subtitle: event.venue ?? 'Event',
        accent: LAYER_ACCENT.events,
        coordinates: event.coordinates,
        event,
      });
      openedZoom.current = FOCUS_ZOOM.events;
      cameraRef.current?.easeTo({center: event.coordinates, zoom: FOCUS_ZOOM.events, duration: 600});
    },
    [select, stopFollowing],
  );

  const handleSaveDraft = useCallback(
    (draft: ReviewDraft) => {
      saveDraft(draft);
      setReviewing(null);
    },
    [saveDraft],
  );

  // Android's back button closes whatever is on top before leaving the app.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (reviewing) {
        setReviewing(null);
      } else if (reviewsOf) {
        setReviewsOf(null);
      } else if (openEvent) {
        setOpenEvent(null);
      } else if (guiding) {
        setGuiding(false);
      } else if (layersOpen) {
        setLayersOpen(false);
      } else if (tab !== 'map') {
        setTab('map');
      } else if (routeSteps) {
        setRouteSteps(false);
      } else if (routeMode) {
        clearRoute();
      } else {
        return false;
      }
      return true;
    });
    return () => subscription.remove();
  }, [clearRoute, guiding, layersOpen, openEvent, reviewing, reviewsOf, routeMode, routeSteps, tab]);

  const routeOpen = Boolean(selected && routeMode && !layersOpen && !listOpen && !guiding);

  const hints: string[] = [];
  if (outsideChicago) {
    hints.push("You're outside Chicago, so the map stays on the city");
  }

  hints.push(...liveHints(tracked.bus, buses, 'bus', 'buses'));
  hints.push(...liveHints(tracked.rail, trains, 'train', 'trains'));

  return (
    <View style={styles.container}>
      {/* Observes touches without claiming them, so the map still gets every
          gesture; see handleMapTouchStart. */}
      <View
        style={styles.map}
        onTouchStart={handleMapTouchStart}
        onTouchMove={handleMapTouchMove}>
        {/* Remounted when the look changes: swapping the style in place drops
            our images on Android. The camera starts again where it was. */}
        <Map
          key={theme.name}
          style={styles.map}
          mapStyle={theme.mapStyle}
          onPress={handleMapBackgroundPress}
          onDidFinishLoadingStyle={() => setMapReady(true)}
          onRegionDidChange={handleRegionDidChange}
          compass
          // The search row spans the full width, so the compass sits below it.
          compassPosition={{
            top: mapInsets.top + EDGE + SEARCH_FIELD_HEIGHT + 2 * STACK_GAP,
            right: EDGE,
          }}
          logoPosition={{bottom: mapInsets.bottom + BOTTOM_BAR_HEIGHT + EDGE, left: EDGE}}
          attributionPosition={{
            bottom: mapInsets.bottom + BOTTOM_BAR_HEIGHT + EDGE,
            right: EDGE + LOCATE_SIZE + STACK_GAP,
          }}>
          <Camera
            ref={cameraRef}
            initialViewState={{
              ...opening,
              zoom: zoomForPitch(opening.zoom, 0, opening.pitch, Platform.OS),
            }}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            maxBounds={CHICAGO_BOUNDS}
            trackUserLocation={toTrackUserLocation(recenterMode)}
            onTrackUserLocationChange={handleTrackUserLocationChange}
          />

          <Images images={MAP_IMAGES} />

          {/* Boundaries first, so every other layer draws on top of them. */}
          <BoundaryOverlay
            layer="neighborhoods"
            visible={visibility.neighborhoods}
            data={communityAreas.data}
            labelField="name"
            onPress={selectFeature<AreaSummary>('neighborhoods', p => ({
              title: p.name,
              subtitle: `Community area ${p.number}`,
            }))}
          />

          {/* Declaration order is draw order within each `beforeId` group:
              arterials sit under expressways, which sit under transit. */}
          <ArterialOverlay
            visible={visibility.arterials}
            data={arterials.data}
            onPress={selectFeature<ArterialProperties>('arterials', p => ({
              title: p.name,
              subtitle: p.kind === 'primary' ? 'Major street' : 'Street',
            }))}
          />
          <ExpresswayOverlay
            visible={visibility.expressways}
            data={expressways.data}
            onPress={selectFeature<ExpresswayProperties>('expressways', p => ({
              title: p.localName || p.name || p.ref,
              subtitle: [p.ref, p.localName ? p.name : '']
                .filter(Boolean)
                .join(' · '),
            }))}
          />
          <TransitOverlay
            visible={visibility.transit}
            lines={transitLines.data}
            stations={transitStations.data}
            onPress={selectFeature<TransitLineProperties | TransitStationProperties>(
              'transit',
              p =>
                'line' in p
                  ? {title: `${p.line} Line`, subtitle: 'CTA rail', tracked: trackTrains(p.line)}
                  : {
                      title: p.name,
                      subtitle: p.lines ? `CTA · ${p.lines}` : 'CTA station',
                      // A station whose upstream stop id is unknown carries
                      // null, and simply offers no arrivals.
                      live: p.stopId
                        ? {kind: 'arrivals', stop: p.stopId, mode: 'rail'}
                        : undefined,
                      tracked: trackTrains(p.lines),
                    },
            )}
          />
          <BusOverlay
            visible={visibility.bus}
            routes={busRoutes.data}
            stops={busStops.data}
            onPress={selectFeature<BusRouteProperties | BusStopProperties>('bus', p =>
              'route' in p
                ? {
                    title: `Route ${p.route}`,
                    subtitle: p.name || 'CTA bus',
                    tracked: trackBuses(p.route),
                  }
                : {
                    title: p.name,
                    subtitle: p.routes ? `Bus stop · ${p.routes}` : 'Bus stop',
                    live: p.stopId
                      ? {kind: 'arrivals', stop: p.stopId, mode: 'bus'}
                      : undefined,
                    tracked: trackBuses(p.routes),
                  },
            )}
          />
          <MetraOverlay
            visible={visibility.metra}
            lines={metraLines.data}
            stations={metraStations.data}
            onPress={selectFeature<MetraLineProperties | MetraStationProperties>(
              'metra',
              p =>
                'line' in p
                  ? {title: `${p.line} Line`, subtitle: 'Metra'}
                  : {
                      title: p.name,
                      subtitle: p.lines ? `Metra · ${p.lines}` : 'Metra station',
                      live: p.stopId
                        ? {kind: 'arrivals', stop: p.stopId, mode: 'metra'}
                        : undefined,
                    },
            )}
          />
          <RouteOverlay route={route} />
          <DivvyOverlay
            visible={visibility.divvy}
            onPress={selectFeature<DivvyStation>('divvy', p => ({
              title: p.name,
              subtitle: p.renting
                ? 'Divvy station · live'
                : 'Divvy station · not renting',
              details: [
                `${p.bikes} bikes available (${p.ebikes} e-bikes)`,
                `${p.docks} open docks`,
              ],
            }))}
          />
          <EventOverlay
            visible={eventsOnMap}
            events={events}
            onOpen={event => (guiding ? undefined : setOpenEvent(event))}
          />
          <LandmarkOverlay
            visible={visibility.landmarks}
            data={landmarkData}
            onPress={selectFeature<PlaceSummary>('landmarks', (p, center) => ({
              title: p.name,
              // Native feature properties drop null values, so a missing
              // communityArea arrives as undefined; filter(Boolean) covers both.
              subtitle: [p.communityArea, INDEPENDENCE_LABEL[p.independence]]
                .filter(Boolean)
                .join(' · '),
              live: {kind: 'place', id: p.id},
              contact: center ? {name: p.name, near: center, placeId: p.id} : undefined,
              review: reviewOfPlace(p.id, p.name),
            }))}
          />

          <VehicleOverlay mode="bus" vehicles={buses.data?.vehicles ?? NO_VEHICLES} />
          <VehicleOverlay mode="rail" vehicles={trains.data?.vehicles ?? NO_VEHICLES} />

          {/* Hidden while a route leads somewhere else, or it would look like its end. */}
          <SearchPinOverlay
            at={routeMode && selected !== pinned ? null : (pinned?.coordinates ?? null)}
            onPress={handlePinPress}
          />

          {userLocation ? (
            <UserLocation animated accuracy heading={recenterMode === 'heading'}>
              {guiding ? <UserArrow facing={facing} /> : null}
            </UserLocation>
          ) : null}
        </Map>
      </View>

      {listOpen ? (
        <View
          style={[
            styles.listWrapper,
            {
              bottom: barHeight,
              top:
                insets.top +
                EDGE +
                SEARCH_FIELD_HEIGHT +
                (tab === 'events' ? EVENTS_GAP : 2 * STACK_GAP),
            },
          ]}>
          {tab === 'events' ? (
            <EventsPanel
              days={days}
              day={eventDay}
              onDay={setPickedDay}
              events={events}
              loading={dayEvents.isPending}
              failed={dayEvents.isError}
              onRetry={dayEvents.refetch}
              from={userLocation}
              onOpen={setOpenEvent}
            />
          ) : (
            <ReviewsPanel
              drafts={drafts}
              onWrite={setReviewing}
              onDelete={removeDraft}
              onFindPlace={() => setTab('map')}
            />
          )}
        </View>
      ) : null}

      <View
        style={[styles.topWrapper, {top: insets.top + EDGE}]}
        pointerEvents="box-none">
        {/* Takes the search bar's place: at the top, the keyboard never covers it. */}
        <TimesPanel
          visible={timesOpen}
          mode={timesMode}
          onModeChange={setTimesMode}
          onClose={() => setTab('map')}
          busDirections={busDirections.data?.routes}
          stations={stations}
          onShowStop={handleShowBusStop}
          onBusAnswer={handleBusAnswer}
          onShowStation={handleShowStation}
          onTrainAnswer={handleTrainAnswer}
        />
        {routeOpen ? (
          <RouteEnds
            destination={selected!.title}
            onBack={routeSteps ? () => setRouteSteps(false) : clearRoute}
          />
        ) : null}
        {timesOpen || routeOpen || guiding ? null : (
          <View style={styles.searchRow} pointerEvents="box-none">
            <View style={styles.search}>
              <SearchBar
                onSelect={handleSearchSelect}
                onSelectAddress={handleSelectAddress}
                onClear={handleSearchClear}
              />
            </View>
            <LayersButton open={layersOpen} onPress={toggleLayers} />
          </View>
        )}
        {listOpen || guiding ? null : hints.map(hint => (
          <View key={hint} style={styles.hint}>
            <Text style={styles.hintText}>{hint}</Text>
          </View>
        ))}
      </View>

      {/* Bottom-left: credits for the overlay data, which differ per layer and
          come from the layer index. Hidden behind the card, like the locate
          button, so nothing sits under an open card. */}
      {selected || layersOpen || listOpen ? null : (
        <View
          style={[styles.attributionWrapper, {bottom: barHeight + EDGE + LOGO_HEIGHT + 4}]}
          pointerEvents="box-none">
          <LayerAttribution
            visibility={visibility}
            eventsCredit={eventsOnMap ? eventsCredit(events) : null}
          />
        </View>
      )}

      {/* Bottom-right, beside the basemap's own attribution button, and hidden
          behind the card while one is open so the two never overlap. */}
      {selected || layersOpen || listOpen ? null : (
        <View
          style={[styles.locateWrapper, {bottom: barHeight + EDGE}]}
          pointerEvents="box-none">
          <LocateButton
            mode={recenterMode}
            onLocated={handleLocated}
            onModeChange={handleRecenterModeChange}
          />
        </View>
      )}

      {selected && !routeOpen && !guiding && !layersOpen && !listOpen ? (
        <View
          style={[styles.cardWrapper, {paddingBottom: barHeight + 14}]}
          onLayout={event => {
            cardHeight.current = event.nativeEvent.layout.height;
          }}
          pointerEvents="box-none">
          <FeatureCard
            selection={selected}
            onDismiss={handleMapPress}
            footer={
              <>
                {selected.coordinates ? (
                  <DirectionsAction onRequest={requestDirections} />
                ) : null}
                {selected.review ? (
                  <View style={styles.seeReviews}>
                    <InkButton text="See reviews" onPress={() => setReviewsOf(selected.review!)} />
                  </View>
                ) : null}
              </>
            }
          />
        </View>
      ) : null}

      {layersOpen ? (
        <View
          style={[
            styles.layersWrapper,
            {bottom: barHeight, top: insets.top + EDGE + SEARCH_FIELD_HEIGHT + 2 * STACK_GAP},
          ]}
          pointerEvents="box-none">
          <LayersPanel
            visibility={visibility}
            onToggle={toggleLayer}
            tilted={tilted}
            onToggleTilt={toggleTilt}
            onClose={toggleLayers}
          />
        </View>
      ) : null}

      {guiding ? null : <BottomBar tab={tab} onTab={showTab} />}

      {guiding && route && selected?.coordinates ? (
        <GuideScreen
          route={route}
          mode={routeMode!}
          destination={selected.title}
          to={selected.coordinates}
          event={selected.event}
          stations={stations}
          cameraRef={cameraRef}
          angle={angle}
          view={guideView}
          onView={setGuideView}
          onWholeRoute={showWholeRoute}
          onRoute={setRoute}
          onFacing={setFacing}
          onEnd={() => setGuiding(false)}
          onDone={finishGuiding}
        />
      ) : null}

      {routeOpen ? (
          <DirectionsSheet
            destination={selected!.title}
            mode={routeMode!}
            route={route}
            askedAt={routeAskedAt}
            times={routeTimes}
            loading={routeLoading}
            error={routeError}
            steps={routeSteps}
            onSteps={setRouteSteps}
            down={routeDown}
            onDown={setRouteDown}
            maxHeight={screen.height * (routeSteps ? 0.78 : 0.62)}
            onRequest={requestDirections}
            onClear={clearRoute}
            onStart={startGuiding}
            onHeight={height => {
              cardHeight.current = height;
            }}
          />
      ) : null}

      {openEvent ? (
        <EventPage
          event={openEvent}
          dayName={eventDayName}
          from={userLocation}
          draft={draftOf(`event:${openEvent.key}`)}
          onClose={() => setOpenEvent(null)}
          onDirections={handleEventDirections}
          onWrite={setReviewing}
        />
      ) : null}

      {reviewsOf ? (
        <PlaceReviews
          subject={reviewsOf}
          draft={draftOf(reviewsOf.key)}
          onWrite={setReviewing}
          onClose={() => setReviewsOf(null)}
        />
      ) : null}

      {reviewing ? (
        <ReviewForm
          subject={reviewing}
          draft={draftOf(reviewing.key)}
          onSave={handleSaveDraft}
          onClose={() => setReviewing(null)}
        />
      ) : null}
    </View>
  );
}

/** How far ahead the row of days goes. */
const EVENT_DAYS = 6;
/** Map left showing between the search bar and the events list. */
const EVENTS_GAP = 130;
const NO_INSETS = {top: 0, bottom: 0};
/** The locate button's width, and the basemap logo's height. */
const LOCATE_SIZE = 48;
const LOGO_HEIGHT = 23;

/** The same place, however it was opened, has the same review. */
const reviewOfPlace = (id: string, title: string): ReviewSubject => ({
  key: `place:${id}`,
  title,
  subtitle: 'Landmark',
});

/** The live vehicles line under the search bar, and the gaps around it. */
const HINT_ROOM = 56;
/** A route's start and end are taller than the search bar, and its pin stands above its end. */
const ROUTE_ROOM = 64;
/** This close to a place, in metres, there is no way to give. */
const HERE = 30;
/** The guidance banner is taller still. */
const GUIDE_ROOM = 90;
/** A card with only a title and the directions buttons, and its margin. */
const SHORT_CARD = 130;

/** The vehicles and place a times answer is about. */
type TimesAnswer = {tracked: Tracked | null; stop: [number, number] | null};

const NO_ANSWERS: Record<TimesMode, TimesAnswer | null> = {bus: null, train: null};

/** How the map leans when nothing else decides: as last picked. */
const restingPitch = () => (settingsStorage.getBoolean(TILT_STORAGE_KEY) ? TILT.pitch : 0);

/** Which way is up when nothing else decides: north, or the 3D view's turn. */
const restingBearing = (pitch: number) => (isTilted(pitch) ? TILT.bearing : 0);

/** A camera that puts a stop below the times panel, not underneath it. */
function belowPanel([lng, lat]: readonly [number, number], zoom: number, bearing: number) {
  const up = 150 * degreesPerPoint(zoom);
  const turn = (bearing * Math.PI) / 180;
  const center: [number, number] = [
    lng + up * Math.sin(turn),
    lat + up * Math.cos(turn) * Math.cos((lat * Math.PI) / 180),
  ];
  return {center, zoom};
}

/** One line on what the moving markers are, or why there are none. */
function liveHints(
  routes: readonly string[],
  {data, isError}: {data?: {vehicles: readonly unknown[]}; isError: boolean},
  one: string,
  many: string,
): string[] {
  if (routes.length === 0) {
    return [];
  }
  if (isError) {
    return [`Live ${many} are unavailable right now`];
  }
  if (!data) {
    return [];
  }
  const count = data.vehicles.length;
  const names = routes.join(', ');
  return [count === 0 ? `No ${names} ${many} running right now` : `${count} live ${count === 1 ? one : many} · ${names}`];
}

/**
 * A point to ease to for the tapped feature. For a line we take the middle
 * vertex rather than a bounding-box centre — an expressway that bends (the
 * Kennedy, the Skyway) has a centroid that can fall well off the road.
 * Polygons return null: a boundary's centre is rarely where the user tapped,
 * so the camera stays put.
 */
function centerOf(geometry: GeoJSON.Geometry): [number, number] | null {
  if (geometry.type === 'Point') {
    const [lng, lat] = geometry.coordinates;
    return [lng, lat];
  }

  if (geometry.type === 'LineString' && geometry.coordinates.length > 0) {
    const [lng, lat] =
      geometry.coordinates[Math.floor(geometry.coordinates.length / 2)];
    return [lng, lat];
  }

  return null;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {flex: 1},
    map: {flex: 1},
    topWrapper: {
      position: 'absolute',
      left: EDGE,
      right: EDGE,
      gap: STACK_GAP,
    },
    hint: {
      alignSelf: 'flex-start',
      backgroundColor: theme.ink,
      borderRadius: 12,
      paddingVertical: 6,
      paddingHorizontal: 11,
    },
    hintText: {...ROUNDED, fontSize: 12, color: '#ffffff', fontWeight: '500'},
    locateWrapper: {position: 'absolute', right: EDGE, alignItems: 'flex-end', gap: 10},
    searchRow: {flexDirection: 'row', alignItems: 'flex-start', gap: STACK_GAP},
    search: {flex: 1},
    listWrapper: {position: 'absolute', left: 0, right: 0},
    layersWrapper: {position: 'absolute', left: 0, right: 0, justifyContent: 'flex-end'},
    attributionWrapper: {position: 'absolute', left: EDGE, right: EDGE + LOCATE_SIZE},
    seeReviews: {marginTop: 12},
    cardWrapper: {
      position: 'absolute',
      left: 16,
      right: 16,
      bottom: 0,
    },
  });
