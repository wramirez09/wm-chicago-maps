/**
 * Regenerates the two basemaps in src/config from OpenFreeMap's Liberty style:
 * cartoonStyle.json for day and neonStyle.json for night. Both have chunkier
 * roads and outlines, and differ only in colour. Every Liberty layer keeps its
 * id and order (LABEL_ANCHOR_LAYER_ID and the 3D buildings depend on it).
 *
 *   node scripts/build-map-styles.mjs
 */
import {writeFileSync} from 'node:fs';

const LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';

const CARTOON = {
  name: 'Chicago Cartoon',
  out: 'cartoonStyle.json',
  ink: '#2b2d5b',
  land: '#ffeecf',
  otherLand: '#ffe6bd',
  water: '#4cc9f0',
  shore: '#2b2d5b',
  green: '#7ddb6f',
  parkOutline: '#3fae49',
  sand: '#ffd98a',
  hospital: '#ffc9d6',
  school: '#e3ccff',
  airport: '#e6e3f5',
  rail: '#8b8cad',
  building: '#ffc2a8',
  // Taller buildings step through the palette, so towers stand out.
  towers: [0, '#ffc2a8', 60, '#ff9f9f', 150, '#c9a0ff', 300, '#8f8cff'],
  roads: {
    motorway: '#ff8a3d',
    major: '#ffd84d',
    secondary: '#fff3b8',
    service: '#ffffff',
    minor: '#ffffff',
  },
  label: '#2b2d5b',
  cityLabel: '#d61f5c',
  waterLabel: '#1261a0',
  halo: '#ffffff',
};

const NEON = {
  name: 'Chicago Neon Night',
  out: 'neonStyle.json',
  ink: '#0e0b22',
  land: '#0e0b22',
  otherLand: '#130f2b',
  water: '#06203f',
  shore: '#00d5ff',
  green: '#0b2f33',
  parkOutline: '#12b886',
  sand: '#2b2440',
  hospital: '#35173a',
  school: '#241a4d',
  airport: '#1b1738',
  rail: '#5d5590',
  building: '#1f1a44',
  towers: [0, '#231c52', 60, '#5a2ca0', 150, '#c030c8', 300, '#22e3ff'],
  roads: {
    motorway: '#c4289e',
    major: '#5a45b8',
    secondary: '#40347f',
    service: '#262049',
    minor: '#2e2759',
  },
  label: '#ddd6ff',
  cityLabel: '#ff7ae1',
  waterLabel: '#6fdcff',
  halo: '#0e0b22',
  // Patterns and paths Liberty draws for a light map.
  patternOpacity: 0.12,
  path: '#4a4085',
  boundary: '#6a5fa8',
};

const width = (...stops) => [
  'interpolate',
  ['exponential', 1.4],
  ['zoom'],
  ...stops,
];

// Per road class: palette colour, fill width, and casing (outline) width.
const ROADS = {
  motorway: ['motorway', width(9, 2.5, 11, 4.5, 14, 11, 18, 34), width(9, 4, 11, 7, 14, 15, 18, 40)],
  major: ['major', width(9, 1.2, 11, 2.8, 14, 9, 18, 30), width(9, 2, 11, 4.4, 14, 12.5, 18, 36)],
  secondary: ['secondary', width(10, 0.8, 11, 1.6, 14, 7, 18, 26), width(10, 1.2, 11, 2.6, 14, 10, 18, 31)],
  motorwayLink: ['motorway', width(12, 1, 14, 4, 18, 16), width(12, 2, 14, 6.5, 18, 20)],
  link: ['major', width(12, 1, 14, 4, 18, 16), width(12, 2, 14, 6.5, 18, 20)],
  service: ['service', width(14, 1, 18, 8), width(14, 2, 18, 11)],
  minor: ['minor', width(12, 0.6, 14, 3.5, 18, 20), width(12, 1, 14, 5.5, 18, 24)],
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

function fillColor(id, theme) {
  if (id === 'water') return theme.water;
  if (/park|wood|grass|cemetery|pitch|track/.test(id)) return theme.green;
  if (/sand/.test(id)) return theme.sand;
  if (/hospital/.test(id)) return theme.hospital;
  if (/school/.test(id)) return theme.school;
  if (/aeroway/.test(id)) return theme.airport;
  return theme.otherLand;
}

function restyle(layer, theme) {
  const {id, type} = layer;
  if (type === 'background') {
    return {...layer, paint: {'background-color': theme.land}};
  }
  if (id === 'building-3d') {
    return {
      ...layer,
      paint: {
        ...layer.paint,
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 0],
          ...theme.towers,
        ],
        'fill-extrusion-vertical-gradient': true,
      },
    };
  }
  if (id === 'building') {
    return {...layer, paint: {'fill-color': theme.building, 'fill-outline-color': theme.ink}};
  }
  if (type === 'fill' && layer.paint?.['fill-pattern'] && theme.patternOpacity) {
    return {...layer, paint: {...layer.paint, 'fill-opacity': theme.patternOpacity}};
  }
  if (type === 'fill' && !layer.paint?.['fill-pattern']) {
    return {...layer, paint: {'fill-color': fillColor(id, theme)}};
  }
  if (/^waterway/.test(id) && type === 'line') {
    return {...layer, paint: {...layer.paint, 'line-color': theme.water}};
  }
  if (id === 'park_outline') {
    return {...layer, paint: {...layer.paint, 'line-color': theme.parkOutline}};
  }
  if (/^(aeroway|boundary)_/.test(id) && type === 'line' && theme.path) {
    const color = /^aeroway/.test(id) ? theme.path : theme.boundary;
    return {...layer, paint: {...layer.paint, 'line-color': color}};
  }
  if (/^(road|bridge|tunnel)_/.test(id) && type === 'line') {
    if (/rail/.test(id)) {
      return {...layer, paint: {...layer.paint, 'line-color': theme.rail}};
    }
    if (/path/.test(id)) {
      if (!theme.path) return layer;
      const color = /casing/.test(id) ? theme.ink : theme.path;
      return {...layer, paint: {...layer.paint, 'line-color': color}};
    }
    const casing = /casing/.test(id);
    const [road, fillWidth, casingWidth] = ROADS[roadClass(id)];
    const paint = {
      'line-color': casing ? theme.ink : theme.roads[road],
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
    let color = theme.label;
    if (/city|town|capital/.test(id)) color = theme.cityLabel;
    if (/^water/.test(id)) color = theme.waterLabel;
    return {
      ...layer,
      layout: {...layer.layout, 'text-font': ['Noto Sans Bold']},
      paint: {
        ...layer.paint,
        'text-color': color,
        'text-halo-color': theme.halo,
        'text-halo-width': 2,
        'text-halo-blur': 0,
      },
    };
  }
  return layer;
}

function build(style, theme) {
  const layers = style.layers.map(layer => restyle(layer, theme));
  const water = layers.findIndex(layer => layer.id === 'water');
  const waves = {'fill-pattern': 'cartoon-waves'};
  if (theme.patternOpacity) {
    waves['fill-opacity'] = theme.patternOpacity;
  }
  layers.splice(
    water + 1,
    0,
    // Sits over the flat blue, so a missing image only costs the waves.
    {...layers[water], id: 'water_waves', paint: waves},
    {
      ...layers[water],
      id: 'water_outline',
      type: 'line',
      paint: {'line-color': theme.shore, 'line-width': width(9, 0.4, 11, 0.8, 14, 2.5)},
    },
  );
  return {...style, name: theme.name, layers};
}

const response = await fetch(LIBERTY);
if (!response.ok) {
  throw new Error(`Liberty style: HTTP ${response.status}`);
}
const liberty = await response.json();

for (const theme of [CARTOON, NEON]) {
  writeFileSync(
    new URL(`../src/config/${theme.out}`, import.meta.url),
    JSON.stringify(build(liberty, theme), null, 2) + '\n',
  );
}
