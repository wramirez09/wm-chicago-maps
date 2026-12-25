import {GeoJSONSource, Layer} from '@maplibre/maplibre-react-native';
import React, {useMemo} from 'react';

import {LAYER_ACCENT} from '../../config/layers';
import {FONT_BOLD} from '../../config/map';
import {useTheme} from '../../config/theme';
import {type EventGroup, pinLabel} from '../../lib/events';
import {toPointCollection} from '../../lib/geo';

const SOURCE_ID = 'events';

type Props = {
  visible: boolean;
  events: EventGroup[];
  onOpen: (event: EventGroup) => void;
};

/** One day's events, each marked with when it starts. */
export function EventOverlay({visible, events, onOpen}: Props) {
  const theme = useTheme();
  const collection = useMemo(
    () =>
      toPointCollection(
        events.map(event => ({key: event.key, title: event.title, time: pinLabel(event), at: event.coordinates})),
        pin => pin.at,
      ),
    [events],
  );

  if (!visible) {
    return null;
  }

  return (
    <GeoJSONSource
      id={SOURCE_ID}
      data={collection}
      onPress={press => {
        const key = press.nativeEvent.features[0]?.properties?.key;
        const event = events.find(candidate => candidate.key === key);
        if (event) {
          onOpen(event);
        }
      }}>
      <Layer
        id="events-circle"
        type="circle"
        source={SOURCE_ID}
        paint={{
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 16, 10],
          'circle-color': LAYER_ACCENT.events,
          'circle-stroke-width': 2,
          'circle-stroke-color': theme.ink,
        }}
      />
      <Layer
        id="events-label"
        type="symbol"
        source={SOURCE_ID}
        minzoom={11}
        layout={{
          'text-field': ['step', ['zoom'], ['get', 'time'], 14, ['concat', ['get', 'time'], '\n', ['get', 'title']]],
          'text-font': FONT_BOLD,
          'text-size': 12,
          'text-offset': [0, 1],
          'text-anchor': 'top',
          'text-max-width': 11,
        }}
        paint={{
          'text-color': theme.label,
          'text-halo-color': theme.halo,
          'text-halo-width': 1.4,
        }}
      />
    </GeoJSONSource>
  );
}
