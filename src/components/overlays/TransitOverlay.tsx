import {GeoJSONSource, Layer, type LineLayerSpecification} from '@maplibre/maplibre-react-native';
import React from 'react';

import {FONT_REGULAR, LABEL_ANCHOR_LAYER_ID} from '../../config/map';
import type {TransitLineCollection, TransitStationCollection} from '../../api/types';
import {EMPTY_COLLECTION} from '../../lib/geo';
import type {OverlayPressHandler} from './types';
import {useTheme} from '../../config/theme';

const LINE_SOURCE_ID = 'transit-lines';
const STATION_SOURCE_ID = 'transit-stations';

const LINE_LAYOUT = {'line-cap': 'round', 'line-join': 'round'} as const;

type LineWidth = NonNullable<LineLayerSpecification['paint']>['line-width'];

/** A width at zoom 10 growing to one at zoom 16. */
const lineWidth = (far: number, near: number): LineWidth => [
  'interpolate',
  ['exponential', 1.5],
  ['zoom'],
  10,
  far,
  16,
  near,
];

type Props = {
  visible: boolean;
  /** From useLayer('transit-lines'); undefined while loading. */
  lines: TransitLineCollection | undefined;
  /** From useLayer('transit-stations'); undefined while loading. */
  stations: TransitStationCollection | undefined;
  onPress: OverlayPressHandler;
};

/** Mounts with empty collections while loading; see ExpresswayOverlay. */
export function TransitOverlay({visible, lines, stations, onPress}: Props) {
  const theme = useTheme();
  if (!visible) {
    return null;
  }

  return (
    <>
      <GeoJSONSource
        id={LINE_SOURCE_ID}
        data={lines ?? EMPTY_COLLECTION}
        onPress={onPress}>
        {/* From the outside in: a glow at night, ink, a light edge, the line. */}
        <Layer
          id="transit-lines-glow"
          type="line"
          source={LINE_SOURCE_ID}
          beforeId={LABEL_ANCHOR_LAYER_ID}
          layout={LINE_LAYOUT}
          paint={{
            'line-color': theme.railColor,
            'line-opacity': theme.glow,
            'line-blur': 5,
            'line-width': lineWidth(12, 22),
          }}
        />
        <Layer
          id="transit-lines-ink"
          type="line"
          source={LINE_SOURCE_ID}
          beforeId={LABEL_ANCHOR_LAYER_ID}
          layout={LINE_LAYOUT}
          paint={{'line-color': theme.ink, 'line-width': lineWidth(5, 12)}}
        />
        <Layer
          id="transit-lines-casing"
          type="line"
          source={LINE_SOURCE_ID}
          beforeId={LABEL_ANCHOR_LAYER_ID}
          layout={LINE_LAYOUT}
          paint={{'line-color': theme.casing, 'line-width': lineWidth(3.6, 9.5)}}
        />
        <Layer
          id="transit-lines-line"
          type="line"
          source={LINE_SOURCE_ID}
          beforeId={LABEL_ANCHOR_LAYER_ID}
          layout={LINE_LAYOUT}
          paint={{'line-color': theme.railColor, 'line-width': lineWidth(2.2, 7)}}
        />
      </GeoJSONSource>

      <GeoJSONSource
        id={STATION_SOURCE_ID}
        data={stations ?? EMPTY_COLLECTION}
        onPress={onPress}>
        <Layer
          id="transit-stations-circle"
          type="circle"
          source={STATION_SOURCE_ID}
          beforeId={LABEL_ANCHOR_LAYER_ID}
          minzoom={11}
          paint={{
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3, 16, 7],
            'circle-color': '#ffffff',
            'circle-stroke-width': 2,
            'circle-stroke-color': theme.ink,
          }}
        />
        <Layer
          id="transit-stations-label"
          type="symbol"
          source={STATION_SOURCE_ID}
          beforeId={LABEL_ANCHOR_LAYER_ID}
          minzoom={14}
          layout={{
            'text-field': ['get', 'name'],
            'text-font': FONT_REGULAR,
            'text-size': 10,
            'text-offset': [0, 1.1],
            'text-anchor': 'top',
          }}
          paint={{
            'text-color': theme.label,
            'text-halo-color': theme.halo,
            'text-halo-width': 1.4,
          }}
        />
      </GeoJSONSource>
    </>
  );
}
