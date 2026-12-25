import {GeoJSONSource, Layer} from '@maplibre/maplibre-react-native';
import {CTA_LINE_COLORS} from '@wm/shared';
import React, {useEffect, useMemo, useRef, useState} from 'react';

import type {VehicleData, VehicleMode} from '../../api/vehicles';
import {FONT_BOLD} from '../../config/map';
import {toPointCollection} from '../../lib/geo';
import {glide} from '../../lib/tracking';
import {lineColor} from '../../theme/palettes';
import {useTheme} from '../../theme/ThemeContext';

/** Most of the time between two reports, so vehicles keep moving. */
const GLIDE_MS = 25_000;
/** At street zoom a bus covers about a point per frame, so this looks smooth. */
const FRAME_MS = 200;

type Props = {
  mode: VehicleMode;
  /** From useVehicles; must keep its identity while the data is unchanged. */
  vehicles: VehicleData[];
};

/**
 * Buses or trains at their live positions, gliding from one report to the
 * next. No `beforeId`: they are what was asked for, so they draw on top.
 */
export function VehicleOverlay({mode, vehicles}: Props) {
  const {name, colors, accent} = useTheme();
  const shown = useGlide(vehicles);
  const collection = useMemo(
    () =>
      toPointCollection(
        shown.map(({route, destination, coordinates}) => {
          const official = (CTA_LINE_COLORS as Record<string, string>)[route];
          const trainColor = official ? lineColor(name, official) : accent.transit;
          const toward = destination ? `to ${destination}` : '';
          return {
            color: mode === 'bus' ? accent.bus : trainColor,
            // A train's colour already says which line it is on.
            short: mode === 'bus' ? route : '',
            full: mode === 'bus' ? [route, toward].filter(Boolean).join(' ') : toward,
            coordinates,
          };
        }),
        vehicle => vehicle.coordinates,
      ),
    [accent, mode, name, shown],
  );

  if (shown.length === 0) {
    return null;
  }

  const source = `vehicles-${mode}`;
  return (
    <GeoJSONSource id={source} data={collection}>
      <Layer
        id={`${source}-circle`}
        type="circle"
        source={source}
        paint={{
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 9, 14, 15],
          // The icon is white, which bright neon would swallow: by night the
          // colour is the ring instead.
          'circle-color': name === 'neon' ? colors.surface : ['get', 'color'],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': name === 'neon' ? ['get', 'color'] : colors.pinRing,
        }}
      />
      <Layer
        id={`${source}-icon`}
        type="symbol"
        source={source}
        layout={{
          'icon-image': mode === 'bus' ? 'vehicle-bus' : 'vehicle-train',
          'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 1],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
      />
      {/* The bus number, then where it is headed once there is room. */}
      <Layer
        id={`${source}-label`}
        type="symbol"
        source={source}
        minzoom={11}
        layout={{
          'text-field': ['step', ['zoom'], ['get', 'short'], 13, ['get', 'full']],
          'text-font': FONT_BOLD,
          'text-size': 12,
          'text-offset': [0, 1.5],
          'text-anchor': 'top',
        }}
        paint={{
          'text-color': colors.label,
          'text-halo-color': colors.halo,
          'text-halo-width': 1.8,
        }}
      />
    </GeoJSONSource>
  );
}

function useGlide(target: VehicleData[]): VehicleData[] {
  const [shown, setShown] = useState(target);
  const latest = useRef(target);

  useEffect(() => {
    const from = new Map(latest.current.map(v => [v.id, v.coordinates]));
    const started = Date.now();
    const moveTo = (progress: number) => {
      latest.current = glide(from, target, progress);
      setShown(latest.current);
    };
    const moves = target.some(({id, coordinates}) => {
      const start = from.get(id);
      return start && (start[0] !== coordinates[0] || start[1] !== coordinates[1]);
    });
    if (!moves) {
      moveTo(1);
      return;
    }
    moveTo(0);
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - started) / GLIDE_MS);
      moveTo(progress);
      if (progress === 1) {
        clearInterval(timer);
      }
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [target]);

  return shown;
}
