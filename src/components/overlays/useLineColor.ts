import {useMemo} from 'react';

import {lineColor} from '../../theme/palettes';
import {useTheme} from '../../theme/ThemeContext';

type Lines = {features: readonly {properties: {color: string}}[]};

/**
 * The colour expression for rail lines, which carry their official colour in
 * the data. By night the dark ones are mapped to a lighter shade.
 */
export function useLineColor(lines: Lines | undefined): any {
  const {name} = useTheme();
  return useMemo(() => {
    const official = ['get', 'color'];
    const colors = new Set(lines?.features.map(({properties}) => properties.color));
    const changed = [...colors].filter(color => lineColor(name, color) !== color);
    return changed.length === 0
      ? official
      : ['match', official, ...changed.flatMap(color => [color, lineColor(name, color)]), official];
  }, [lines, name]);
}
