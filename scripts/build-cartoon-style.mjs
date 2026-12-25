/**
 * Regenerates src/config/cartoonStyle.json: OpenFreeMap's Liberty style with
 * cartoon colours, chunkier roads and ink outlines. Every Liberty layer keeps
 * its id and order (LABEL_ANCHOR_LAYER_ID and the 3D buildings depend on it).
 *
 *   node scripts/build-cartoon-style.mjs
 */
import {writeFileSync} from 'node:fs';

const LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';
const OUT = new URL('../src/config/cartoonStyle.json', import.meta.url);

const INK = '#2b2d5b';
const LAND = '#ffeecf';
const WATER = '#4cc9f0';
const GREEN = '#7ddb6f';

const width = (...stops) => [
  'interpolate',
  ['exponential', 1.4],
  ['zoom'],
  ...stops,
];

// Per road class: fill colour, fill width, and casing (outline) width.
const ROADS = {
  motorway: ['#ff8a3d', width(9, 2.5, 11, 4.5, 14, 11, 18, 34), width(9, 4, 11, 7, 14, 15, 18, 40)],
  major: ['#ffd84d', width(9, 1.2, 11, 2.8, 14, 9, 18, 30), width(9, 2, 11, 4.4, 14, 12.5, 18, 36)],
  secondary: ['#fff3b8', width(10, 0.8, 11, 1.6, 14, 7, 18, 26), width(10, 1.2, 11, 2.6, 14, 10, 18, 31)],
  motorwayLink: ['#ff8a3d', width(12, 1, 14, 4, 18, 16), width(12, 2, 14, 6.5, 18, 20)],
  link: ['#ffd84d', width(12, 1, 14, 4, 18, 16), width(12, 2, 14, 6.5, 18, 20)],
  service: ['#ffffff', width(14, 1, 18, 8), width(14, 2, 18, 11)],
  minor: ['#ffffff', width(12, 0.6, 14, 3.5, 18, 20), width(12, 1, 14, 5.5, 18, 24)],
};

function roadClass(id) {
  if (/motorway_link/.test(id)) return 'motorwayLink';
  if (/link/.test(id)) return 'link';
  if (/motorway/.test(id)) return 'motorway';
  if (/trunk_primary/.test(id)) return 'major';
  if (/secondary/.test(id)) return 'secondary';
  if (/service/.test(id)) return 'service';
  return 'minor';
}

function fillColor(id) {
  if (id === 'water') return WATER;
  if (/park|wood|grass|cemetery|pitch|track/.test(id)) return GREEN;
  if (/sand/.test(id)) return '#ffd98a';
  if (/hospital/.test(id)) return '#ffc9d6';
  if (/school/.test(id)) return '#e3ccff';
  if (/aeroway/.test(id)) return '#e6e3f5';
  return '#ffe6bd';
}

function restyle(layer) {
  const {id, type} = layer;
  if (type === 'background') {
    return {...layer, paint: {'background-color': LAND}};
  }
  if (id === 'building-3d') {
    return {
      ...layer,
      paint: {
        ...layer.paint,
        // Taller buildings step through the palette, so towers stand out.
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 0],
          0, '#ffc2a8',
          60, '#ff9f9f',
          150, '#c9a0ff',
          300, '#8f8cff',
        ],
        'fill-extrusion-vertical-gradient': true,
      },
    };
  }
  if (id === 'building') {
    return {...layer, paint: {'fill-color': '#ffc2a8', 'fill-outline-color': INK}};
  }
  if (type === 'fill' && !layer.paint?.['fill-pattern']) {
    return {...layer, paint: {'fill-color': fillColor(id)}};
  }
  if (/^waterway/.test(id) && type === 'line') {
    return {...layer, paint: {...layer.paint, 'line-color': WATER}};
  }
  if (id === 'park_outline') {
    return {...layer, paint: {...layer.paint, 'line-color': '#3fae49'}};
  }
  if (/^(road|bridge|tunnel)_/.test(id) && type === 'line') {
    if (/rail/.test(id)) {
      return {...layer, paint: {...layer.paint, 'line-color': '#8b8cad'}};
    }
    if (/path/.test(id)) {
      return layer;
    }
    const casing = /casing/.test(id);
    const [color, fillWidth, casingWidth] = ROADS[roadClass(id)];
    const paint = {
      'line-color': casing ? INK : color,
      'line-width': casing ? casingWidth : fillWidth,
    };
    if (layer.paint['line-opacity']) {
      paint['line-opacity'] = layer.paint['line-opacity'];
    }
    // Butt caps on outlines: round ones leave ink blobs across the road
    // wherever a street is split into segments.
    const layout = {
      ...layer.layout,
      'line-cap': casing ? 'butt' : 'round',
      'line-join': 'round',
    };
    return {...layer, layout, paint};
  }
  if (type === 'symbol' && layer.layout?.['text-field'] && !/shield/.test(id)) {
    let color = INK;
    if (/city|town|capital/.test(id)) color = '#d61f5c';
    if (/^water/.test(id)) color = '#1261a0';
    return {
      ...layer,
      layout: {...layer.layout, 'text-font': ['Noto Sans Bold']},
      paint: {
        ...layer.paint,
        'text-color': color,
        'text-halo-color': '#ffffff',
        'text-halo-width': 2,
        'text-halo-blur': 0,
      },
    };
  }
  return layer;
}

const response = await fetch(LIBERTY);
if (!response.ok) {
  throw new Error(`Liberty style: HTTP ${response.status}`);
}
const style = await response.json();

const layers = style.layers.map(restyle);
const water = layers.findIndex(layer => layer.id === 'water');
layers.splice(
  water + 1,
  0,
  // Sits over the flat blue, so a missing image only costs the waves.
  {...layers[water], id: 'water_waves', paint: {'fill-pattern': 'cartoon-waves'}},
  {
    ...layers[water],
    id: 'water_outline',
    type: 'line',
    paint: {'line-color': INK, 'line-width': width(9, 0.4, 11, 0.8, 14, 2.5)},
  },
);

writeFileSync(
  OUT,
  JSON.stringify({...style, name: 'Chicago Cartoon', layers}, null, 2) + '\n',
);
