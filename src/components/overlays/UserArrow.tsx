import {Layer} from '@maplibre/maplibre-react-native';
import React from 'react';

/** The source `UserLocation` puts its children in. */
const SOURCE_ID = 'mlrn-user-location';

/** Where you are while being guided: an arrow lying on the map, the way you are going. */
export function UserArrow({facing}: {facing: number}) {
  return (
    <Layer
      id="user-arrow"
      type="symbol"
      source={SOURCE_ID}
      layout={{
        'icon-image': 'user-arrow',
        'icon-rotate': facing,
        'icon-rotation-alignment': 'map',
        'icon-pitch-alignment': 'map',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      }}
    />
  );
}
