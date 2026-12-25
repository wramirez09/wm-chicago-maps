import {GeoJSONSource, Layer} from '@maplibre/maplibre-react-native';
import {CTA_LINE_COLORS} from '@wm/shared';
import React, {useEffect, useMemo, useRef, useState} from 'react';

import type {VehicleData, VehicleMode} from '../../api/vehicles';
import {LAYER_ACCENT} from '../../config/layers';
import {FONT_BOLD, FONT_REGULAR} from '../../config/map';
import {toPointCollection} from '../../lib/geo';
import {glide} from '../../lib/tracking';

/** Most of the time between two reports, so vehicles keep moving. */
const GLIDE_MS = 15_000;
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
  const shown = useGlide(vehicles);
  const collection = useMemo(
    () =>
      toPointCollection(
        shown.map(({route, destination, coordinates}) => ({
          color: mode === 'bus' ? LAYER_ACCENT.bus : lineColor(route),
          // A train's colour already says which line it is on.
          number: mode === 'bus' ? route : '',
          destination: destination ? `to ${destination}` : '',
          coordinates,
        })),
        vehicle => vehicle.coordinates,
      ),
    [mode, shown],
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
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 6, 14, 12],
          'circle-color': ['get', 'color'],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        }}
      />
      <Layer
        id={`${source}-number`}
        type="symbol"
        source={source}
        minzoom={12}
        layout={{
          'text-field': ['get', 'number'],
          'text-font': FONT_BOLD,
          'text-size': 11,
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        }}
        paint={{'text-color': '#ffffff'}}
      />
      <Layer
        id={`${source}-destination`}
        type="symbol"
        source={source}
        minzoom={13}
        layout={{
          'text-field': ['get', 'destination'],
          'text-font': FONT_REGULAR,
          'text-size': 11,
          'text-offset': [0, 1.4],
          'text-anchor': 'top',
        }}
        paint={{
          'text-color': '#111827',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.6,
        }}
      />
    </GeoJSONSource>
  );
}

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
