import {GeoJSONSource, Layer} from '@maplibre/maplibre-react-native';
import React, {useMemo} from 'react';

import {FONT_BOLD} from '../../config/map';
import {useDivvy} from '../../api/hooks';
import type {DivvyStation} from '../../api/types';
import {EMPTY_COLLECTION, toPointCollection} from '../../lib/geo';
import {useTheme} from '../../theme/ThemeContext';
import type {OverlayPressHandler} from './types';

const SOURCE_ID = 'divvy-stations';

type Props = {
  visible: boolean;
  onPress: OverlayPressHandler;
};

/**
 * Live Divvy dock availability, from GET /v1/transit/divvy.
 *
 * The query only runs while the layer is visible, so the map costs nothing
 * until the user asks for it. Refetch is on the 60s GBFS cadence, set in the
 * hook rather than here.
 */
export function DivvyOverlay({visible, onPress}: Props) {
  const {colors, accent} = useTheme();
  const {data} = useDivvy({enabled: visible});

  const collection = useMemo(
    () =>
      data
        ? toPointCollection<DivvyStation>(data.stations, s => [s.lng, s.lat])
        : EMPTY_COLLECTION,
    [data],
  );

  if (!visible) {
    return null;
  }

  return (
    <GeoJSONSource id={SOURCE_ID} data={collection} onPress={onPress}>
      {/* Colour encodes availability, which is the whole point of the layer:
          red means you cannot get a bike here right now. */}
      <Layer
        id="divvy-circle"
        type="circle"
        source={SOURCE_ID}
        minzoom={12}
        paint={{
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 4, 17, 13],
          'circle-color': [
            'case',
            ['==', ['get', 'renting'], false], '#9ca3af',
            ['==', ['get', 'bikes'], 0], '#dc2626',
            ['<', ['get', 'bikes'], 3], '#f59e0b',
            accent.divvy,
          ],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': colors.pinRing,
        }}
      />
      {/* The count itself, once the pins are big enough to hold a number. */}
      <Layer
        id="divvy-count"
        type="symbol"
        source={SOURCE_ID}
        minzoom={15}
        layout={{
          'text-field': ['to-string', ['get', 'bikes']],
          'text-font': FONT_BOLD,
          'text-size': 10,
          'text-allow-overlap': true,
        }}
        paint={{'text-color': '#ffffff'}}
      />
    </GeoJSONSource>
  );
}
