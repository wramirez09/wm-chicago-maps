import {GeoJSONSource, Layer, type SymbolLayerSpecification} from '@maplibre/maplibre-react-native';
import React from 'react';

import {FONT_BOLD} from '../../config/map';
import type {PlaceCollection} from '@wm/shared';

import {EMPTY_COLLECTION} from '../../lib/geo';
import type {OverlayPressHandler} from './types';
import {useTheme} from '../../config/theme';

const SOURCE_ID = 'landmarks';

/** A picture of the place where there is one, and a star for the rest. */
const STICKER: NonNullable<SymbolLayerSpecification['layout']>['icon-image'] = [
  'match',
  ['get', 'name'],
  'Cloud Gate', 'sticker-bean',
  'Willis Tower', 'sticker-tower',
  'Navy Pier', 'sticker-wheel',
  'Wrigley Field', 'sticker-ball',
  'Shedd Aquarium', 'sticker-fish',
  'Garfield Park Conservatory', 'sticker-leaf',
  ['Art Institute of Chicago', 'Museum of Contemporary Art'], 'sticker-art',
  ['Field Museum', 'Museum of Science and Industry'], 'sticker-museum',
  'sticker-star',
];

type Props = {
  visible: boolean;
  /** From usePlaces(viewport, 'landmark'); undefined while loading. */
  data: PlaceCollection | undefined;
  onPress: OverlayPressHandler;
};

/**
 * The app's places layer, currently landmarks. Mounts with an empty collection
 * while loading, like the other API-backed overlays.
 */
export function LandmarkOverlay({visible, data, onPress}: Props) {
  const theme = useTheme();
  if (!visible) {
    return null;
  }

  // No `beforeId` here: landmarks are the app's own points of interest and
  // should sit on top of everything, basemap labels included.
  return (
    <GeoJSONSource id={SOURCE_ID} data={data ?? EMPTY_COLLECTION} onPress={onPress}>
      <Layer
        id="landmarks-sticker"
        type="symbol"
        source={SOURCE_ID}
        layout={{
          'icon-image': STICKER,
          'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.5, 13, 0.85, 16, 1.2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
      />
      <Layer
        id="landmarks-label"
        type="symbol"
        source={SOURCE_ID}
        minzoom={11}
        layout={{
          'text-field': ['get', 'name'],
          'text-font': FONT_BOLD,
          'text-size': 12,
          'text-offset': [0, 1.6],
          'text-anchor': 'top',
          'text-allow-overlap': false,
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
