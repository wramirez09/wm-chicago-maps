import {
  FONT_BOLD,
  FONT_REGULAR,
  LABEL_ANCHOR_LAYER_ID,
  MAP_IMAGES,
  MAP_STYLES,
} from '../map';

describe.each(['day', 'neon'] as const)('%s basemap style', theme => {
  const {layers} = MAP_STYLES[theme];
  const indexOf = (id: string) => layers.findIndex(layer => layer.id === id);

  it('has unique layer ids', () => {
    expect(new Set(layers.map(layer => layer.id)).size).toBe(layers.length);
  });

  it('keeps the 3D buildings, below the label anchor', () => {
    const buildings = layers[indexOf('building-3d')];
    expect(buildings.type).toBe('fill-extrusion');
    expect(buildings.paint).toMatchObject({
      'fill-extrusion-height': ['get', 'render_height'],
    });
    expect(indexOf('building-3d')).toBeLessThan(indexOf(LABEL_ANCHOR_LAYER_ID));
  });

  it('bundles the wave image, drawn over a flat water fill', () => {
    const waves = layers[indexOf('water_waves')];
    expect(waves.paint).toMatchObject({'fill-pattern': 'cartoon-waves'});
    expect(MAP_IMAGES).toHaveProperty('cartoon-waves');
    expect(indexOf('water')).toBe(indexOf('water_waves') - 1);
  });

  it('only asks for fonts the glyph server has', () => {
    const served = [...FONT_REGULAR, ...FONT_BOLD, 'Noto Sans Italic'];
    for (const layer of layers) {
      const font = layer.type === 'symbol' && layer.layout?.['text-font'];
      if (Array.isArray(font)) {
        expect(served).toEqual(expect.arrayContaining(font));
      }
    }
  });
});

it('gives both basemaps the same layers in the same order', () => {
  const ids = (theme: 'day' | 'neon') => MAP_STYLES[theme].layers.map(layer => layer.id);
  expect(ids('neon')).toEqual(ids('day'));
});
