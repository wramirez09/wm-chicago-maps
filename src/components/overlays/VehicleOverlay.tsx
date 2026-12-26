import {GeoJSONSource, Layer} from '@maplibre/maplibre-react-native';
import {CTA_LINE_COLORS} from '@wm/shared';
import React, {useEffect, useMemo, useRef, useState} from 'react';

import type {VehicleData, VehicleMode} from '../../api/vehicles';
import {LAYER_ACCENT} from '../../config/layers';
import {FONT_BOLD} from '../../config/map';
import {toPointCollection} from '../../lib/geo';
import {glide} from '../../lib/tracking';
import {useTheme} from '../../config/theme';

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
 * next. No `beforeId`: they are what was asked for, so they draw on top. There
 * even when empty, so that vehicles arriving late stay under the search pin.
 */
export function VehicleOverlay({mode, vehicles}: Props) {
  const theme = useTheme();
  const shown = useGlide(vehicles);
  const collection = useMemo(
    () =>
      toPointCollection(
        shown.map(({route, destination, coordinates, minutes, heading, color}) => {
          const toward = destination ? `to ${destination}` : '';
          // How far off it is, for a stop that was asked about. Otherwise which
          // bus it is; a train's colour already says which line it is on.
          const short = minutes === undefined ? (mode === 'bus' ? route : '') : due(minutes);
          return {
            color: color ?? (mode === 'bus' ? LAYER_ACCENT.bus : lineColor(route)),
            short,
            full: [short, toward].filter(Boolean).join(' '),
            coordinates,
            ...(heading === undefined ? {} : {heading}),
          };
        }),
        vehicle => vehicle.coordinates,
      ),
    [mode, shown],
  );

  const source = `vehicles-${mode}`;
  return (
    <GeoJSONSource id={source} data={collection}>
      <Layer
        id={`${source}-heading`}
        type="symbol"
        source={source}
        filter={['has', 'heading']}
        layout={{
          'icon-image': 'vehicle-heading',
          'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 1],
          'icon-rotate': ['get', 'heading'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
      />
      <Layer
        id={`${source}-circle`}
        type="circle"
        source={source}
        paint={{
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 9, 14, 15],
          'circle-color': ['get', 'color'],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': theme.ink,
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
      {/* The bus number or its minutes away, then where it is headed once there is room. */}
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
          // Checked for overlaps, text fades in anew each time its vehicle moves,
          // which flashes. This is also why the icon never does.
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        }}
        paint={{
          'text-color': theme.label,
          'text-halo-color': theme.halo,
          'text-halo-width': 1.8,
        }}
      />
    </GeoJSONSource>
  );
}

const due = (minutes: number) => (minutes <= 0 ? 'Due' : `${minutes} min`);

const lineColor = (line: string) =>
  (CTA_LINE_COLORS as Record<string, string>)[line] ?? LAYER_ACCENT.transit;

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
