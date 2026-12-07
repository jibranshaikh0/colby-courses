// Colby theme: astryx neutral theme with the accent recolored to official
// Colby Blue (#002169, colby.edu Communications colors). Everything else
// (type, spacing, radius, shadows, motion) inherits from neutralTheme.
import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

export const colbyTheme = defineTheme({
  extends: neutralTheme,
  name: 'colby',
  tokens: {
    '--color-accent': ['#002169', '#7C96E8'],
    '--color-on-accent': ['#ffffff', '#0A1230'],
    '--color-text-accent': ['#002169', '#9DB4F0'],
    '--color-icon-accent': ['#002169', '#9DB4F0'],
  },
});
