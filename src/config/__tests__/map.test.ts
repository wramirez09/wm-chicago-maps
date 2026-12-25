import {FONT_BOLD, FONT_REGULAR, LABEL_ANCHOR_LAYER_ID, MAP_IMAGES} from '../map';
import {THEMES} from '../theme';

describe.each(Object.values(THEMES))('anime $name basemap style', ({name, mapStyle}) => {
  const {layers} = mapStyle;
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

  it.each([
    ['water_waves', `anime-waves-${name}`, 'water'],
    ['park_trees', `anime-trees-${name}`, 'park'],
    ['wood_trees', `anime-trees-${name}`, 'landcover_wood'],
  ])('bundles the %s image and draws it over a flat fill', (id, image, under) => {
    expect(layers[indexOf(id)].paint).toEqual({'fill-pattern': image});
    expect(MAP_IMAGES).toHaveProperty([image]);
    expect(indexOf(under)).toBeGreaterThanOrEqual(0);
    expect(indexOf(under)).toBeLessThan(indexOf(id));
  });

  it('keeps foam off the river, where it would cover the water', () => {
    for (const id of ['water_band', 'water_foam']) {
      expect(JSON.stringify(layers[indexOf(id)])).toContain('["literal",["lake","ocean"]]');
    }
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
