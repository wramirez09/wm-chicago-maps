/**
 * Regenerates src/config/animeDay.json and animeNight.json: OpenFreeMap's
 * Liberty style with anime colours, ink outlines, a foamy sparkling lake,
 * leafy parks and candy 3D buildings. Every Liberty layer keeps its id and
 * order (LABEL_ANCHOR_LAYER_ID and the 3D buildings depend on it).
 *
 *   node scripts/build-anime-styles.mjs            # from the live Liberty style
 *   node scripts/build-anime-styles.mjs style.json # from a saved copy
 *
 * The overlays' colours are in src/config/theme.tsx; keep the two in step.
 */
import {readFileSync, writeFileSync} from 'node:fs';

const LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';

const DAY = {
  name: 'Chicago Anime Day',
  file: 'animeDay.json',
  suffix: 'day',
  ink: '#26245c',
  land: '#e6f6df',
  residential: '#d8f0d3',
  water: '#2fbcf7',
  foam: '#ffffff',
  band: '#a6f1ff',
  green: '#58cf67',
  sand: '#ffe7a8',
  hospital: '#ffd3df',
  school: '#dcd6ff',
  airport: '#e3e6fa',
  runway: '#ffffff',
  rail: '#8b8cad',
  path: '#ffffff',
  text: '#26245c',
  halo: '#ffffff',
  place: '#d61f5c',
  waterText: '#0b5a94',
  texture: 1,
  road: {
    minor: ['#ffffff', '#a9c4b4'],
    secondary: ['#ffffff', '#7f97ad'],
    major: ['#fff27a', '#26245c'],
    motorway: ['#8fa0ff', '#26245c'],
  },
  buildings: ['#ffc9d9', '#bcd2ff', '#ffe28a', '#b5efdf'],
};

const NIGHT = {
  name: 'Chicago Anime Night',
  file: 'animeNight.json',
  suffix: 'night',
  ink: '#0b0830',
  land: '#1d1850',
  residential: '#231c5b',
  water: '#1a2a8e',
  foam: '#4ff0ff',
  band: '#1f63d6',
  green: '#157065',
  sand: '#4a3f7a',
  hospital: '#4a2560',
  school: '#352a78',
  airport: '#2b2568',
  runway: '#4d43a3',
  rail: '#7f78c9',
  path: '#6a5fc0',
  text: '#ffffff',
  halo: '#140f40',
  place: '#ff9fd6',
  waterText: '#a9dcff',
  texture: 0.15,
  road: {
    minor: ['#3a3182', '#15113f'],
    secondary: ['#4d43a3', '#15113f'],
    major: ['#6a5bd0', '#0b0830'],
    motorway: ['#7d6bff', '#0b0830'],
  },
  buildings: ['#4a3cb0', '#5b42c4', '#3b3aa6', '#6e45b8'],
};

const width = (...stops) => [
  'interpolate',
  ['exponential', 1.4],
  ['zoom'],
  ...stops,
];

// Per road class: palette key, fill width, and casing (outline) width.
const ROADS = {
  motorway: ['motorway', width(9, 2.5, 11, 4.5, 14, 11, 18, 34), width(9, 4, 11, 7, 14, 15, 18, 40)],
  major: ['major', width(9, 1.2, 11, 2.8, 14, 9, 18, 30), width(9, 2, 11, 4.4, 14, 12.5, 18, 36)],
  secondary: ['secondary', width(10, 0.8, 11, 1.6, 14, 7, 18, 26), width(10, 1.2, 11, 2.6, 14, 10, 18, 31)],
  motorwayLink: ['motorway', width(12, 1, 14, 4, 18, 16), width(12, 2, 14, 6.5, 18, 20)],
  link: ['major', width(12, 1, 14, 4, 18, 16), width(12, 2, 14, 6.5, 18, 20)],
  service: ['minor', width(14, 1, 18, 8), width(14, 2, 18, 11)],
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
  return theme.residential;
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
        // Neighbouring buildings get different colours, as in a cel-painted
        // skyline. There is no id to vary by, so the height picks one.
        'fill-extrusion-color': [
          'match',
          ['%', ['round', ['coalesce', ['get', 'render_height'], 0]], 4],
          0, theme.buildings[0],
          1, theme.buildings[1],
          2, theme.buildings[2],
          theme.buildings[3],
        ],
        'fill-extrusion-opacity': 1,
        'fill-extrusion-vertical-gradient': true,
      },
    };
  }
  if (id === 'building') {
    return {...layer, paint: {'fill-color': theme.buildings[0], 'fill-outline-color': theme.ink}};
  }
  if (type === 'fill' && layer.paint?.['fill-pattern']) {
    // Liberty's light textures would glare on the night map.
    return {...layer, paint: {...layer.paint, 'fill-opacity': theme.texture * (layer.paint['fill-opacity'] ?? 1)}};
  }
  if (/^aeroway/.test(id) && type === 'line') {
    return {...layer, paint: {...layer.paint, 'line-color': theme.runway}};
  }
  if (type === 'fill' && !layer.paint?.['fill-pattern']) {
    return {...layer, paint: {'fill-color': fillColor(id, theme)}};
  }
  if (/^waterway/.test(id) && type === 'line') {
    return {...layer, paint: {...layer.paint, 'line-color': theme.water}};
  }
  if (id === 'park_outline') {
    const {'line-dasharray': _dashes, ...paint} = layer.paint;
    return {...layer, paint: {...paint, 'line-color': theme.ink, 'line-width': width(9, 0.4, 14, 1.8)}};
  }
  if (/^(road|bridge|tunnel)_/.test(id) && type === 'line') {
    if (/rail/.test(id)) {
      return {...layer, paint: {...layer.paint, 'line-color': theme.rail}};
    }
    if (/path/.test(id)) {
      const color = /casing/.test(id) ? theme.road.minor[1] : theme.path;
      return {...layer, paint: {...layer.paint, 'line-color': color}};
    }
    const casing = /casing/.test(id);
    const [key, fillWidth, casingWidth] = ROADS[roadClass(id)];
    const [fill, outline] = theme.road[key];
    const paint = {
      'line-color': casing ? outline : fill,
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
    let color = theme.text;
    if (/city|town|capital/.test(id)) color = theme.place;
    if (/^water/.test(id)) color = theme.waterText;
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

/** Layers this script adds, so a style it made can be its input again. */
const ADDED = ['park_trees', 'wood_trees', 'water_waves', 'water_band', 'water_foam', 'water_outline'];

/** The open lake only: on the river, foam would cover the water. */
const LAKE = ['in', ['get', 'class'], ['literal', ['lake', 'ocean']]];

function insertAfter(layers, id, ...added) {
  const index = layers.findIndex(layer => layer.id === id);
  if (index < 0) {
    throw new Error(`Liberty no longer has a "${id}" layer`);
  }
  layers.splice(index + 1, 0, ...added);
}

function build(style, theme) {
  const source = style.layers.filter(layer => !ADDED.includes(layer.id));
  const layers = source.map(layer => restyle(layer, theme));
  const copy = (from, id, type, paint, extra = {}) => {
    const {layout: _layout, ...base} = layers.find(layer => layer.id === from);
    return {...base, ...extra, id, type, paint};
  };
  const lake = base => (base ? ['all', base, LAKE] : LAKE);
  const water = layers.find(layer => layer.id === 'water');
  const trees = {'fill-pattern': `anime-trees-${theme.suffix}`};

  // After the grass, which would otherwise cover them.
  insertAfter(
    layers,
    'landcover_grass',
    copy('park', 'park_trees', 'fill', trees, {minzoom: 11}),
    copy('landcover_wood', 'wood_trees', 'fill', trees, {minzoom: 11}),
  );
  insertAfter(
    layers,
    'water',
    // Sits over the flat blue, so a missing image only costs the waves.
    copy('water', 'water_waves', 'fill', {'fill-pattern': `anime-waves-${theme.suffix}`}),
    // Two bands inside the shore. A tile carries about 8 px of water beyond
    // its edge, so a band reaching further in would draw the tile grid.
    copy(
      'water',
      'water_band',
      'line',
      {'line-color': theme.band, 'line-width': 6.5, 'line-offset': 3.25},
      {filter: lake(water.filter), minzoom: 10},
    ),
    copy(
      'water',
      'water_foam',
      'line',
      {'line-color': theme.foam, 'line-width': 3, 'line-offset': 1.5},
      {filter: lake(water.filter), minzoom: 10},
    ),
    copy('water', 'water_outline', 'line', {
      'line-color': theme.ink,
      'line-width': width(9, 0.4, 11, 0.8, 14, 2.5),
    }),
  );

  return {
    ...style,
    name: theme.name,
    // A strong side light, for flat lit and shaded faces like cel shading.
    light: {anchor: 'viewport', color: '#ffffff', intensity: 0.45, position: [1.3, 210, 40]},
    layers,
  };
}

async function readLiberty() {
  const saved = process.argv[2];
  if (saved) {
    return JSON.parse(readFileSync(saved, 'utf8'));
  }
  const response = await fetch(LIBERTY);
  if (!response.ok) {
    throw new Error(`Liberty style: HTTP ${response.status}`);
  }
  return response.json();
}

const liberty = await readLiberty();
for (const theme of [DAY, NIGHT]) {
  writeFileSync(
    new URL(`../src/config/${theme.file}`, import.meta.url),
    JSON.stringify(build(liberty, theme), null, 2) + '\n',
  );
}
