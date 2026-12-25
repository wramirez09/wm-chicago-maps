import React from 'react';

import {useTheme, useToggleTheme} from '../config/theme';
import {MapSwitch} from './MapSwitch';

/** Switches between the summer day and neon night looks. */
export function ThemeButton() {
  const night = useTheme().name === 'night';
  return (
    <MapSwitch
      testID="theme-button"
      label="Neon night theme"
      on={night}
      face={night ? '☀️' : '🌙'}
      onPress={useToggleTheme()}
    />
  );
}
