import {GeoJSONSource, Layer} from '@maplibre/maplibre-react-native';
import React, {useMemo} from 'react';

import {LABEL_ANCHOR_LAYER_ID} from '../../config/map';
import type {RouteData} from '../../api/route';
import {useTheme} from '../../config/theme';

const SOURCE_ID = 'route';

/** Not a colour any road, rail line or layer uses, so the route stands out. */
const ROUTE_COLOR = '#ff3dbb';

type Props = {
  route: RouteData | null;
};

/** The route from the user to the selected feature, from GET /v1/route. */
export function RouteOverlay({route}: Props) {
  const theme = useTheme();
  // The API returns the route already decoded as a LineString.
  const collection = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(
    () => ({
      type: 'FeatureCollection',
      features: route ? [{type: 'Feature', properties: {}, geometry: route.geometry}] : [],
    }),
    [route],
  );

  if (!route) {
    return null;
  }

  return (
    <GeoJSONSource id={SOURCE_ID} data={collection}>
      <Layer
        id="route-casing"
        type="line"
        source={SOURCE_ID}
        beforeId={LABEL_ANCHOR_LAYER_ID}
        layout={{'line-cap': 'round', 'line-join': 'round'}}
        paint={{'line-color': theme.ink, 'line-width': 10}}
      />
      <Layer
        id="route-line"
        type="line"
        source={SOURCE_ID}
        beforeId={LABEL_ANCHOR_LAYER_ID}
        layout={{'line-cap': 'round', 'line-join': 'round'}}
        paint={{'line-color': ROUTE_COLOR, 'line-width': 6}}
      />
    </GeoJSONSource>
  );
}
