import {GeoJSONSource, Layer} from '@maplibre/maplibre-react-native';
import React, {useMemo} from 'react';

import type {OverlayPressHandler} from './types';

const SOURCE_ID = 'search-pin';

type Props = {
  /** Where the last search or times answer landed, or null for no pin. */
  at: [number, number] | null;
  onPress: OverlayPressHandler;
};

/**
 * A pin standing on the place a search, or a question about times, found. A map layer, not a Marker: on
 * iOS a tapped Marker swallows the next tap on the map.
 */
export function SearchPinOverlay({at, onPress}: Props) {
  const data = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(
    () => ({
      type: 'FeatureCollection',
      features: at
        ? [{type: 'Feature', properties: {}, geometry: {type: 'Point', coordinates: at}}]
        : [],
    }),
    [at],
  );
  if (!at) {
    return null;
  }
  // No `beforeId`: it stands on top of everything, so it also gets the tap.
  return (
    <GeoJSONSource id={SOURCE_ID} data={data} onPress={onPress}>
      <Layer
        id="search-pin-icon"
        type="symbol"
        source={SOURCE_ID}
        layout={{
          'icon-image': 'search-pin',
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
      />
    </GeoJSONSource>
  );
}
