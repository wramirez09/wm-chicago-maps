import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as ReactNative from 'react-native';
import {CTA_LINE_COLORS} from '@wm/shared';

import {MAP_IMAGES} from '../../../config/map';
import {LandmarkOverlay} from '../LandmarkOverlay';
import {TransitOverlay} from '../TransitOverlay';

jest.mock('@maplibre/maplibre-react-native', () => {
  const {createElement} = require('react');
  return {
    GeoJSONSource: (props: object) => createElement('GeoJSONSource', props),
    Layer: (props: object) => createElement('Layer', props),
  };
});

const props = async (element: React.ReactElement, id: string) => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer.root.findAllByType('Layer' as never).find(layer => layer.props.id === id)!.props;
};

const rail = <TransitOverlay visible lines={undefined} stations={undefined} onPress={jest.fn()} />;

describe('overlay looks', () => {
  afterEach(() => jest.restoreAllMocks());

  it("uses the CTA's own line colours by day, without a glow", async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    expect((await props(rail, 'transit-lines-line')).paint['line-color']).toEqual(['get', 'color']);
    expect((await props(rail, 'transit-lines-glow')).paint['line-opacity']).toBe(0);
  });

  it('brightens every CTA line in dark mode, and still draws a line it does not know', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    const color = (await props(rail, 'transit-lines-line')).paint['line-color'];
    expect(color).toEqual(expect.arrayContaining(Object.keys(CTA_LINE_COLORS)));
    expect(color[color.length - 1]).toEqual(['get', 'color']);
    expect((await props(rail, 'transit-lines-glow')).paint['line-opacity']).toBeGreaterThan(0);
  });

  it('bundles every landmark sticker it names', async () => {
    const landmarks = <LandmarkOverlay visible data={undefined} onPress={jest.fn()} />;
    const icon: unknown[] = (await props(landmarks, 'landmarks-sticker')).layout['icon-image'];
    const stickers = icon.filter(part => typeof part === 'string' && part.startsWith('sticker-'));
    expect(stickers).toContain('sticker-star');
    for (const sticker of stickers) {
      expect(MAP_IMAGES).toHaveProperty([sticker as string]);
    }
  });
});
